import sharp from 'sharp'

export async function pwaIcons() {
  const portrait = sharp('assets/fox-icon.webp')
  const icons = [
    ['favicon-32', 32],
    ['apple-touch-icon', 180],
    ['icon-192', 192],
    ['icon-512', 512],
    ['icon-maskable-512', 512],
  ]
  return Promise.all(
    icons.map(async ([name, size]) => {
      // Keep the full portrait for OS masks. Zoom in on the eyes at tab size.
      const icon = portrait.clone()
      if (size === 32) icon.extract({ left: 127, top: 127, width: 1000, height: 1000 })
      const data = await icon.resize(size, size).png({ palette: true }).toBuffer()
      return ['pwa/' + name + '.png', data]
    }),
  )
}
