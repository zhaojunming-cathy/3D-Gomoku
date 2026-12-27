// The first piece belongs to the courtyard. The others follow the five
// scenery indices in journey.ts, independent of the chosen opponent.
export const pieces = [
  { id: 'lobby', title: '一枰风起' },
  { id: 'spring', title: '桃枝戏蝶' },
  { id: 'bamboo', title: '雨落青篁' },
  { id: 'maple', title: '枫桥归舟' },
  { id: 'snow', title: '雪霁松声' },
  { id: 'stars', title: '月渡星河' },
] as const
export type MusicMode = 'scene' | 'list' | 'single'
