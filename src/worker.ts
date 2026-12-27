import { candidates } from './ai.ts'
self.onmessage = ({ data }) => {
  try {
    self.postMessage(candidates(data.board, data.level, data.side))
  } catch {
    self.postMessage([])
  }
}
