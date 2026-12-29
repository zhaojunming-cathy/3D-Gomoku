// Three draws at the original FrameBudget resolution in the lower left
// of the screen. Save that rectangle before compositing the CSS layers.
// Keeping the last frame means dialogs don't advance a paused game.
export function compositor(gl, screen, surface, ui, now) {
  const vs = `#version 300 es
out vec2 uv;
void main() {
  uv=vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position=vec4(uv*2.-1.,0.,1.);
}`
  const fs = `#version 300 es
precision highp float;
uniform sampler2D sceneTex;
uniform sampler2D uiTex;
in vec2 uv;
out vec4 result;
uniform bool backdrop;
uniform vec2 radius;
vec3 sampleScene(vec2 p) {
  vec4 overlay=texture(uiTex,vec2(p.x,1.-p.y));
  return mix(texture(sceneTex,p).rgb,overlay.rgb,overlay.a);
}
void main() {
  if (!backdrop) {
    result=vec4(sampleScene(uv),1.);
    return;
  }
  // CSS dialog::backdrop uses a 5 logical pixel Gaussian blur. Resolve
  // this pass once at low spatial frequency, before adding sharp controls.
  const float coeff[5]=float[5](.06136,.24477,.38774,.24477,.06136);
  vec3 sum=vec3(0.);
  for(int i=0;i<5;i++)for(int j=0;j<5;j++)
    sum+=sampleScene(uv+vec2(i-2,j-2)*radius)*coeff[i]*coeff[j];
  result=vec4(sum,1.);
}`
  const program = gl.createProgram()
  function compile(type, source) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader))
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  compile(gl.VERTEX_SHADER, vs)
  compile(gl.FRAGMENT_SHADER, fs)
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  const target = gl.TEXTURE_2D
  // WebKit validates copyTexSubImage2D against the logical backbuffer.
  // An opaque canvas has no alpha channel to copy into an RGBA texture,
  // even if its underlying GPU attachment happens to store four channels.
  const frameFormat = gl.getContextAttributes()?.alpha ? gl.RGBA : gl.RGB
  function texture(name, index) {
    gl.uniform1i(gl.getUniformLocation(program, name), index)
    const tex = gl.createTexture()
    gl.bindTexture(target, tex)
    for (const key of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
      gl.texParameteri(target, key, gl.CLAMP_TO_EDGE)
    for (const key of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
      gl.texParameteri(target, key, gl.LINEAR)
    gl.texImage2D(target, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
    return tex
  }
  const frame = texture('sceneTex', 0),
    layer = texture('uiTex', 1)
  const backdrop = gl.getUniformLocation(program, 'backdrop')
  const radius = gl.getUniformLocation(program, 'radius')
  const blurred = texture('sceneTex', 0),
    behind = texture('uiTex', 1)
  const fbo = gl.createFramebuffer()
  let renderer,
    w = 0,
    h = 0,
    dirty = false,
    blurW = 0,
    blurH = 0,
    capture = -1
  function upload(image) {
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
    gl.texImage2D(target, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image)
  }
  function attach(value) {
    renderer = value
    const render = renderer.render.bind(renderer)
    renderer.render = (...args) => {
      render(...args)
      if (!renderer.getRenderTarget()) {
        dirty = true
        present(ui.canvas, ui.draw(now()))
      }
    }
  }
  function present(canvas, changed) {
    if (!dirty && !changed) return
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(target, frame)
    const redraw = dirty
    if (dirty) {
      if (w !== surface.width || h !== surface.height) {
        w = surface.width
        h = surface.height
        gl.texImage2D(target, 0, frameFormat, w, h, 0, frameFormat, gl.UNSIGNED_BYTE, null)
      }
      gl.copyTexSubImage2D(target, 0, 0, 0, 0, 0, w, h)
      dirty = false
    }
    gl.bindVertexArray(null)
    gl.useProgram(program)
    gl.disable(gl.DEPTH_TEST)
    gl.disable(gl.BLEND)
    gl.disable(gl.CULL_FACE)
    gl.disable(gl.SCISSOR_TEST)
    gl.depthMask(false)
    const bg = ui.backdrop
    if (bg) {
      if (capture !== bg.revision || redraw) {
        capture = bg.revision
        gl.activeTexture(gl.TEXTURE1)
        if (blurW !== bg.canvas.width || blurH !== bg.canvas.height) {
          blurW = bg.canvas.width
          blurH = bg.canvas.height
          gl.bindTexture(target, blurred)
          gl.texImage2D(target, 0, gl.RGBA, blurW, blurH, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
        }
        gl.bindTexture(target, behind)
        upload(bg.canvas)
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, target, blurred, 0)
        gl.viewport(0, 0, blurW, blurH)
        gl.uniform1i(backdrop, 1)
        gl.uniform2f(radius, 5 / bg.width, 5 / bg.height)
        gl.drawArrays(gl.TRIANGLES, 0, 3)
        gl.bindFramebuffer(gl.FRAMEBUFFER, null)
        gl.uniform1i(backdrop, 0)
      }
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(target, blurred)
    }
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(target, layer)
    if (changed) upload(canvas)
    gl.viewport(0, 0, screen.width, screen.height)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    gl.depthMask(true)
    gl.activeTexture(gl.TEXTURE0)
    renderer?.resetState()
  }
  return {
    attach,
    present,
    dispose() {
      for (const tex of [frame, layer, blurred, behind]) gl.deleteTexture(tex)
      gl.deleteFramebuffer(fbo)
      gl.deleteProgram(program)
    },
  }
}
