import { BlobReader, TextWriter, ZipReader, configure, type FileEntry, type Reader } from '@zip.js/zip.js/lib/zip-core-native.js'
import { ExportProblem } from './normalise'
import { STEP, type ExportFile } from './analyze'

configure({ useWebWorkers: false })

export class WrongPassword extends ExportProblem {}

export const ZIP_TEXT = {
  notZip: 'That file is not a zip After Hours can open. It expects the zip from Grindr that holds a chat_report.json.',
  noChat: 'There is no chat report in that zip. After Hours expects a file named chat_report.json inside the zip from Grindr.',
  needPassword: 'This zip is locked. Type its password, then open it again.',
  wrongPassword: 'That password did not open the zip. Check it and try again.',
}

const WANTED = new Set(['chat_report.json', 'location_report.json', 'login_report.json', 'right_now_report.json'])

const baseName = (path: string) => path.slice(path.lastIndexOf('/') + 1)

function isWrongPassword(error: unknown) {
  return error instanceof Error && (error.message === 'Invalid password' || error.message === 'Invalid authentication code')
}

// Only entries named like a report are ever turned into files, so nothing else in the zip can be read (ADR 0003, 0011).
export async function zipFiles(source: Blob | Reader<unknown>, password: string, onStep: (step: string) => void = () => {}): Promise<ExportFile[]> {
  onStep(STEP.opening)
  const reader = new ZipReader(source instanceof Blob ? new BlobReader(source) : source)
  let entries: FileEntry[]
  try {
    entries = (await reader.getEntries()).filter((e): e is FileEntry => !e.directory && WANTED.has(baseName(e.filename)))
  } catch {
    throw new ExportProblem(ZIP_TEXT.notZip)
  }
  const chat = entries.find((e) => baseName(e.filename) === 'chat_report.json')
  if (!chat) throw new ExportProblem(ZIP_TEXT.noChat)

  onStep(STEP.password)
  if (chat.encrypted && password === '') throw new WrongPassword(ZIP_TEXT.needPassword)
  const read = async (entry: FileEntry) => {
    try {
      return await entry.getData(new TextWriter(), { password })
    } catch (error) {
      if (isWrongPassword(error)) throw new WrongPassword(ZIP_TEXT.wrongPassword)
      throw error
    }
  }
  const chatText = await read(chat)

  return entries.map((entry) => {
    const name = baseName(entry.filename)
    return { name, text: name === 'chat_report.json' ? async () => chatText : () => read(entry) }
  })
}
