# 弈境网页联机服务 · 接入与设计说明

适用于两人、轮流行动、双方可知完整局面的网页棋类。对局状态由客户端维护。服务端提供临时配对、占座和消息转发。没有账号、战绩、统计、裁判或排行榜。小程序、原生网络栈和隐藏信息棋类需要另行设计。

## 从哪里开始

五子棋有独立 Git 仓库。可单独构建的公共源码保存在 `五子棋/packages/online`，工作区的 `公共服务` 是指向此目录的相对符号链接。模块不依赖五子棋源码、UI 或第三方库。单独克隆其他游戏时需同时提供此包。采用支持 TS 源文件的打包器，从同级游戏目录运行以下命令。

```sh
npm install --save file:../五子棋/packages/online
```

引入 `@yijing/online`，也可在工作区内直接导入 `../../公共服务/index.ts`（从游戏的 src 目录）。使用 TypeScript 时允许 .ts 扩展名，打包目标 ES2022 + DOM。只在浏览器中启动房间。不要把管理密钥放进客户端。更换环境时统一改 room-config.ts 中的项目地址和可发布密钥。各游戏自行提供正式分享 URL。

| game_id | 客户端入口 | 房间位置 | 规则层需要决定的内容 |
| --- | --- | --- | --- |
| gomoku | 现有 src/room-link.ts | gomoku.rooms | 继续采用旧棋谱、原短码和旧版长码 |
| xiangqi | defineGame | shared.rooms | 0–89 起终点可编码成 from × 90 + to，校验将军、长将、重复局面 |
| weiqi | defineGame | shared.rooms | 预设映射棋盘大小、贴目、让子和劫规则，约定停一手、数子协商 |
| animal_chess | defineGame | shared.rooms | 确认棋盘版本、吃子、河道与陷阱规则，暗棋不能信任双方共享的底牌 |

后三行是可用协议和建议编码。对应成品游戏尚未接入。引入第五种游戏时，先通过新迁移扩展 shared.rooms 的检查约束和 shared.exchange 的允许列表，再更新 GameId、defineGame 及隔离测试。需要专用表时才创建对应 Schema。

## 最小接入示例

以下以中国象棋为例。engine 和 ui 代表游戏提供的规则引擎和界面。validate 必须同步、无副作用，遇到非法棋谱返回 false。服务仅传递字符串，收包端必须校验版本、局号、行棋方、手数、合法性和协商状态。规则校验不能只做坐标范围检查。

```ts
import { defineGame, type Events } from '@yijing/online'

const game = defineGame({
  game: 'xiangqi',
  version: 1,
  maxPlies: 600,
  validate: (side, preset, moves) =>
    preset === 1 && engine.canReplay(side, moves),
})

const events: Events = {
  progress: text => ui.status(text),
  connected: () => ui.ready(),
  unstable: paused => ui.freeze(paused),
  lost: reason => ui.disconnected(reason),
  message: packet => engine.validateAndApply(JSON.parse(packet)),
}

async function host() {
  const link = game.open(events)
  try {
    await link.host(game.invitation(1, 1, engine.history()))
    ui.showCode(link.id) // 创建成功后才展示，碰撞时可能换码
    return link
  } catch (error) {
    link.close()
    throw error
  }
}

async function join(code: string) {
  const link = game.open(events, code)
  try {
    await link.join(({ side, moves }) => {
      const [version, preset, ...history] = moves
      engine.restoreAsGuest(side, version, preset, history)
    })
    return link
  } catch (error) {
    link.close()
    throw error
  }
}
```

1. 房主先初始化棋盘。side 为房主阵营 1 或 2，与谁先走分别处理。分享本游戏的网址加 `#room=八位数字`，保留前导零。客人确认后才调用 join。各游戏独立解析分享页面，勿跨游戏转发裸码。
2. host 和 join 完成只表示发起连接。收到 connected 才开放棋盘。双方的业务消息格式自行定义，例如 `[版本,局号,手数,动作,参数]`。调用 `link.send(JSON.stringify(packet))`，返回 false 时不要提交本地走子。true 表示进入发送流程，未保证对方已收到。非法消息应抛错并停止同步。
3. 刷新恢复时将 link.snapshot()、业务棋局和时间戳一起保存在当前标签的 sessionStorage，键用 game.storageKey，并按渠道再区分。调用 link.close(true) 保留座位。建议 90 秒内提示一次，确认后先恢复业务状态，再调用 `game.open(events, saved.id, saved).resume()`。恢复走 HTTPS。显式离局调用 link.close() 并清空缓存。座位凭证不得写入链接或日志。
4. 双方均传第四参数 true 可选择仅 HTTPS，例如 `game.open(events, undefined, undefined, true)`。恢复时沿用同一参数。此渠道和默认网页短码分开。原五子棋手动直连沿用 YJ1 信令，其他棋种先使用自动房间，勿直接复用无棋种标记的手动码。

