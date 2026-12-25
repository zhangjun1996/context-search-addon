# 多引擎划词搜索

一个 Firefox 浏览器扩展（也兼容 Chrome）：在网页上选中一段文字，点右键，菜单里会出现几个搜索引擎条目，点一下就在**新标签页**里搜这个词。每个引擎都能单独开关，还能各自设一个"菜单快捷键"——菜单展开后直接按那个字母，等于点对应条目。

## 功能简介

- 选中网页文字 → 右键 → 看到条目（例如 `Google 搜索「人工智能」(g)`）→ 左键点击即在新标签页搜索。
- 或者菜单展开后用键盘：中文 Firefox 会在条目后面显示 `(g)` 这样的快捷键字母，菜单打开状态下按 `g` 就直接触发 Google 搜索，不用鼠标点。
- 五个引擎默认全部开启：

  | 引擎 | 菜单里显示 | 默认快捷键 |
  | ---- | ---------- | ---------- |
  | Google 搜索 | Google 搜索 | g |
  | Google 学术 | Google 学术 | s |
  | 小红书 | 小红书 | x |
  | GitHub | GitHub | h |
  | B站 | B站 | b |

## 基本用法

1. 在任何网页上用鼠标选中一段文字（词语、句子都行）。
2. 在选中的文字上点右键。
3. 菜单里会出现上面这些条目，点谁就用谁搜索；或者直接按条目括号里的字母。
4. 搜索页会在新的标签页里打开，当前页面不变。

没选中文字时，右键菜单里不会出现这些条目（只在"划词"状态下显示）。

## 修改设置（开关引擎、改快捷键、改搜索链接）

打开设置页有两种方式：

- 点浏览器工具栏上的扩展图标（放大镜图标），直接打开设置页；
- 或在地址栏输入 `about:addons` 回车 → 扩展 → 找到"多引擎划词搜索" → 点"选项"。

在设置页里，每个引擎一行：

- **启用**：勾上=菜单里显示这个条目，取消勾=隐藏；
- **名称**：菜单里显示的名字，可以改成自己喜欢的；
- **菜单快捷键**：填 1 个字母或数字（a–z 或 0–9）。所有启用的引擎快捷键不能重复；
- **搜索链接**：搜索页地址，里面的 `%s` 是占位符，会被选中文字替换。改链接时务必保留 `%s`。

改完点"保存"，提示"已保存，右键菜单已更新"即生效，不用重启浏览器。点"恢复默认"可回到出厂配置。

## 安装方法

### 方法 A：临时安装（任何正式版 Firefox，重启浏览器后失效）

适合先试一下好不好用：

1. 打开 Firefox，在地址栏输入 `about:debugging#/runtime/this-firefox` 回车。
2. 找到"临时附加组件"区域，点"载入附加组件…"（有些旧版本里叫"上传附加组件"）。
3. 在文件选择框里选中本目录里的 `manifest.json`，扩展立刻装上，工具栏出现放大镜图标。
4. 注意：**关掉浏览器就没了**，下次启动要重新载入。

### 方法 B：永久安装（推荐，适用所有正式版 Firefox）

Firefox 正式版只认"经过签名的"扩展，免费签名由 Mozilla 的加载项网站（AMO）提供：

1. 先打包（见下面"打包方法"），得到 `dist/context-search-addon-1.0.0.xpi`。
2. 用浏览器打开 <https://addons.mozilla.org/zh-CN/developers/> ，注册/登录一个 Firefox 账号。
3. 点"上传扩展文件"，选择刚才的 xpi；发布渠道选 **"自用/非列表（unlisted）"**（不需要公开审核上架，签名是自动的、免费）。
4. AMO 自动签名后会给你下载"已签名"的 xpi。
5. 回到 Firefox，打开 `about:addons` → 右上角齿轮（工具）菜单 → "从文件安装附加组件…" → 选下载回来的签名 xpi。装好后永久有效，升级浏览器也不丢。

### 方法 C：免签名永久安装（仅 Developer Edition / Nightly / ESR）

只有这些特殊版本允许关掉签名检查，**正式版 Firefox 不能这样装**：

1. 地址栏输入 `about:config` 回车，接受风险提示。
2. 搜索 `xpinstall.signatures.required`，双击把它改成 `false`。
3. 像方法 B 第 5 步那样，在 `about:addons` 齿轮菜单"从文件安装附加组件…"选择未签名的 xpi 安装。

## 打包方法

> 懒人通道：本仓库的 [Releases 页面](https://github.com/zhangjun1996/context-search-addon/releases/latest) 已经放好了打包好的 `context-search-addon-1.0.1.xpi`，直接下载即可（注意它未签名，正式版 Firefox 仍需走方法 B 签名后再装）。

在本扩展的根目录（有 `manifest.json` 的这层）执行：

```bash
mkdir -p dist
zip -r dist/context-search-addon-1.0.1.xpi manifest.json background.js options.html options.js icons
```

产物是 `dist/context-search-addon-1.0.1.xpi`（xpi 其实就是 zip，只是换了后缀）。

## 常见问题

- **重启浏览器后扩展没了？** 那是用了方法 A 临时安装，属正常现象；想永久保留走方法 B（免费签名，一次搞定）。
- **正式版 Firefox 提示"扩展文件已损坏"或装不上 xpi？** 因为没有签名，正式版只认签名包，请用方法 B 到 AMO 免费签名后再装。
- **右键菜单里没有条目？** 确认你在网页上先选中了文字（没选中就不显示）；再到设置页确认对应引擎已勾选启用。
- **按快捷键没反应？** 设置页里的"菜单快捷键"要和菜单条目后面显示的 `(x)` 字母一致；启用的引擎之间快捷键不能重复，重复时保存会被拦下。

## 给开发者的话

- 结构：`manifest.json`（MV3 清单）、`background.js`（后台脚本，建菜单＋处理点击）、`options.html`/`options.js`（设置页）、`icons/`（图标）。
- 后台声明同时写了 `scripts` 和 `service_worker` 两个键：Firefox 用 `scripts`（不写会被校验器拦下："Unsupported /background/service_worker ... without /background/scripts"），Chrome 用 `service_worker`，两边各取所需。
- 清单里的 `data_collection_permissions: {"required": ["none"]}` 是对 Mozilla 数据收集新规的声明：本扩展不收集、不存储任何个人数据（只有你选中的文字按你的点击发往你选的搜索引擎）。
- 快捷键的原理：`menus.create` 的标题里写 `(&x)`，Firefox 会把 `x` 变成该菜单项的访问键（`&` 本身不显示），中文界面里显示成 `(x)`。
- 设置存 `storage.local` 的 `engines` 键；后台监听 `storage.onChanged`，保存后自动 `menus.removeAll()` 再重建，即时生效。
