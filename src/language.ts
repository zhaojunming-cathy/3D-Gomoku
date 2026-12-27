import { deviceStore, platform } from './platform'
import { languageCode, preferredLanguage, translate } from './locale.ts'
import { languageMenu } from './language-menu'

const setting = 'yijing_language'
function stored() {
  try {
    return deviceStore()?.getItem(setting) ?? null
  } catch {
    return null
  }
}
function browserLanguages() {
  if (platform.locale) return [platform.locale]
  try {
    if (navigator.languages?.length) return navigator.languages
  } catch {}
  try {
    if (navigator.language) return [navigator.language]
  } catch {}
  return []
}
let manual = languageCode(stored())
let current = preferredLanguage(manual ?? null, browserLanguages())
export function prepareLanguage() {
  current = preferredLanguage(manual ?? null, browserLanguages())
}
// Store source strings against the text and attribute nodes that are still
// on screen. Replacing a panel releases its old labels automatically.
const originals = new WeakMap<Node, string>()
function paint(node: Node, source = originals.get(node) ?? node.nodeValue ?? '') {
  if (!/\p{Script=Han}/u.test(source)) return
  originals.set(node, source)
  const label = translate(source, current)
  if (node.nodeValue !== label) node.nodeValue = label
}
export function put(node: Node, source: string) {
  node.textContent = translate(source, current)
  const text = node.nodeType === Node.TEXT_NODE ? node : node.firstChild
  if (text) originals.set(text, source)
  return source
}
export function attribute(el: Element, name: string, source: string) {
  el.setAttribute(name, translate(source, current))
  originals.set(el.getAttributeNode(name)!, source)
}
export function original(el: Element, name: string) {
  const attr = el.getAttributeNode(name)
  return attr ? (originals.get(attr) ?? attr.value) : ''
}
export function paintLabels(el: Element) {
  if (el.matches('script,style,[translate="no"]')) return
  for (const name of ['title', 'aria-label', 'placeholder', 'alt', 'label']) {
    const attr = el.getAttributeNode(name)
    if (attr) paint(attr)
  }
  for (const child of el.childNodes) {
    if (child instanceof Element) paintLabels(child)
    else if (child.nodeType === Node.TEXT_NODE) paint(child)
  }
}
export function installLanguages() {
  const update = languageMenu((choice) => {
    manual = choice === 'auto' ? undefined : choice
    try {
      if (manual) deviceStore()?.setItem(setting, manual)
      else deviceStore()?.removeItem(setting)
    } catch {}
    render()
  })
  function render() {
    const browser = preferredLanguage(null, browserLanguages())
    current = manual ?? browser
    update(manual ?? 'auto', browser)
    document.documentElement.lang = current === 'zh' ? 'zh-CN' : current
    paintLabels(document.querySelector('title')!)
    paint(document.querySelector('meta[name=description]')!.getAttributeNode('content')!)
    paintLabels(document.body)
  }
  window.addEventListener('languagechange', render)
  render()
  document.getElementById('lobby')!.removeAttribute('aria-busy')
}
