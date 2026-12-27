import { phrases } from './translations.ts'

export const languages = { zh: '简体中文', en: 'English', ja: '日本語', ko: '한국어' }
export type Language = keyof typeof languages
const column = { zh: 0, en: 1, ja: 2, ko: 3 } as const
const labels = new Map(phrases.map((row) => [row[0], row]))
const formats = phrases
  .filter(([key]) => key.includes('{'))
  .map((row) => {
    // Only patterns in the app's own catalog become regular expressions.
    const expression = row[0]
      .split(/(\{[ns]\})/)
      .map((part) => {
        if (part === '{n}') return '(\\d+)'
        if (part === '{s}') return row[0].includes('「') ? '([^」]{1,100})' : '([^·]{1,48}?)'
        return part.replace(/[.*+?^\${}()|[\]\\]/g, '\\$&')
      })
      .join('')
    return { row, match: new RegExp('^' + expression + '$') }
  })
export function languageCode(id: string | null): Language | undefined {
  if (typeof id !== 'string') return
  const code = id.trim().toLowerCase().split(/[-_]/)[0]
  if (Object.hasOwn(languages, code)) return code as Language
}
export function preferredLanguage(saved: string | null, preferred: readonly string[]): Language {
  for (const id of [saved, ...preferred]) {
    const code = languageCode(id)
    if (code) return code
  }
  return 'en'
}
export function translate(source: string, lang: Language): string {
  if (lang === 'zh' || !/\p{Script=Han}/u.test(source)) return source
  const text = source.trim().replace(/\s+/g, ' ')
  const exact = labels.get(text)
  if (exact) return exact[column[lang]]
  for (const { row, match } of formats) {
    const groups = match.exec(text)
    if (groups) return row[column[lang]].replace(/\$(\d)/g, (_, n) => translate(groups[+n], lang))
  }
  if (text.includes(' · '))
    return text
      .split(' · ')
      .map((part) => translate(part, lang))
      .join(' · ')
  return source
}
