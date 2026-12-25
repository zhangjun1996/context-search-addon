/**
 * 多引擎划词搜索 —— 事件式后台（Manifest V3 service worker）
 *
 * 职责：
 * 1. 从 storage.local 读取引擎设置（key: "engines"），与默认值合并；
 * 2. 把每个「启用」的引擎注册成右键菜单项（先 removeAll 再重建，保证幂等）；
 * 3. 点击菜单项时，把选中文字编码后填进搜索链接，在新标签页打开；
 * 4. 点击工具栏图标时打开设置页。
 */

// Firefox 里全局对象是 browser，Chrome 里是 chrome；两边兼容的写法
const api = (typeof browser !== "undefined") ? browser : chrome;

// ============ 默认引擎表 ============
// key: 内部标识；label: 菜单里显示的名字；url: 搜索链接模板（%s 会被选中文字替换）；
// accessKey: 右键菜单展开后按这个字母/数字就直接触发该引擎（标题里的 &x 机制）
const DEFAULT_ENGINES = [
  {
    key: "google",
    label: "Google 搜索",
    url: "https://www.google.com/search?q=%s",
    accessKey: "g",
    enabled: true,
  },
  {
    key: "scholar",
    label: "Google 学术",
    url: "https://scholar.google.com/scholar?q=%s",
    accessKey: "s",
    enabled: true,
  },
  {
    key: "xiaohongshu",
    label: "小红书",
    url: "https://www.xiaohongshu.com/search_result?keyword=%s",
    accessKey: "x",
    enabled: true,
  },
  {
    key: "github",
    label: "GitHub",
    url: "https://github.com/search?q=%s",
    accessKey: "h",
    enabled: true,
  },
  {
    key: "bilibili",
    label: "B站",
    url: "https://search.bilibili.com/all?keyword=%s",
    accessKey: "b",
    enabled: true,
  },
];

/**
 * 读取 storage.local 里的 "engines" 并与默认值合并。
 * 合并策略：以默认引擎表为骨架，按 key 找到用户存的覆盖项，
 * 缺哪个字段就补哪个字段的默认值，多余/未知的 key 忽略。
 */
async function loadSettings() {
  let stored = null;
  try {
    const data = await api.storage.local.get("engines");
    stored = data && data.engines;
  } catch (e) {
    console.warn("读取设置失败，使用默认配置：", e);
  }
  // stored 预期是 [{key, label, url, accessKey, enabled}, ...]，容错成数组
  const storedList = Array.isArray(stored) ? stored : [];
  return DEFAULT_ENGINES.map((def) => {
    const found = storedList.find((item) => item && item.key === def.key) || {};
    return {
      key: def.key,
      label: typeof found.label === "string" && found.label.trim() ? found.label : def.label,
      url: typeof found.url === "string" && found.url.includes("%s") ? found.url : def.url,
      accessKey: isValidAccessKey(found.accessKey) ? found.accessKey : def.accessKey,
      enabled: typeof found.enabled === "boolean" ? found.enabled : def.enabled,
    };
  });
}

/** 访问键必须是单个英文字母或数字（与设置页的校验一致） */
function isValidAccessKey(value) {
  return typeof value === "string" && /^[a-zA-Z0-9]$/.test(value);
}

/**
 * 按当前设置重建右键菜单：
 * 先 removeAll 清空，再为每个启用的引擎 create 一条。
 * 标题模板 `${label}「%s」(&${accessKey})`：
 * - %s 会被 Firefox 替换成选中文字；
 * - (&x) 里的 & 把后面那个字符变成访问键（菜单展开后按 x 直接触发），& 本身不显示；
 * - 中文界面会把访问键显示成 (x)；标题以 (&x) 结尾时显示为字面的 (x)，不会歧义。
 */
async function applySettings() {
  const engines = await loadSettings();
  await api.menus.removeAll();
  for (const engine of engines) {
    if (!engine.enabled) continue;
    await api.menus.create({
      id: "menu-" + engine.key,
      title: `${engine.label}「%s」(&${engine.accessKey})`,
      contexts: ["selection"],
      // documentUrlPatterns 不设置 = 所有网页都出现
    });
  }
}

/**
 * 菜单点击：menuItemId 形如 "menu-<key>"，据此找回引擎，
 * 把选中文字（trim 后非空）编码替换进 url 的 %s，新标签页打开。
 */
async function handleMenuClick(info, tab) {
  const menuItemId = String(info.menuItemId || "");
  if (!menuItemId.startsWith("menu-")) return;
  const key = menuItemId.slice("menu-".length);
  const engines = await loadSettings();
  const engine = engines.find((item) => item.key === key);
  if (!engine) return;

  const query = (info.selectionText || "").trim();
  if (!query) return; // 选中内容为空（理论上 selection 上下文不会出现，保险起见）

  // 用 split/join 替换，避免 String.replace 对 $ 特殊序列的坑，且替换所有 %s
  const url = engine.url.split("%s").join(encodeURIComponent(query));
  await api.tabs.create({ url });
}

// ============ 顶层事件注册（service worker 可能被随时回收，注册必须在顶层） ============

// 安装 / 更新 / 卸载重装后：重建菜单
api.runtime.onInstalled.addListener(() => {
  applySettings();
});

// 浏览器启动后保险性重建（菜单持久存在，但设置可能在离线时被改过）
api.runtime.startup.addListener(() => {
  applySettings();
});

// 设置页保存后 storage 变化 → 立即重建菜单（无需重启或重新加载扩展）
api.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === "local" && changes.engines) {
    applySettings();
  }
});

// 菜单点击 → 新标签搜索
api.menus.onClicked.addListener(handleMenuClick);

// 点击工具栏图标 → 打开设置页
api.action.onClicked.addListener(() => {
  api.runtime.openOptionsPage();
});
