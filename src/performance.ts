// Resolution is independent of the CSS viewport, the game clock and the camera.
// Change only after a window of sustained GPU pressure. A short trip through a
// cinematic or a single shader compilation must not permanently soften the image.
export class FrameBudget {
  quality = 1
  ratio = 1
  floor = 1
  ceiling = 1
  fps = 0
  private frames = 0
  private elapsed = 0
  private steady = 0
  private lastStep = 0
  private hold = 0
  private delay = 0
  private longFrames = 0
  resize(quality: number, width: number, height: number, density: number) {
    this.quality = quality
    const area = Math.max(1, width * height)
    const max = Math.sqrt([960000, 1940000, 5400000][quality] / area)
    this.ceiling = Math.min(density, [1, 1.44, 2][quality], max)
    this.floor = Math.min(this.ceiling, Math.sqrt(820000 / area), 0.94)
    this.ratio = this.ceiling
    this.lastStep = this.hold = 0
    this.reset()
  }
  reset() {
    this.frames = this.elapsed = this.steady = this.longFrames = 0
    this.delay = 0.32
  }
  tick(seconds: number) {
    // A single pause when switching tabs is not a GPU sample. A device that
    // repeatedly needs 300+ ms to draw, however, must still be able to downshift.
    if (!Number.isFinite(seconds) || seconds <= 0 || seconds >= 3) {
      this.longFrames = 0
      return false
    }
    if (seconds > 0.3) {
      if (++this.longFrames < 3) return false
    } else this.longFrames = 0
    if (this.delay > 0) {
      this.delay -= seconds
      return false
    }
    this.elapsed += seconds
    this.frames++
    if (this.elapsed < 0.88) return false
    this.fps = this.frames / this.elapsed
    this.elapsed = this.frames = 0
    if (this.quality !== 1) return true
    if (this.hold) this.hold--
    const lag = this.fps < 45
    if (lag && this.ratio > this.floor + 0.01) {
      // A failed upshift means the previous resolution was a better fit.
      if (this.lastStep > 0) this.hold = 26
      this.ratio = Math.max(this.floor, this.ratio * (this.fps < 32 ? 0.793 : 0.89))
      this.steady = 0
      this.lastStep = -1
      this.delay = 0.24
    } else if (!this.hold && this.fps > 57.5 && this.ratio < this.ceiling - 0.01) {
      if (++this.steady >= 6) {
        this.ratio = Math.min(this.ceiling, this.ratio * 1.085)
        this.lastStep = 1
        this.steady = 0
        this.delay = 0.24
      }
    } else this.steady = 0
    return true
  }
}
