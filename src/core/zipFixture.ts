import { BlobWriter, TextReader, Uint8ArrayReader, ZipWriter, configure } from '@zip.js/zip.js/lib/zip-core-native.js'
import { demoExport } from './demo'

configure({ useWebWorkers: false })

export const MADE_UP_PASSWORD = 'made-up-password-for-tests'
export const MEDIA_BYTES = 200_000

// Test-only: builds an AES-256 zip shaped like the server export, with media-like entries of random bytes.
export async function makeZip(options: { password?: string; reports?: Record<string, string>; media?: string[]; unencrypted?: string[] } = {}): Promise<Uint8Array> {
  const demo = demoExport()
  const reports = options.reports ?? {
    chat_report: JSON.stringify(demo.chat_report),
    location_report: JSON.stringify(demo.location_report),
    login_report: JSON.stringify(demo.login_report),
    right_now_report: JSON.stringify(demo.right_now_report),
  }
  const password = options.password ?? MADE_UP_PASSWORD
  const locked = { password, encryptionStrength: 3 as const }
  const writer = new ZipWriter(new BlobWriter('application/zip'))
  for (const path of options.media ?? ['export/media/one.jpg', 'export/media/two.mp4', 'export/media/three.jpg']) {
    await writer.add(path, new Uint8ArrayReader(randomBytes(MEDIA_BYTES)), locked)
  }
  for (const [name, text] of Object.entries(reports)) {
    await writer.add(`export/${name}/${name}.json`, new TextReader(text), options.unencrypted?.includes(name) ? {} : locked)
  }
  return new Uint8Array(await (await writer.close()).arrayBuffer())
}

function randomBytes(length: number) {
  const bytes = new Uint8Array(length)
  for (let offset = 0; offset < length; offset += 65536) crypto.getRandomValues(bytes.subarray(offset, offset + 65536))
  return bytes
}
