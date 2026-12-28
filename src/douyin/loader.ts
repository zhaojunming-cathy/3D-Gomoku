import { strFromU8 } from 'three/examples/jsm/libs/fflate.module.js'

// GLTFLoader only decodes UTF-8 headers. fflate includes a pure JS decoder
// for devices without the browser TextDecoder API.
export class Decoder {
  decode(data: ArrayBuffer | Uint8Array) {
    return strFromU8(data instanceof Uint8Array ? data : new Uint8Array(data))
  }
}

// GLTFParser constructs a FileLoader even for a self-contained GLB. Its
// controller is never connected to fetch in this build. Scope the fallback
// to Three's module so no global browser APIs are introduced on the device.
export const FileAbort =
  typeof AbortController === 'function'
    ? AbortController
    : class {
        signal = { aborted: false }
        abort() {
          this.signal.aborted = true
        }
      }
