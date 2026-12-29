# 弈境 · 灵棋的抖音小游戏构建

起点是网页主线 `cdeb64e415e99187c31a8ab52855b15092ec50fc`。项目入口在 [src/tt](../src/tt)，构建过程在 [scripts/tt](../scripts/tt)。抖音产物和网页产物可分别生成。

## 本地构建

使用 Node.js 24、npm 和本机 Chrome。Chrome 用于构建时读取原版样式及测试。手机运行时无需 Chrome，也不用加载网页。

```sh
npm ci
npm run build:tt
```

在抖音开发者工具里选择小游戏，导入 `dist/tt-game/`。默认使用本项目的抖音 App ID。如需为另一个有权测试的应用构建，可以设置 `DOUYIN_APP_ID`。模拟器和手机预览都需要使用有对应权限的开发账号。登录开发者工具后也可在项目根目录通过 CLI 生成预览码。

```sh
douyinide create-preview-qrcode -c Codex --path "$PWD/dist/tt-game"
```

正式预览前以无调试变量的 `npm run build:tt` 重新构建。预览码由平台管理有效期和扫码权限。预览不会提交审核。

项目由 esbuild 预先编译至 ES2020。开发者工具可能提示超过 500 KB 的 `engine.js` 和 `game.js` 会跳过 ES5 转换。运行时需要支持 WebGL 2 的宿主。启动时如无法创建上下文，会提示原因并允许重试。

## 复用范围

