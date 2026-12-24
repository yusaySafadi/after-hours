import { BlobReader, ZipReader } from '@zip.js/zip.js/lib/zip-core-native.js'
import { describe, expect, it } from 'vitest'
import { analyze, loadFiles, STEP, view } from './analyze'
import { demoExport } from './demo'
import { WrongPassword, ZIP_TEXT, zipFiles } from './zip'
import { makeZip, MADE_UP_PASSWORD, MEDIA_BYTES } from './zipFixture'

const blob = (bytes: Uint8Array) => new Blob([bytes as BlobPart], { type: 'application/zip' })

class RecordingReader extends BlobReader {
  ranges: [number, number][] = []
  async readUint8Array(offset: number, length: number) {
    this.ranges.push([offset, offset + length])
    return super.readUint8Array(offset, length)
  }
}

describe('zipFiles', () => {
  it('gives the same result as the folder import of the same reports', async () => {
    const zip = blob(await makeZip())
    const fromZip = view(await loadFiles(await zipFiles(zip, MADE_UP_PASSWORD)), 'UTC')
    expect(fromZip).toEqual(analyze(demoExport()))
  })

  it('names its progress steps in order', async () => {
    const steps: string[] = []
    const onStep = (step: string) => steps.push(step)
    await loadFiles(await zipFiles(blob(await makeZip()), MADE_UP_PASSWORD, onStep), onStep)
    expect(steps).toEqual([STEP.opening, STEP.password, STEP.chat, STEP.others])
  })

  it('asks for a retry on a wrong password without repeating it', async () => {
    const wrong = 'not-the-made-up-password'
    const error = await zipFiles(blob(await makeZip()), wrong).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(WrongPassword)
    expect((error as Error).message).toBe(ZIP_TEXT.wrongPassword)
    expect((error as Error).message).not.toContain(wrong)
  })

  it('asks again when only a later report is locked and the password is wrong', async () => {
    const zip = blob(await makeZip({ unencrypted: ['chat_report'] }))
    const files = await zipFiles(zip, 'not-the-made-up-password')
    await expect(loadFiles(files)).rejects.toBeInstanceOf(WrongPassword)
    await expect(loadFiles(await zipFiles(zip, MADE_UP_PASSWORD))).resolves.toBeDefined()
  })

  it('asks for the password when none is typed', async () => {
    await expect(zipFiles(blob(await makeZip()), '')).rejects.toThrow(ZIP_TEXT.needPassword)
  })

  it('says what it expected when the file is not a zip', async () => {
    await expect(zipFiles(new Blob(['plain text, not a zip']), 'x')).rejects.toThrow(ZIP_TEXT.notZip)
  })

  it('says what it expected when the zip has no chat report', async () => {
    const zip = blob(await makeZip({ reports: { login_report: '{}' } }))
    await expect(zipFiles(zip, MADE_UP_PASSWORD)).rejects.toThrow(ZIP_TEXT.noChat)
  })

  it('never reads a byte inside a media entry and only exposes report files', async () => {
    const bytes = await makeZip()
    const entries = await new ZipReader(new BlobReader(blob(bytes))).getEntries()
    const sorted = [...entries].sort((a, b) => a.offset - b.offset)
    const media = sorted
      .map((entry, i) => ({ entry, end: sorted[i + 1]?.offset ?? entry.offset + entry.compressedSize }))
      .filter(({ entry }) => /\/media\//.test(entry.filename))
    expect(media).toHaveLength(3)
    expect(sorted.at(-1)!.filename).toMatch(/_report\.json$/)
    expect(MEDIA_BYTES).toBeGreaterThan(65_557)

    const reader = new RecordingReader(blob(bytes))
    const files = await zipFiles(reader, MADE_UP_PASSWORD)
    await loadFiles(files)

    expect(files.map((f) => f.name).sort()).toEqual(['chat_report.json', 'location_report.json', 'login_report.json', 'right_now_report.json'])
    // Finding the central directory makes zip.js scan the last 64 kB of the file once, which can overlap the end of the last entry.
    const tailScan = (range: [number, number]) => range[1] === bytes.length && bytes.length - range[0] <= 65_557
    const entryReads = reader.ranges.filter((range) => !tailScan(range))
    expect(entryReads.length).toBeGreaterThan(0)
    for (const { entry, end } of media) {
      const touched = entryReads.filter(([from, to]) => from < end && to > entry.offset)
      expect(touched, entry.filename).toEqual([])
    }
  })
})
