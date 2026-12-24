import { ExportProblem, load, loadFiles, view, type Analysis, type Loaded } from './core/analyze'
import { demoExport } from './core/demo'

export type WorkerRequest =
  | { kind: 'demo'; timeZone: string }
  | { kind: 'files'; files: File[]; timeZone: string }
  | { kind: 'zone'; timeZone: string }
export type WorkerResponse = { kind: 'done'; result: Analysis } | { kind: 'error'; message: string }

let loaded: Loaded | null = null

onmessage = async (event: MessageEvent<WorkerRequest>) => {
  let response: WorkerResponse
  try {
    const request = event.data
    if (request.kind === 'demo') loaded = load(demoExport())
    else if (request.kind === 'files') loaded = await loadFiles(request.files)
    if (!loaded) throw new Error('nothing loaded')
    response = { kind: 'done', result: view(loaded, request.timeZone) }
  } catch (error) {
    response = {
      kind: 'error',
      message: error instanceof ExportProblem ? error.message : 'Something in the export could not be read.',
    }
  }
  postMessage(response)
}
