# 知座 Carrel

> 属于你的专注小屋：选一段时间，在雪山、窗景与书桌前不被打扰地完成今天最重要的事。

[![Vue 3.5](https://img.shields.io/badge/Vue-3.5-42b883?logo=vue.js&logoColor=white)](https://vuejs.org/)&nbsp;[![TypeScript 6](https://img.shields.io/badge/TypeScript-6-3178c6)](https://www.typescriptlang.org/)&nbsp;[![Vite 8](https://img.shields.io/badge/Vite-8-646cff?logo=vite&logoColor=white)](https://vite.dev/)&nbsp;[![Arco 2.59](https://img.shields.io/badge/Arco-2.59-165dff)](https://arco.design/vue/)&nbsp;[![GPL-3.0](https://img.shields.io/badge/GPL--3.0-blue)](LICENSE)

知座（英文名 **Carrel**）是一个纯前端的专注计时 Web 应用：首页是一颗以雪山为背景的专注计时卡片，点击「开始专注」后进入全屏专注空间，可切换写实场景背景、混合环境音，并支持隐藏全部界面的沉浸模式。无需注册、无后端依赖，所有偏好保存在本机浏览器中。

## ✨ 功能特性

- **专注计时**：基于时间戳计算，切换标签页或设备休眠后不漂移；支持开始 / 暂停 / 继续 / 再来一轮，返回首页后计时继续并可随时回到专注空间，标签页标题同步显示剩余时间与状态。
- **时长选择弹窗**：20 / 25 / 45 / 60 分钟快捷单选，或 5–90 分钟时间滑杆（步进 5 分钟，支持键盘调节）。
- **全屏专注空间**：场景背景全屏铺满，视频背景始终静音；提供计时卡片、细进度条、环境总音量、静音与暂停控制。
- **10 个可切换场景**：「雪山景色」「雨夜窗边」「深夜书房」「山野营地」「阳光图书馆」支持循环视频背景，选择自动记忆；其余 5 个暂未接入视频的场景标记为「开发中」并禁用；每个场景附带一组搜索关键词（如雨夜、窗边、书桌、城市夜景），可在环境设置中按名称、氛围或关键词搜索背景（支持空格分隔多词）。
- **专注环境弹窗**：音乐模块（风格、音量、随机播放）暂未接入真实音频，标记为「开发中」并禁用；29 路环境音声道（噪音 4 / 自然 14 / 生活 11）每路独立开关与音量，已接入「篝火」「壁炉」「咖啡馆」「空调」「打字」「写字」真实音频，实际音量 = 声道音量 × 总音量，其余未接入的声道标记为「开发中」并禁用。
- **沉浸模式**：一键隐藏顶部信息、计时卡片与底部控制条，仅保留右下角低干扰小倒计时；移动指针或触摸时短暂显示退出按钮，`Esc` 也可退出。
- **手机横屏模式**：手机端专注页顶栏提供横屏按钮，优先请求全屏并锁定系统横屏；不支持方向锁定的浏览器（如 iOS Safari）自动以 CSS 旋转模拟横屏，控制条、计时卡片与环境设置弹窗同步按横屏排版；再次点击按钮、`Esc` 或设备已物理横置时恢复/切回原生布局。
- **完成提示音**：倒计时归零时通过 Web Audio 实时合成四音上行铃音，不依赖音频素材，也不受环境音静音影响。
- **细节与无障碍**：桌面 / 平板 / 手机（含 320px 极窄屏）与矮横屏适配；完整键盘操作、弹窗焦点陷阱与回归；遵循 `prefers-reduced-motion`；字体、图片、视频、音频全部本地打包。
- **设计系统**：Linear 风格深色界面，Arco Design Vue 组件，全站统一使用 MiSans 字体（手机端字重自动调轻一档，避免小屏显示发粗），单一强调色 `#5e6ad2`，全站 4 档字号（12 / 14 / 20 / 64px）、8 倍数间距。

## 🖼️ 预览

> 仓库暂未内置截图或演示视频。运行项目后访问 `http://localhost:5173/` 查看首页与专注空间；如需展示，可将截图保存为 `docs/preview.png`，再取消下方注释。

<!-- ![预览图](docs/preview.png) -->

## 🧱 技术栈

- 语言：TypeScript + Vue 单文件组件（`<script setup>`）
- 框架：Vue 3.5 + Vite 8
- 数据库：无（纯前端应用，偏好保存在 `localStorage`）
- 其他：Arco Design Vue 2.59（按需引入组件与样式）、HTMLAudioElement + Web Audio API、oxlint / ESLint / Prettier / vue-tsc，Node.js `^22.18.0` 或 `>=24.12.0`

## 📦 安装

```bash
# 克隆仓库
git clone https://github.com/code-dream-star/Carrel.git

# 进入目录
cd Carrel

# 安装依赖
npm install
```

## 🚀 使用

```bash
# 启动开发服务（默认 http://localhost:5173/）
npm run dev
```

简单示例——把新的环境音接入「篝火」之外的声道：

```ts
// src/composables/useAmbienceAudio.ts
import campfireAudio from '@/assets/audio/篝火.mp3'
import fireplaceAudio from '@/assets/audio/壁炉.mp3'
import cafeAudio from '@/assets/audio/咖啡馆.mp3'
import rainAudio from '@/assets/audio/小雨.mp3' // 1. 把音频放到 src/assets/audio/

const SOUND_SOURCES: Partial<Record<SoundId, string>> = {
  campfire: campfireAudio,
  fireplace: fireplaceAudio,
  cafe: cafeAudio,
  lightRain: rainAudio, // 2. 补一条声道 → 音频映射
}
```

保存后，新声道的开关、音量、总音量、静音、暂停 / 继续与本地记忆会自动生效。

## ⚙️ 配置

项目没有环境变量与后端配置，所有个性化设置都保存在浏览器 `localStorage` 中（键前缀 `carrel.focus.`，存储不可用时自动回退默认值）：

| 存储键 | 说明 | 默认值 |
| --- | --- | --- |
| `carrel.focus.duration` | 上次保存的专注时长（分钟，5–90） | `20` |
| `carrel.focus.scene` | 当前场景 id | `snow-mountain`（雪山景色） |
| `carrel.focus.volume` | 专注页底部环境总音量（0–100） | `70` |
| `carrel.focus.ambience.v2` | 音乐风格、音乐音量、随机播放与 29 路声道状态 | 音乐音量 `38`，所有声道关闭 |

> ⚠️ 仓库不包含任何密钥或私密配置；请勿把真实密钥、密码提交到仓库。

常用自定义入口：

- 调整主题色板、字号与间距：`src/assets/main.css` 顶部 CSS 变量
- 新增场景：把图片放到 `src/assets/images/scenes/`、视频放到 `src/assets/video/`，再在 `src/composables/useFocusScene.ts` 的 `FOCUS_SCENES` 中补一条配置并填写 `video`；同步补齐 `meta` 与一组搜索关键词（画面元素、氛围、用途联想词）；只有带 `video` 的场景可切换，未接入的会显示「开发中」并禁用
- 替换首页背景视频：修改 `src/App.vue` 中对 `snowMountainVideo` 的导入

## 📁 目录结构

```text
Carrel/
├── public/
│   └── favicon.svg              # 站点图标
├── src/
│   ├── main.ts                  # 应用入口，按需注册 Arco 组件与样式
│   ├── App.vue                  # 首页布局、计时卡片、标题同步与完成提示音
│   ├── assets/
│   │   ├── main.css             # 字体、设计 token、Arco 暗色主题与公共弹窗样式
│   │   ├── audio/               # 环境音素材：篝火.mp3、壁炉.mp3、咖啡馆.mp3、空调.mp3、打字.mp3、写字.mp3
│   │   ├── fonts/               # MiSans 可变字体子集
│   │   ├── images/              # 场景封面（scenes/）与旧版背景图
│   │   └── video/               # 雪山景色.mp4、雨夜窗边.mp4、深夜书房.mp4、山野营地.mp4、阳光图书馆.mp4
│   ├── components/
│   │   ├── BrandLogo.vue        # 品牌标识（拱形图标 + Carrel 字标）
│   │   ├── DurationDialog.vue   # 时长选择弹窗（快捷项 + 滑杆）
│   │   ├── FocusRoom.vue        # 专注空间（背景、计时、控制条、沉浸与横屏模式）
│   │   ├── AmbiencePanel.vue    # 专注环境弹窗（场景选择 + 声音混音）
│   │   └── SnowfallLayer.vue    # 首页落雪氛围层
│   └── composables/
│       ├── useFocusTimer.ts     # 计时状态机、时长偏好与格式化
│       ├── useFocusScene.ts     # 场景清单、当前场景与本地记忆
│       ├── useAmbienceMix.ts    # 29 路声道与混音状态及持久化
│       ├── useAmbienceAudio.ts  # 已接入音频的播放控制
│       └── useCompleteChime.ts  # Web Audio 合成的结束提示音
├── index.html
├── package.json
├── vite.config.ts
├── LICENSE
└── README.md
```

## 🛠️ 开发

```bash
# 代码检查（oxlint + ESLint，自动修复）
npm run lint

# 类型检查
npm run type-check

# 生产构建（类型检查 + 打包到 dist/）
npm run build

# 预览生产构建
npm run preview

# 格式化 src/
npm run format
```

> 项目暂未配置自动化测试，提交前请至少运行 `npm run lint` 与 `npm run build`，并在桌面与移动视口手动确认主要交互。

## 🤝 贡献

欢迎提交 Issue 和 Pull Request。

1. Fork 本仓库
2. 新建分支：`git checkout -b feature/xxx`
3. 提交修改
4. 推送分支
5. 发起 PR

## 📝 更新日志

项目暂未单独维护 `CHANGELOG.md`，变更记录可查看 [Git 提交历史](https://github.com/code-dream-star/Carrel/commits/main)。

## 📄 开源协议

本项目采用 [GPL-3.0](LICENSE) 协议。

## 🙏 致谢

- [Vue](https://vuejs.org/)、[Vite](https://vite.dev/)、[Arco Design Vue](https://arco.design/vue/) 及其线性图标库
- [MiSans](https://hyperos.mi.com/font/) 字体（小米）
- 所有为本项目提供场景图片、视频与环境音素材的创作者

## 📮 联系

- Issue 反馈：[github.com/code-dream-star/Carrel/issues](https://github.com/code-dream-star/Carrel/issues)
- 仓库主页：[github.com/code-dream-star/Carrel](https://github.com/code-dream-star/Carrel)
