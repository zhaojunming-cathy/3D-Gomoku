import { languageCode, preferredLanguage, type Language } from '../locale.ts'
import type { Store } from './index.ts'

export type Channel = 'web' | 'crazygames' | 'douyin'
const defaults = { web: undefined, crazygames: 'en', douyin: 'zh' } as const

// Shared by the browser picker and future Canvas UI. Keep the original web key.
export function languagePreference(channel: Channel, store?: Store) {
  const key = channel === 'web' ? 'yijing_language' : 'yijing_language_' + channel
  let manual: Language | undefined
  try {
    manual = languageCode(store?.getItem(key) ?? null)
  } catch {}
  return {
    resolve(browser: readonly string[] = []) {
      const automatic = defaults[channel] ?? preferredLanguage(null, browser)
      return { automatic, current: manual ?? automatic, manual }
    },
    choose(choice: Language | 'auto') {
      manual = choice === 'auto' ? undefined : choice
      try {
        if (manual) store?.setItem(key, manual)
        else store?.removeItem(key)
      } catch {}
    },
  }
}
