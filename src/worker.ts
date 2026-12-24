import { ExportProblem, load, loadFiles, view, type Analysis, type Loaded, type WeekCell } from './core/analyze'
import { demoExport } from './core/demo'

export type WorkerRequest =
  | { kind: 'demo'; timeZone: string }
  | { kind: 'files'; files: File[]; timeZone: string }
  | { kind: 'zone' | 'cell'; timeZone: string; cell: WeekCell | null }
export type WorkerResponse = { kind: 'done'; result: Analysis } | { kind: 'error'; message: string }

let loaded: Loaded | null = null

onmessage = async (event: MessageEvent<WorkerRequest>) => {
  let response: WorkerResponse
  try {
    const request = event.data
    if (request.kind === 'demo') loaded = load(demoExport())
    else if (request.kind === 'files') loaded = await loadFiles(request.files)
    if (!loaded) throw new Error('nothing loaded')
    const cell = request.kind === 'zone' || request.kind === 'cell' ? request.cell : null
    response = { kind: 'done', result: view(loaded, request.timeZone, cell) }
  } catch (error) {
    response = {
      kind: 'error',
      message: error instanceof ExportProblem ? error.message : 'Something in the export could not be read.',
    }
  }
  postMessage(response)
}
