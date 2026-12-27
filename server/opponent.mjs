import { turn, winner } from '../src/rules.ts'
const languages = { zh: '简体中文', en: 'English', ja: '日本語', ko: '한국어' }
export function validTurn(body) {
  const { moves, lang = 'zh' } = body ?? {}
  if (
    !Array.isArray(moves) ||
    moves.length >= 225 ||
    typeof lang !== 'string' ||
    !Object.hasOwn(languages, lang)
  )
    return false
  const board = new Uint8Array(225)
  for (let k = 0; k < moves.length; k++) {
    const i = moves[k]
    if (!Number.isInteger(i) || i < 0 || i >= 225 || board[i]) return false
    board[i] = (k % 2) + 1
    if (k >= 8 && winner(board, i)) return false
  }
  return true
}
function invalid() {
  return Object.assign(new Error('invalid choice'), { reason: 'invalid' })
}

// The browser can send a board and a language, never prompts, model IDs,
// credentials, an upstream URL, or candidate moves. The model plays either side.
export async function play(body, key, ask = fetch, signal) {
  if (!validTurn(body)) throw Error('invalid turn')
  const { moves, lang = 'zh' } = body
  const side = turn(moves) === 1 ? '黑' : '白'
  const response = await ask('https://api.deepseek.com/chat/completions', {
    method: 'POST',
    redirect: 'error',
    signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(9500)]) : AbortSignal.timeout(9500),
    headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'deepseek-flash',
      thinking: { type: 'disabled' },
      max_tokens: 120,
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'system',
          content:
            '你是五子棋高手。15×15自由规则，无禁手，连续五子或以上获胜。棋盘从左上角按行编号0到224，行、列从0开始，i=行×15+列。moves按先后顺序，黑先白后。这一手你执' +
            side +
            '。从所有空位中独立选择最强着法，优先成五或封堵必胜点，再考虑双威胁。严禁重复已占用的位置。只输出json对象，i是落点整数，text用' +
            languages[lang] +
            '简短回应对手，不报坐标、不解释推理。示例 {"i":112,"text":"…"}。',
        },
        { role: 'user', content: JSON.stringify({ moves }) },
      ],
    }),
  })
  if (!response.ok) {
    const reason = { 401: 'auth', 402: 'balance', 429: 'busy' }[response.status]
    throw Object.assign(new Error('remote unavailable'), { reason: reason || 'unavailable' })
  }
  let choice
  try {
    const result = await response.json()
    choice = JSON.parse(result.choices[0].message.content)
  } catch {
    throw invalid()
  }
  const { i, text } = choice ?? {}
  if (!Number.isInteger(i) || i < 0 || i >= 225 || moves.includes(i)) throw invalid()
  return {
    i,
    text:
      typeof text === 'string'
        ? Array.from(text.replace(/[\u0000-\u001f\u007f]/g, ' ').trim())
            .slice(0, lang === 'en' ? 64 : 28)
            .join('')
        : '',
  }
}