## 不同规则和大棋谱

- 新游戏邀请的 moves 为整数数组 `[协议版本, 规则预设, ...棋谱]`。初始版本从 1 开始，预设值由各游戏维护映射表。遇到不兼容升级递增 version。匹配时若规则或版本不兼容，客人应关闭连接并重新邀请。五子棋仍发送原始落点数组，上限 224。
- 每个整数绝对值不超过 999999999。含头部最多 1024 项，PostgreSQL JSONB 文本最多 5500 字节，请求 payload 最多 22000 字节，包含压缩信令。超过限制时应提示不能发送完整续局，不能静默截断。长局可另行设计带校验的紧凑局面编码，必须保留判定重复或劫争所需的历史。
- 新游戏单条消息最多 160 个 UTF-16 代码单元，JSON 字符串编码后最多 220 字节。每座位缓存最近 8 条，序号用于去重和补发。不要传动画、逐帧状态、完整棋谱或聊天流。超出窗口或双方状态不一致时停止并重新邀请。
- 计时、悔棋、求和、认输、再来一局、规则变体、断线裁决都由业务层处理。直连双方可见对方网络信息，转发服务能看到转发内容。对竞技排名或隐藏信息有要求时需独立的可信裁判与身份系统。

## 云端与兼容性

[项目控制台](https://supabase.com/dashboard/project/rvhtnrrboeyfeifbvfix/editor) 当前显示名为 Gomoku。Table Editor 切换 shared 或 gomoku。xiangqi、weiqi、animal_chess 暂留空。不要把内部 Schema 添加到公开 API 列表。

- 五子棋网页和旧客户端继续使用 public.gomoku_room。public.game_room 多传 game_id，传 gomoku 时委托给旧函数，其余值仅允许上表的三种。迁移不修改原函数、旧表、旧房间、限流和抖音配置。
- 新房间主键由游戏标识和渠道化房间标识共同散列。不同游戏允许使用同一数字码，查找只在当前游戏内进行。其他游戏的码通常显示过期，同号存在时只命中本游戏房间。短码不验证身份，只应私下分享。座位另用独立随机 128 位凭证，服务器保存散列。
- 公共入口为 SECURITY INVOKER，anon 可执行。私有 shared.exchange 固定空搜索路径，表开启 RLS 并撤销直接访问。不要将用户登录后的令牌直接用于这个匿名入口。
- create 等待 10 分钟，claim 后 90 秒内握手，answer 后 direct 清除信令，直连房间保留 6 小时且正常下棋不轮询。失败切 relay，活跃时延长至 30 分钟。close 主动删除。过期记录在下一次创建或占座时清理。三个新游戏合计上限 512 间，每分钟创建 90、占座 300 次，有来源地址时每地址 15、45 次。五子棋有自己的额度。共享项目的计算资源仍需共同监控。
- 新环境按顺序执行仓库 supabase/migrations 下的 20261227191417_gomoku_rooms 和 20261230142702_shared_game_rooms。已部署项目无需重跑。回退客户端时直接恢复旧网页构建。公共入口异常时先停新游戏建房，待对局结束后通过新迁移撤销 public.game_room 授权，保留原入口和数据。

在 SQL Editor 查看活跃数量，避免读取邀请、信令和棋谱。

```sql
select game_id, mode, count(*) as active
from (
  select game_id, mode from shared.rooms where expires > now()
  union all
  select 'gomoku', mode from gomoku.rooms where expires > now()
) rooms group by game_id, mode;
```

## 发布前自测

在五子棋目录运行。后三条使用真实临时房间，浏览器测试需要本机 Chrome 和可访问的网络。

```sh
npm run build
npm test
node tests/shared-rooms-live.mjs
node tests/shared-browser.mjs
npm run test:rooms
```

跨版本测试先在构建前另存旧独立 HTML，构建后执行 `LEGACY_HTML=/绝对路径/旧版.html node tests/rooms-browser.mjs`。每个新棋种另测非法棋步、异版本、错预设、双方先后手、刷新重连、悔棋和终局。shared-browser 使用 300 项模拟载荷检查传输，不对围棋规则作判断。
