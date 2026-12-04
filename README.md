# copilot-desktop-zh-cn

## 给 GitHub Copilot 桌面版加中文界面

### ✅ 支持 **GitHub Copilot 桌面版 v1.6.1**（当前最新版）

### ✅ **无感启动**：点桌面上原来那个图标就是中文 —— 没有第二个图标，没有命令行黑窗

### ✅ **首帧即中文**：页面出现时已是中文，不会先闪英文字幕

<img src="docs/preview.png" width="760" alt="安装后的中文界面">

---

官方没有中文：界面文案编译在 `github.exe` 里，没有语言包、没有 i18n 接口、设置里也没有语言开关。
本项目在 WebView2 里做运行时文本替换，**不修改应用本体**，升级不受影响（升级后可能需补词）。

## 和另外两个汉化项目的区别

| | 本项目 | zhao818/copilot-desktop-zh | zh-hant-tw（繁中） |
| --- | --- | --- | --- |
| 支持版本 | **v1.6.1（最新）** | v1.1.x | 1.1.23 |
| 启动方式 | **点原图标**，无额外图标、无黑窗 | 双击 `.cmd`，窗口须常开 | 双击 `start-win.bat` |
| 首次渲染 | **首帧即中文** | 先英文后替换 | 先英文后替换 |
| 词库 | 1213 条正文 + 161 属性 + 54 规则 | 980+ 条 | 繁中用语 |
| 专有名词 | 免翻名单，绝不中英混排 | — | — |

## 为什么不是插件

Copilot 桌面版的插件体系（`plugins/`、`app-extensions/`、MCP、技能）只开放「智能体能力」——让 AI 能做什么，
**没有任何接口可以改它自己的界面文案**。能在 UI 层插手的只有 WebView 的 DOM，所以只能是注入。

## 安装

前置：Windows + [GitHub Copilot 桌面版](https://github.com/features/ai/github-app) + [Node.js 18+](https://nodejs.org)

```powershell
# 在项目目录下
powershell -ExecutionPolicy Bypass -File install.ps1
```

安装做的事：

1. 备份并改写桌面 / 开始菜单的 `GitHub Copilot.lnk`，指向 `src\launch.ps1`（隐藏窗口运行，图标不变）
2. 启动时给应用带上 `WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--remote-debugging-port=9222 --lang=zh-CN`
3. 等调试端口就绪后，以隐藏进程拉起注入器（不产生任何窗口）

卸载：

```powershell
powershell -ExecutionPolicy Bypass -File uninstall.ps1
```

## 原理

```
快捷方式 → launch.ps1（隐藏）
              ├─ 以 --remote-debugging-port=9222 启动 github.exe
              └─ node src/inject.js（隐藏进程）
                     └─ CDP 连接 http://tauri.localhost/
                          ├─ Page.addScriptToEvaluateOnNewDocument  文档创建前注入
                          └─ MutationObserver + requestAnimationFrame 按帧翻译新增节点
```

关键点：

- **文档创建前注入**，首帧就是中文，不会先闪英文
- 只翻译文本节点和 `placeholder / aria-label / title / alt`，跳过 `pre / code / textarea / contenteditable`
- 单实例锁，重复点击不会叠进程；应用退出后注入器自动结束
- `noTranslate` 白名单：配色方案名、模型名等专有名词永不翻译，避免中英混排

## 词库

`src/dictionary.json`

| 字段 | 用途 |
| --- | --- |
| `texts` | 界面原样英文 → 中文（精确匹配） |
| `attrs` | 属性文案 → 中文 |
| `textPatterns` / `attrPatterns` | 动态文案，`[正则, 替换, 标志]`，支持 `$1` |
| `wholeElements` | 由多个文本节点拼成的整块文案 |
| `noTranslate` | 白名单，命中则永不翻译 |

改完重启一次中文版生效。欢迎 PR 补词——只补界面文案，不要翻译配色名/模型名/仓库名。

## 已知限制

1. 非官方方案；Copilot 升级后文案可能变动，需要补词。
2. 调试端口（9222）只监听 127.0.0.1，但本机其他程序理论上可连；介意可只用完即关。
3. AI 回复、代码、仓库名、用户名不翻译（故意的）。
4. 若从任务栏旧的固定项启动，可能绕过启动器；把固定项重新从桌面图标拖上去即可。
5. Windows 系统托盘的原生右键菜单不属于 DOM，本项目不翻译。

## Attribution & license

<sub>MIT License — see `LICENSE`. The translation dictionary is derived from
`zhao818/copilot-desktop-zh` (MIT); the upstream copyright and permission notice is reproduced in
full in `NOTICE`, together with the list of changes made here. This is an unofficial community patch,
not affiliated with, endorsed by, or supported by GitHub. It does not modify, re-sign, or redistribute the
official application binary; interface text is replaced at runtime inside the app's own WebView.</sub>
