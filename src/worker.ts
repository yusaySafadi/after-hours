import { analyze, ExportProblem, type Analysis } from './core/analyze'
import { demoExport } from './core/demo'

export type WorkerRequest = { kind: 'demo' }
export type WorkerResponse = { kind: 'done'; result: Analysis } | { kind: 'error'; message: string }

onmessage = () => {
  let response: WorkerResponse
  try {
    response = { kind: 'done', result: analyze(demoExport()) }
  } catch (error) {
    response = {
      kind: 'error',
      message: error instanceof ExportProblem ? error.message : 'Something in the export could not be read.',
    }
  }
  postMessage(response)
}
