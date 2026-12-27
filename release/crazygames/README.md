# Foxfire Five: 3D Gomoku

## 首次送审

在[开发者后台](https://developer.crazygames.com/submit)选择 Basic。执行 `npm run build:crazygames` 后，上传 `dist/crazygames/` 目录内的全部文件，入口为根目录的 `index.html`。同名 ZIP 供移交和校验。三张封面和两段视频在 Details 阶段单独上传。

| 表单项 | 本次选择 |
| --- | --- |
| Game name | Foxfire Five: 3D Gomoku |
| Game engine | HTML5，Three.js / WebGL 2 |
| Progress save | Yes, using the Data Module from the CrazyGames SDK |
| Mobile devices / orientation | Yes / BOTH |
| Online multiplayer | No。首发支持单人和同屏双人 |
| CrazyGames muting audio through SDK | Yes |
| Languages | English, Chinese (Simplified), Japanese, Korean |
| 类别和标签 | Board game, Puzzle, Strategy, Logic, 3D, 2 Player |
| 其他渠道 | 已有[独立网页版](https://zhaojunming-cathy.github.io/3D-Gomoku/)，选择非独家发行 |
| 付费和广告 | 无内购、无广告、无外链、无第三方登录 |
| 创作说明 | 如实披露 AI 辅助制作，含[插画](../../assets/art/README.md)和[封面](ART.md)。视频来自项目的 3D 实机渲染 |

## Description

Can you spot the move that wakes the dragon? Line up five black spirits to summon it, or win with white to call down a phoenix. Start with a two-move puzzle on a floating island, then outwit five fox rivals or pass the board to a friend on the same device.

Explore 60 puzzles across five realms and try a fresh challenge each day. Earn three stars by solving a puzzle without hints or takebacks. Missed a winning move? Replay the round and compare your moves with a solution.

## Controls

- Click or tap an empty intersection to place a stone. Connect five horizontally, vertically or diagonally to win a match.
- On a touchscreen, hold to magnify, slide to aim and release to place your stone.
- Drag to rotate the camera. Scroll or pinch to zoom.
- Press 2 for a top-down view, R to reset the camera and Z to undo when available.
- Use the pause button to change settings or return to the menu.

## QA notes

Choose Play Puzzles. Tap the gold flower, wait for the fox to block one end, then play at the other end to complete five. The first puzzle has two player moves. For a full match, choose Play vs AI or 2 Players. The latter is local pass-and-play. Progress saves after each move. Sound follows the platform mute setting.

| 素材 | 文件 | 规格 |
| --- | --- | --- |
| 横版 | [封面](landscape.jpg) · [预览](landscape.mp4) | 1920 × 1080 |
| 竖版 | [封面](portrait.jpg) · [预览](portrait.mp4) | 封面 800 × 1200，视频 1080 × 1620 |
| 方形 | [封面](square.jpg) | 800 × 800 |

预览为 19 秒无声 H.264 视频。用 `npm run preview:crazygames` 从原有封面和游戏中的两局胜局重建。用 `npm run test:media` 校验尺寸、时长、音轨、体积和首帧。生成预览需要系统安装 Chrome。

## 发行检查

1. 执行 `npm run check` 和 `npm run test:portal`。前者检查通用游戏，后者重建两个平台包，用模拟 SDK 检查嵌入、存档、语言、静音、首关胜利及错误恢复。可追加 `TEST_ENGINE=webkit node tests/portal.mjs basic blocked` 和 Firefox 检查。
2. `npm run test:portal:live` 使用官方 SDK 的 local 模式，以及真实的临时好友房。不登录平台账号，不呼叫广告。此项需要网络连接。
3. 在后台 Preview 运行平台 QA。确认首局可操作时记录 gameplayStart，暂停和结算触发 gameplayStop，恢复后重新记录。检查手机版两种方向、静音切换和重载续局。检查后台的实际下载大小、浏览器报错与游戏事件。
4. 提交后以 My Games 中的状态为准。平台会比较开玩转化、平均游玩时间、留存和封面点击率。Basic 没有广告收入，达到平台要求并收到 Full Launch 邀请后再申请正式发行。

## 获邀后才使用的版本

`npm run build:crazygames:full` 输出 `dist/crazygames-full/`。这个包增加两人网络房、平台邀请、玩家昵称和两种 SDK 广告。房间入口与普通网页隔离。房间只通过 HTTPS 临时转发昵称和棋步，保留同桌再战，未开放聊天。需要用户的网络能够访问 Supabase。发布前检查真实账号、好友加入、临时房间数据披露、服务配额、SDK 广告回调和平台审核结果。后台更改联机选项时，填写双人房间。

插播只在玩家主动进入下一局时考虑，教学关、好友联机和棋局中不插播。暂停页提供看完广告换三次自动提示的可选入口，玩家仍可使用免费的手动提示。失败和取消不会发奖。离线模式或 SDK 初始化失败时关闭广告与平台联机。

依据 [发行流程](https://docs.crazygames.com/)、[基本要求](https://docs.crazygames.com/requirements/intro/)、[体验质量](https://docs.crazygames.com/requirements/quality/)、[素材规格](https://docs.crazygames.com/requirements/game-covers/)、[广告](https://docs.crazygames.com/requirements/ads/)和[联机要求](https://docs.crazygames.com/requirements/multiplayer/)复核。
