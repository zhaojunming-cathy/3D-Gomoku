import { languages, type Language } from './locale.ts'

type Choice = Language | 'auto'
const stamps: Record<Language, string> = { zh: '中', en: 'A', ja: 'あ', ko: '한' }
function nativeName(label: HTMLElement, lang: Language) {
  label.lang = lang === 'zh' ? 'zh-CN' : lang
  label.textContent = languages[lang]
}

// One picker for the title and the settings dialog. The top layer keeps the
// list clear of the scrollable settings panel and the 3D board underneath.
export function languageMenu(choose: (choice: Choice) => void) {
  const overlay = document.querySelector<HTMLDialogElement>('#languageMenu')!
  const menu = document.getElementById('languageChoices')!
  const globe = document.getElementById('language')!
  const settings = document.getElementById('settingsLanguage')!
  const value = settings.querySelector<HTMLElement>('.languageValue')!
  const autoLabel = document.getElementById('languageAuto')!
  const name = document.getElementById('languageName')!
  const detected = document.getElementById('browserLanguage')!
  for (const code of Object.keys(languages) as Language[]) {
    const item = document.createElement('button')
    item.setAttribute('role', 'menuitemradio')
    item.dataset.lang = code
    item.tabIndex = -1
    item.translate = false
    const seal = document.createElement('i')
    seal.setAttribute('aria-hidden', 'true')
    seal.textContent = stamps[code]
    const label = document.createElement('span')
    nativeName(label, code)
    seal.lang = label.lang
    item.append(seal, label)
    menu.append(item)
  }
  const items = Array.from(menu.querySelectorAll('button'))
  let trigger: HTMLElement | undefined
  let selected = items[0]
  function position() {
    if (!trigger) return
    const anchor = (trigger === globe ? globe : value).getBoundingClientRect()
    const frame = overlay.getBoundingClientRect()
    // Align both edges with the settings row so long labels underneath
    // cannot peek out. Keep the title screen's globe menu compact.
    if (trigger === settings) {
      const row = settings.getBoundingClientRect()
      menu.style.width = Math.min(frame.width, row.width - 2 * (row.right - anchor.right)) + 'px'
    } else menu.style.removeProperty('width')
    const width = menu.offsetWidth,
      height = menu.offsetHeight
    const x = trigger === globe ? anchor.left + (anchor.width - width) / 2 : anchor.right - width
    const below = anchor.bottom + 10
    const above = anchor.top - 10 - height
    const y = below + height <= frame.bottom || above < frame.top ? below : above
    menu.style.left = Math.max(0, Math.min(x - frame.left, frame.width - width)) + 'px'
    menu.style.top = Math.max(0, Math.min(y - frame.top, frame.height - height)) + 'px'
  }
  function open(button: HTMLElement) {
    if (overlay.open) return
    trigger = button
    button.setAttribute('aria-expanded', 'true')
    overlay.showModal()
    position()
    selected.focus({ preventScroll: true })
    selected.scrollIntoView({ block: 'nearest' })
  }
  function close() {
    if (!trigger) return
    const button = trigger
    trigger = undefined
    button.setAttribute('aria-expanded', 'false')
    overlay.close()
    button.focus({ preventScroll: true })
  }
  for (const button of [globe, settings]) {
    button.onclick = () => open(button)
    button.onkeydown = (event) => {
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
      event.preventDefault()
      open(button)
    }
  }
  for (const item of items) {
    item.onclick = () => {
      choose(item.dataset.lang as Choice)
      close()
    }
  }
  overlay.onclick = (event) => {
    if (event.target === overlay) close()
  }
  overlay.oncancel = (event) => {
    event.preventDefault()
    close()
  }
  overlay.onkeydown = (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return
    const i = items.indexOf(document.activeElement as HTMLButtonElement)
    let next
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowRight':
        next = (i + 1) % items.length
        break
      case 'ArrowUp':
      case 'ArrowLeft':
        next = (i + items.length - 1) % items.length
        break
      case 'Home':
        next = 0
        break
      case 'End':
        next = items.length - 1
        break
      case 'Tab':
        return close()
      default:
        return
    }
    event.preventDefault()
    items[next].focus()
  }
  window.addEventListener('resize', position)
  return (choice: Choice, browser: Language) => {
    const automatic = choice === 'auto'
    autoLabel.hidden = !automatic
    nativeName(name, automatic ? browser : choice)
    nativeName(detected, browser)
    for (const item of items) {
      const active = item.dataset.lang === choice
      if (active) selected = item
      item.setAttribute('aria-checked', String(active))
    }
    if (overlay.open) requestAnimationFrame(position)
  }
}
