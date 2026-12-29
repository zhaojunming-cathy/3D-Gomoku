import { boot } from '../bootstrap'
import { installPlatform } from '../platform'

installPlatform({
  channel: 'douyin',
  friends: true,
  fullscreen: true,
  progress: window.localStorage,
  attachRenderer: window.attachRenderer,
})
boot()
