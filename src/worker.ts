import { analyze, analyzeFiles, ExportProblem, type Analysis } from './core/analyze'
import { demoExport } from './core/demo'

export type WorkerRequest = { kind: 'demo' } | { kind: 'files'; files: File[] }
export type WorkerResponse = { kind: 'done'; result: Analysis } | { kind: 'error'; message: string }

onmessage = async (event: MessageEvent<WorkerRequest>) => {
  let response: WorkerResponse
  try {
    const request = event.data
    const result = request.kind === 'demo' ? analyze(demoExport()) : await analyzeFiles(request.files)
    response = { kind: 'done', result }
  } catch (error) {
    response = {
      kind: 'error',
      message: error instanceof ExportProblem ? error.message : 'Something in the export could not be read.',
    }
  }
  postMessage(response)
}
