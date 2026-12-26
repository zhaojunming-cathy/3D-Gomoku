import { candidates } from './ai.ts'
self.onmessage = ({ data }) => {
  try {
    self.postMessage(candidates(data, 2))
  } catch {
    self.postMessage([])
  }
}
