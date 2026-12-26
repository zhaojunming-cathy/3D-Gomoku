declare module '*.glb' {
  const data: Uint8Array
  export default data
}
declare module '*.mp3' {
  const src: string
  export default src
}
declare const TEST_MODE: boolean
declare const WORKER_CODE: string
