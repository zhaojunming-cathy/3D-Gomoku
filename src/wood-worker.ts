import { engrave } from './wood'
const canvas = new OffscreenCanvas(2048, 2048)
const c = canvas.getContext('2d', { willReadFrequently: true })!
c.translate(0, 2048)
c.scale(1, -1)
engrave(c)
const image = canvas.transferToImageBitmap()
self.postMessage(image, { transfer: [image] })
