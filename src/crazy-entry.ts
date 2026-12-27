import { boot } from './bootstrap'
import { installPlatform } from './platform'
import { crazyPlatform, fullLaunch, withDeadline, type SDK } from './platform/crazygames'

async function initialize() {
  const script = document.createElement('script')
  script.src = 'https://sdk.crazygames.com/crazygames-sdk-v3.js'
  await new Promise<void>((resolve, reject) => {
    script.onload = () => resolve()
    script.onerror = reject
    document.head.append(script)
  })
  const sdk = (window as Window & { CrazyGames?: { SDK: SDK } }).CrazyGames?.SDK
  await sdk?.init()
  return sdk
}
void withDeadline(initialize(), 5500).then((sdk) => {
  installPlatform(crazyPlatform(sdk, FULL_LAUNCH ? fullLaunch : undefined))
  boot()
})
