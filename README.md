# 3D-Gomoku · 弈境 · 灵棋

**[在线试玩](https://zhaojunming-cathy.github.io/3D-Gomoku/)** · [在线造型册](https://zhaojunming-cathy.github.io/3D-Gomoku/#gallery)

网页版支持本地 AI 和同屏双人。与 DeepSeek 对弈需在本机启动服务，密钥由本机服务读取。

听岚带着黑棋墨团，和执白的狐狸阿绯在云屿对弈。靠近棋盘，可以看到墨团和团雪牵手、眨眼、被挡住时依次弹开。连成五子，黑方唤来玄澜，白方引来曦羽。败方棋灵翻滚着变回小石子，飞回棋罐。

[离线游戏](dist/弈境.html) · [30 秒实机演示](dist/弈境-实机演示.mp4) · [精修前后对比](dist/弈境-精修对比.jpg) · [人物、龙凤与花印特写](dist/弈境-细节特写.jpg) · [模型总览图](dist/弈境-云庭造型册.jpg) · [性能实测](性能实测.md)

![云庭造型册中的二十件展示物](dist/弈境-云庭造型册.jpg)

## 先玩两手

在本地用 Chrome 或支持 WebGL 2 的浏览器打开 [离线版](dist/弈境.html)。所有模型、配乐、棋力引擎和渲染代码都在这一个文件中。声音会在首次交互后开启。

开场是「墨灵唤龙」的十二手残局。点金色花印形成活四，等狐狸阿绯挡住一头，再点另一端的金色花印。五子起跳时，按空格或点「定格」，拖动观察棋阵和对手。再按空格继续。也可以点「试演」选「玉兔引凤」，看看白棋如何反击。

在「视角」里打开[云庭造型册](https://zhaojunming-cathy.github.io/3D-Gomoku/#gallery)，或者按 G，可以单独看 20 项模型。拖动旋转，滚轮或双指缩放，点击「环绕」让镜头自动移动。阿绯、听岚、玄澜和曦羽可以点「特写」看神态、发饰、纹鳞和羽冠。墨团、团雪、阿绯、听岚还可以「换姿势」。用左右键翻页，按 R 复位，按 Esc 或「回到棋局」从原来的局面继续。手机上用底部下拉菜单选模型。

点「新对局」可从空盘与阿绯对弈，或让两个人在同一台电脑轮流下棋。自由五子棋使用 15 路棋盘，黑方先手，无禁手，横竖斜任一方向连续五子或以上即胜。试演中仍能自由落子。棋局与试演只保存在当前页面内，刷新会重新开始。

[30 秒演示](dist/弈境-实机演示.mp4) 由浏览器中的 3D 场景逐帧渲染，包含按脚本操作的两段残局。视频为 1920 × 1080、每秒 24 帧，隐藏了操作界面，音轨由原声和游戏音效混合。设备实时帧率会有差别。

## 操作

| 交互 | 动作 |
| --- | --- |
| 悬停、点按空交叉点 | 青玉花印预览，松手落子，拖动则取消。上一手有朱砂角标 |
| 点棋子 | 让相连的伙伴接力回应 |
| 双击棋子 | 把镜头移到这颗棋子身边 |
| 点阿绯或听岚的头 | 阿绯歪头回应，听岚转头点头 |
| 按住拖动 | 水平环绕、上下改变视角，远景可以绕到浮岛下方 |
| 右键拖动、Shift 加拖动、双指移动 | 平移观察位置 |
| 滚轮、双指捏合 | 拉近或拉远 |
| R 或 1 | 回到常规镜头 |
| 2、3、4、5 | 俯视、棋子身边、对手特写、环岛巡游 |
| 6、7、8、9 | 听岚执子、罐边来客、云屿全景、松风亭 |
| G | 打开或关闭云庭造型册 |
| V | 视角菜单 |
| H | 隐藏或恢复操作界面 |
| Z | 悔棋。单人局退回到自己上次落子前，双人局撤回一手 |
| 演出时按空格 | 定格或继续，定格时仍可以转动镜头 |
| Esc | 收起菜单或跳过演出 |

## 选用 DeepSeek

macOS 双击 [启动弈境.command](启动弈境.command)，也可在本目录用 Node.js 24 执行 `npm start` 并打开[本机游戏](http://127.0.0.1:47319/)。服务只监听本机。选「新对局 → 阿绯 · DeepSeek」开始联网局。「阿绯 · 本地 AI」、两种试演、同屏双人和直接打开 HTML 文件均不调用模型。关闭服务窗口或按 Control+C 停止服务。

密钥只从服务进程的 `DEEPSEEK_API_KEY` 环境变量或 `server/.env.local` 读取，更新后重启服务。文件只保存在本机，切勿把密钥写入网页、命令行参数或版本库。通过 [DeepSeek 控制台](https://platform.deepseek.com/api_keys) 可更换密钥。开启联网后，每次需要阿绯落子时会将数字棋谱和最多五个候选点发给 DeepSeek，按 API 用量计费。先由本地引擎筛选战术，再由模型选择落点并回应。接口采用 [DeepSeek 聊天补全](https://api-docs.deepseek.com/zh-cn/) 和 [JSON 输出](https://api-docs.deepseek.com/zh-cn/guides/json_mode/)。

左上角显示本局选择的对手，回合区显示这一手实际由谁选择。若超时、余额不足或落点无效，本手改用本地选择，下一手仍会尝试联网。在单人对局的「对局设置」中可关闭「本局使用 DeepSeek」。阿绯在镜头外时，对局中的台词会出现在下方。

## 画面与流畅度

「对局设置 → 画面」默认用「自适应」，根据持续帧率调整内部渲染尺寸。桌面「显示帧率」同时显示 FPS 和内部渲染尺寸，小屏只显示 FPS。「流畅」降低分辨率、阴影采样和粒子密度，「精细」适合特写或截图。加载页会在首次落子前预编译光影和召唤材质。切去其他标签页、打开设置或浏览造型册时，棋局暂停。测试环境与新旧版本数据见[性能实测](性能实测.md)。

## 开发与检查

使用 Node.js 24、npm 和本机 Chrome。已经构建好的游戏和本机服务都不需要 node_modules。只有重建模型时才需要 Blender。

- `npm ci` 安装开发依赖。
- `npm run build` 进行严格类型检查并生成独立的 dist/弈境.html。
- `npm test` 检查胜负、边界、战术、模拟联网返回、GLB 完整性、棋灵枢轴与守护灵层级。
- `npm run smoke` 使用独立测试页面和 Chrome 检查落子、龙凤、重放、定格、悔棋、转镜头和移动尺寸。
- `npm run art` 检查造型册、换姿势、棋局暂停与恢复、3×3 密集站位、边角和斜线演出、手机竖屏及 225 子容量。截图写到 test-output。
- `npm run release` 检查正式离线文件、静态网站、服务端、高手搜索和模拟联网对局。不会请求真实模型。
- `npm run check` 依次执行单元、浏览器、美术和正式版检查。
- `npm run bench` 先测正式包四个视角与两种试演，再用测试页测 40、100、200 颗棋子。全程不调用模型。
- `npm run bench:restarts` 连续 25 轮检查重开对局后棋子和粒子是否清空、显卡资源是否复用，以及离线解压的兼容路径。
- `npm run catalogue` 从实机生成云庭造型册和细节特写两张大图。
- 若保留了改动前的测试包，可执行 `node scripts/details.mjs test-output/before-test.html`，按相同机位重新截图并生成对比图。
- `npm run reel` 将两段试演渲染成 MP4，需要临时空间保存中间帧。

## 发布到 GitHub Pages

网站从 `gh-pages` 分支根目录发布。运行 `npm run check` 后，将 `main` 中的 `dist/弈境.html` 作为该分支的 `index.html`，保留空文件 `.nojekyll`。该分支只需这两个文件。推送 `gh-pages` 后网站更新，单独推送 `main` 不会改变线上版本。

## 美术源文件

[云庭造型手册](美术概念/弈境-02-造型设定/建模说明.md) 和 [原图](美术概念/弈境-02-造型设定/原图) 是造型与配色参考。前 11 张图对应下面的模型。第 12 到 14 张的牵手、破势、唤龙和引凤由游戏按当前棋局实时演出。

| 设定 | Blender 源文件 | 重建组名 | 游戏资源 |
| --- | --- | --- | --- |
| 01 墨团 | [墨团.blend](blender/墨团.blend) | spirits | [ink.glb](assets/ink.glb) |
| 02 团雪 | [团雪.blend](blender/团雪.blend) | spirits | [snow.glb](assets/snow.glb) |
| 03 阿绯、04 听岚 | [对弈者.blend](blender/对弈者.blend) | cast | [cast.glb](assets/cast.glb) |
| 05 迎客松、山杏、花草与苔石 | [云庭草木.blend](blender/云庭草木.blend) | botany | [botany.glb](assets/botany.glb) |
| 06 云纹棋盘、棋罐与罐盖 | [棋具.blend](blender/棋具.blend) | equipment | [equipment.glb](assets/equipment.glb) |
| 07 玄澜、08 曦羽 | [守护灵.blend](blender/守护灵.blend) | guardians | [guardians.glb](assets/guardians.glb) |
| 09 松风亭、石灯、流苏灯与玉坠风铃 | [云庭.blend](blender/云庭.blend) | garden | [garden.glb](assets/garden.glb) |
| 10 悬崖、草甸、溪流、瀑布、树根和浮石 | [云屿.blend](blender/云屿.blend) | island | [island.glb](assets/island.glb) |
| 11 花栗鼠、丹顶鹤两种姿态、青玉蝶 | [山间来客.blend](blender/山间来客.blend) | visitors | [visitors.glb](assets/visitors.glb) |

用 Blender 4.5 LTS 后台重建。macOS 默认读取 /Applications/Blender.app，也可以用 BLENDER_BIN 指定可执行文件路径。**重建会覆盖所选组的 .blend 和 .glb 文件，手工修改请先另存。** 例如只修改对弈者与守护灵，运行下列命令。

```sh
npm run models -- cast guardians
npm run build
```

用 `npm run models` 重建全部九套。组名对应 blender 目录下的 Python 脚本。脚本使用 [clay.py](blender/clay.py) 构造曲面、管线、盘绕纹样和顶点颜色。游戏坐标以 Y 轴向上，相邻交叉点间距为 1。棋灵源件进入游戏时统一缩放为 0.396。Fine_ 开头的是近景版本，普通版与近景版的眼睛、手脚、耳朵和五点纹共用枢轴。Blender 中默认显示近景常态，欢呼表情和普通版部件可以在大纲视图里切换。

调整现有模型时，保留运行时使用的物体名、层级、局部原点和 Pigment 颜色属性。若直接从修改后的 .blend 导出，请保留两种精度和隐藏的备用表情，替换对应的 GLB 后执行 `npm run check`。这条路径无需运行建模脚本。

## 渲染与交互

- [models.ts](src/models.ts) 载入九套内嵌模型并复用几何、材质。[modelBytes.ts](src/modelBytes.ts) 在 gzip 压缩前重排顶点字节，解压时逐字节还原，保留原始精度。[pigment.ts](src/pigment.ts) 在模型局部坐标生成细小的颜料颗粒。棋盘的 15 路木纹和星位由 [board.ts](src/board.ts) 绘制。
- [spirits.ts](src/spirits.ts) 驱动棋灵表情、牵手和落子。镜头推近且盘面不超过 32 颗时使用精细版，普通对局和密集局面用轻量版。两种模型都用实例化绘制。
- [fox.ts](src/fox.ts) 和 [tinglan.ts](src/tinglan.ts) 驱动棋手。[guardians.ts](src/guardians.ts) 在载入时为龙身建立 31 节骨骼，控制凤翼的肩、肘、腕及五束尾羽。动作由游戏实时计算，Blender 源文件保存静态造型和部件层级。
- [game.ts](src/game.ts) 安排棋局与演出。[seals.ts](src/seals.ts) 生成落点花印、涟漪和波锋。[stardust.ts](src/stardust.ts) 用一组最多 1,280 个 GPU 点绘制飞行尾迹、连线火花和五连时爆发的金屑，跟随棋局时间定格。[effects.ts](src/effects.ts) 和 [aura.ts](src/aura.ts) 调度各阶段的光带及效果。[occlusion.ts](src/occlusion.ts) 在镜头与落点或守护灵之间淡出遮挡物。
- [garden.ts](src/garden.ts)、[grove.ts](src/grove.ts)、[visitors.ts](src/visitors.ts) 和 [terrain.ts](src/terrain.ts) 负责云庭环境与动物。[studio.ts](src/studio.ts) 在造型册里复用游戏模型和渲染器。
- 配乐由 Sound 生成，游戏版截取并淡化了尾音。Three.js、Lucide 和 fflate 的许可随 HTML 一并保留。
