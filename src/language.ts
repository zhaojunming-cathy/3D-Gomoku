import { languages, preferredLanguage, translate } from './locale.ts'

const setting = 'yijing_language'
function stored() {
  try {
    return localStorage.getItem(setting)
  } catch {
    return null
  }
}
let current = preferredLanguage(stored(), navigator.languages ?? [navigator.language])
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
  if (el.matches('script,style,option[lang]')) return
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
  const selectors = document.querySelectorAll<HTMLSelectElement>('#language,#settingsLanguage')
  function render() {
    document.documentElement.lang = current === 'zh' ? 'zh-CN' : current
    selectors.forEach((el) => (el.value = current))
    paintLabels(document.querySelector('title')!)
    paint(document.querySelector('meta[name=description]')!.getAttributeNode('content')!)
    paintLabels(document.body)
  }
  for (const el of selectors) {
    for (const [id, name] of Object.entries(languages)) {
      const option = new Option(name, id)
      option.lang = id
      el.add(option)
    }
    el.onchange = () => {
      current = preferredLanguage(el.value, [])
      try {
        localStorage.setItem(setting, current)
      } catch {}
      render()
    }
  }
  render()
}
