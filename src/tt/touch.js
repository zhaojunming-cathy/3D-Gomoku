// Buttons receive activation only on release. Keep the initial board/pad
// target for an entire gesture, like setPointerCapture in the browser.
export function bindInput(doc, win, ui, surface, Event, on) {
  const active = new Map()
  const event = (type, t = {}) =>
    Object.assign(new Event(type, { bubbles: true, cancelable: true }), {
      pointerType: 'touch',
      pointerId: t.identifier ?? 0,
      button: 0,
      buttons: type === 'pointerup' ? 0 : 1,
      clientX: t.clientX,
      clientY: t.clientY,
      pageX: t.clientX,
      pageY: t.clientY,
    })
  const emit = (el, type, t) => el.dispatchEvent(event(type, t))
  const range = (el, x) => {
    const { left, width } = ui.rect(el)
    const min = Number(el.min || 0),
      max = Number(el.max || 100)
    el.value = String(Math.round(Math.max(0, Math.min(1, (x - left) / width)) * (max - min) + min))
    emit(el, 'input')
    ui.invalidate()
  }
  let keyboard
  on('KeyboardInput', ({ value }) => {
    if (keyboard) {
      keyboard.value = value
      ui.invalidate()
    }
  })
  on('KeyboardConfirm', ({ value }) => {
    if (!keyboard) return
    keyboard.value = value
    keyboard.dispatchEvent(Object.assign(event('keydown'), { key: 'Enter' }))
    keyboard = undefined
    ui.invalidate()
  })
  on('KeyboardComplete', () => {
    keyboard = undefined
  })
  function activate(el, t) {
    if (el.localName === 'label') {
      el = el.querySelector('input') || doc.getElementById(el.getAttribute('for'))
      if (!el) return
    }
    if (el.type === 'checkbox') {
      el.checked = !el.checked
      emit(el, 'change', t)
    } else if (el.type === 'range') range(el, t.clientX)
    else if (el.id === 'friendInput') {
      keyboard = el
      tt.showKeyboard({
        defaultValue: el.value || '',
        maxLength: 16384,
        multiple: false,
        confirmType: 'done',
        confirmHold: false,
      })
    } else if (el.id === 'chooseItem') ui.openPicker(el)
    else emit(el, 'click', t)
    ui.invalidate()
  }
  function pointer(type, e) {
    // Discard the entire gesture, including any release after loading.
    if (doc.hidden || !ui.inputReady) return cancelTouches()
    for (const t of e.changedTouches || e.touches || []) {
      const x = t.clientX,
        y = t.clientY,
        id = t.identifier ?? 0
      if (type === 'pointerdown') {
        const target = ui.hit(x, y) || surface
        if (keyboard && target !== keyboard) tt.hideKeyboard()
        const board = target === surface || target.id === 'studioPad'
        const blocked = target.disabled || target.inert
        active.set(id, { target, x, y, board, blocked, lastY: y })
        if (blocked) continue
        emit(target, type, t)
        if (target.type === 'range') range(target, x)
        if (!board) ui.press(target)
        continue
      }
      const state = active.get(id)
      if (!state) continue
      const { target, board, blocked } = state
      if (type !== 'pointermove') {
        active.delete(id)
        ui.press(null)
      }
      if (blocked) continue
      if (!board && Math.hypot(x - state.x, y - state.y) > 9) state.drag = true
      if (state.drag && !board && target.type !== 'range') {
        ui.press(null)
        if (type === 'pointermove') ui.scrollBy(state.lastY - y)
      }
      state.lastY = y
      if (type === 'pointermove' && target.type === 'range') range(target, x)
      emit(target, type, t)
      if (
        type === 'pointerup' &&
        !board &&
        !target.disabled &&
        (!state.drag || target.type === 'range')
      ) {
        if (target === ui.hit(x, y) || target.type === 'range') activate(target, t)
      }
    }
    if (type === 'pointerup') emit(doc, 'touchend')
  }
  for (const [api, type] of [
    ['Start', 'down'],
    ['Move', 'move'],
    ['End', 'up'],
    ['Cancel', 'cancel'],
  ]) {
    on('Touch' + api, (e) => pointer('pointer' + type, e))
  }
  return cancelTouches
  function cancelTouches() {
    for (const [identifier, { target }] of active) emit(target, 'pointercancel', { identifier })
    active.clear()
    ui.press(null)
  }
}
