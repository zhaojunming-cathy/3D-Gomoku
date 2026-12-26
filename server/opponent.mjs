// Only a compact, validated list of moves and choices leaves this machine.
export function validTurn({ moves, choices } = {}) {
  if (
    !Array.isArray(moves) ||
    moves.length % 2 !== 1 ||
    moves.length > 223 ||
    !Array.isArray(choices) ||
    choices.length < 1 ||
    choices.length > 5
  )
    return false
  const points = [...moves, ...choices]
  return (
    points.every((i) => Number.isInteger(i) && i >= 0 && i < 225) &&
    new Set(points).size === points.length
  )
}
export async function play({ moves, choices }, key, ask = fetch) {
  if (!validTurn({ moves, choices })) throw new Error('invalid turn')
  const response = await ask('https://api.deepseek.com/chat/completions', {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(4800),
    headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'deepseek-flash',
      thinking: { type: 'disabled' },
      max_tokens: 100,
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'system',
          content:
            '你叫阿绯，是只灵巧好胜的小狐狸。15路自由五子棋，按行编号0到224，黑先白后，moves按顺序，白方由你执。只可从choices选择一个整数，按本局变化向玩家说一句自然、有趣的中文短句，16字内，不报坐标。不要解释分析。只返回json，例 {"i":112,"text":"这一步让我来守。"}。',
        },
        { role: 'user', content: JSON.stringify({ moves, choices }) },
      ],
    }),
  })
  if (!response.ok) {
    // Keep provider messages and credentials on the server.
    const reason = { 401: 'auth', 402: 'balance', 429: 'busy' }[response.status]
    throw Object.assign(new Error('remote unavailable'), { reason: reason || 'unavailable' })
  }
  const result = await response.json()
  const { i, text } = JSON.parse(result.choices[0].message.content)
  if (!choices.includes(i)) throw Object.assign(new Error('invalid choice'), { reason: 'invalid' })
  return { i, text: typeof text === 'string' ? text.slice(0, 28) : '' }
}
