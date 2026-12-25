import { ExportProblem, load, loadFiles, STEP, view, type Analysis, type Loaded, type WeekCell } from './core/analyze'
import { conversationDetail, type ConversationDetail } from './core/detail'
import { demoExport } from './core/demo'
import { revealText, type RevealedText } from './core/reveal'
import { demoSkyline, type Skyline } from './core/skyline'
import { WrongPassword, zipFiles } from './core/zip'

export type WorkerRequest =
  | { kind: 'demo' | 'skyline'; timeZone: string }
  | { kind: 'files'; files: File[]; timeZone: string }
  | { kind: 'zip'; file: File; password: string; timeZone: string }
  | { kind: 'zone' | 'cell'; timeZone: string; cell: WeekCell | null }
  | { kind: 'open'; key: number; timeZone: string }
  | { kind: 'reveal'; key: number }
export type WorkerResponse =
  | { kind: 'step'; step: string }
  | { kind: 'done'; result: Analysis }
  | { kind: 'skyline'; skyline: Skyline }
  | { kind: 'conversation'; key: number; timeZone: string; detail: ConversationDetail | null }
  | { kind: 'text'; key: number; texts: RevealedText[] }
  | { kind: 'error'; message: string; wrongPassword?: boolean }

let loaded: Loaded | null = null

const step = (text: string) => postMessage({ kind: 'step', step: text } satisfies WorkerResponse)

onmessage = async (event: MessageEvent<WorkerRequest>) => {
  let response: WorkerResponse
  try {
    const request = event.data
    if (request.kind === 'skyline') {
      postMessage({ kind: 'skyline', skyline: demoSkyline(request.timeZone) } satisfies WorkerResponse)
      return
    }
    if (request.kind === 'open') {
      if (!loaded) throw new Error('nothing loaded')
      postMessage({ kind: 'conversation', key: request.key, timeZone: request.timeZone, detail: conversationDetail(loaded.model, request.key, request.timeZone) } satisfies WorkerResponse)
      return
    }
    if (request.kind === 'reveal') {
      if (!loaded) throw new Error('nothing loaded')
      postMessage({ kind: 'text', key: request.key, texts: revealText(loaded.model, loaded.texts, request.key) } satisfies WorkerResponse)
      return
    }
    if (request.kind === 'demo') loaded = load(demoExport())
    else if (request.kind === 'files') loaded = await loadFiles(request.files)
    else if (request.kind === 'zip') loaded = await loadFiles(await zipFiles(request.file, request.password, step), step)
    if (!loaded) throw new Error('nothing loaded')
    if (request.kind === 'zip') step(STEP.counting)
    const cell = request.kind === 'zone' || request.kind === 'cell' ? request.cell : null
    response = { kind: 'done', result: view(loaded, request.timeZone, cell) }
  } catch (error) {
    response = {
      kind: 'error',
      message: error instanceof ExportProblem ? error.message : 'Something in the export could not be read.',
      wrongPassword: error instanceof WrongPassword,
    }
  }
  postMessage(response)
}