- 启动仍走 `boot()`、`Hall`、`play()` 和 `Match`。三个平台共享棋规、战术、题库、AI、镜头、3D 世界、动画、材质、特效、乐曲、语言和存档格式。抖音只在 WebGLRenderer 创建后挂接输出层，在好友联机入口补充缺失能力的提示。
- 原样使用 [src/index.html](../src/index.html) 和各份 CSS。构建时运行原网页的菜单逻辑，采集各断点下控件的布局、字体、颜色、图标和状态，生成三倍密度的无损装饰图集。运行时由轻量 DOM 执行原监听器，以 Canvas 2D 绘制实际的棋谱、文本和控件。各个按钮仍然可单独点按。造型册的分组选单可以滑动查看全部 20 项。
- 抖音画布的左上区域及底边使用安全区，顶栏避开右上胶囊。短屏俯视下，若提示会压到首排交点，就把提示放到胶囊旁的空位。所有视角继续使用 [CameraRig](../src/view.ts)，不通过移动相机躲避控件。
- 使用第一张 Canvas 的 WebGL 2 上下文输出场景，保留原来的抗锯齿、色调映射、动态分辨率、阴影和粒子。每次 Three.js 主画面渲染完成便复制颜色缓冲并合成 UI。按实际 alpha 属性匹配 RGB 或 RGBA 格式，防止部分 WebKit 只显示界面。一律沿用原版画质档位和玩家的省电选项。
- 触摸映射至原版 Pointer 事件，覆盖拖拽、双指缩放与平移、长按放大镜和取消。后台切换发送原有的可见性事件。存档通过 `tt.getStorageSync` 和 `tt.setStorageSync` 保留在本应用。浏览器和手机沙盒各自保存进度。没有为迁移数据上传玩家存档。
- 原游戏由同一套音频代码控制配乐、合成音效、音量和淡入淡出。小游戏将它接到 [tt.getAudioContext](https://developer.open-douyin.com/docs/resource/zh-cn/mini-game/develop/api/javascript-api/media/audio/tt-get-audio-context)。AI 用预打包的 [Worker](https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/develop/api/javascript-api/worker/tt-create-worker) 运行。创建失败或超时时，在主线程执行相同难度的原始搜索。

## 资源和兼容性

| 分区 | 内容 |
| --- | --- |
| 主包 | 引擎、运行环境、AI Worker、主庭、进度提示、共用控件、棋局基础界面 |
| court | 棋盘、人物、棋灵、庭院和环境反射 |
| tale | 旅行造型和原版龙凤模型 |
| vista | 五幅场景背景 |
| musicA、musicB | 原版六首 MP3 |
| paper | 其他面板的无损样式图集 |

沿用网页版模型切片与无损还原。每个二进制文件按长度和 CRC32 校验，失败时独立重试。CRC32 只检查读取是否完整。分包加载按包名合并并发请求。遇到内存提醒会回收已解码的界面图集，下一次绘制从原始数据重新载入。构建会打印各包字节数，并检查项目设定的单包 4 MiB 和总计 20 MiB 预算。平台按实际后台和开发者工具校验为准。参见[小游戏配置](https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/develop/framework/mini-game-configuration)、[分包加载](https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/develop/guide/basic-function/subpackages/introduction)和[内存警告](https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/develop/api/javascript-api/foundation/performance/tt-on-memory-warning)。

## 联机与平台边界

八位房号、复制、扫码、邀请链接、对局、悔棋、认输与再战使用网页的协议。应用内分享只传房号，接收端读取启动或前台参数 `room`。分享链接和房间二维码仍可供网页版加入。若无原生 WebRTC，普通房间可使用已有 HTTPS 转发。没有安全随机数时不生成席位凭证。

**正式房间要求通过服务器域名校验。** 当前网页使用的 `rvhtnrrboeyfeifbvfix.supabase.co` 在本次开发者工具验证时未列入应用白名单。普通房间的直连协商与转发都会用到该服务。要在抖音开放平台配置符合条件的 HTTPS 请求域名，具体条件参见[网络通信规则](https://developer.open-douyin.com/docs/resource/zh-cn/mini-game/develop/guide/basic-function/network)。可以沿用经平台批准的现有域名。若原域名不符合要求，可以用应用方自有的已备案域名，在相同路径反向代理原有 RPC。

代理仅放行 `POST /rest/v1/rpc/gomoku_room`，上游固定为原房间服务，校验 TLS 证书，保留 JSON、响应状态码和请求的公开 apikey，不记录请求体或席位凭证。勿向客户端下发服务端密钥。完成域名备案、部署和抖音后台配置后，将已获准的 HTTPS 源传给构建，不含路径及尾随斜杠。

```sh
TT_ROOM_ORIGIN=https://rooms.example.com npm run build:tt
```

此处使用示例域名。环境变量只改变房间请求的源，网页、分享地址和协议保持原样。仅在本地开发者工具需要联调房间时，可用 `TT_DEBUG=1 TT_IDE_ROOM_TEST=1 npm run build:tt` 临时关闭开发环境的 URL 检查。普通构建始终开启检查。不要用调试结果判断手机端白名单已生效。

接入获批域名后，先用相同的 `TT_ROOM_ORIGIN` 运行 `npm run test:tt:rooms`，检查房间请求只发往预期接口、复制的链接仍指向原网页，以及双方能否完成落子、悔棋和认输。该命令通过本机浏览器访问接口，代理需要允许测试页的跨源请求。再用开启域名检查的小游戏包从抖音环境验证创建和加入房间。

- 手动 YJ1 邀请和应答需要 WebRTC DataChannel 和压缩流。缺少能力时保留入口和原有不支持提示。可在获准域名下使用普通房间。若要求在无 WebRTC 的设备上手动交换跨端邀请码，需另行确定网页与小游戏共同支持的协议。
- 保留原全屏按钮。小游戏已经铺满宿主窗口。宿主不提供浏览器全屏接口时，点击会沿用原版提示“此窗口不支持全屏”。不隐藏系统胶囊。
- 验收基准为公开网页。仅在本机回环服务配置私钥时才有的联网 AI 保持其原有启用条件。小游戏包含网页公开版全部五名本地 AI，不随包分发私钥。
- 页面文字由设备字体渲染，字形、阴影、浏览器原生表单和菜单模糊可能有细微差异。粒子、落花和角色动作随截图时刻变化。真机需要另验设备图形驱动、声音、分享回跳和长时间运行。

## 回归命令

```sh
npx tsc --noEmit
npm test
npm run test:tt
npm run test:tt:rooms
```

`test:tt` 在 `test-output/tt/debug/` 生成独立的调试包。测试将小游戏代码与浏览器环境隔离，以宿主接口驱动实际的打包代码。覆盖资源逐字节比对、四种语言、音乐和设置、关卡和对局、相机、图鉴、场景、演出、复盘、存档、分包重试及 Worker 失败。七种视口分别检查关键控件与 225 个交点的默认和俯视投影。全关卡用原题标准走法推进游戏时钟，验证 60 关、180 星、每日挑战和重启。另有实时触摸完成首关和双人对局。已安装 Playwright WebKit 时，生成调试包后可以运行 `TT_TEST_BUILD=1 TT_WEBKIT=1 node tests/tt.mjs`。

`test:tt:rooms` 单独访问原版测试房间服务和公共 STUN，临时创建房间，使用两个独立上下文检查网页互通、纯 HTTPS 转发与手动邀请。它不能替代抖音域名校验或真机测试。

开发者工具调试包用 `TT_DEBUG=1 npm run build:tt`。对照点击前后截图、截图缩放、触摸坐标和控制台的 `YJ_STATE`、`YJ_ACTION`、`YJ_VIEW`、`YJ_AI` 可核实状态变化。普通包去掉这些输出和调试对象。
