import { ExportProblem, load, loadFiles, STEP, view, type Analysis, type Loaded, type WeekCell } from './core/analyze'
import { demoExport } from './core/demo'
import { WrongPassword, zipFiles } from './core/zip'

export type WorkerRequest =
  | { kind: 'demo'; timeZone: string }
  | { kind: 'files'; files: File[]; timeZone: string }
  | { kind: 'zip'; file: File; password: string; timeZone: string }
  | { kind: 'zone' | 'cell'; timeZone: string; cell: WeekCell | null }
export type WorkerResponse =
  | { kind: 'step'; step: string }
  | { kind: 'done'; result: Analysis }
  | { kind: 'error'; message: string; wrongPassword?: boolean }

let loaded: Loaded | null = null

const step = (text: string) => postMessage({ kind: 'step', step: text } satisfies WorkerResponse)

onmessage = async (event: MessageEvent<WorkerRequest>) => {
  let response: WorkerResponse
  try {
    const request = event.data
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
