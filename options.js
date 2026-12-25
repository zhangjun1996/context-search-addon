/**
 * 多引擎划词搜索 —— 设置页脚本
 *
 * 职责：
 * 1. 打开时读取 storage.local 的 "engines"，与默认值合并后渲染成表格；
 * 2. 「保存」：校验后写回 storage.local（后台收到 storage.onChanged 会自动重建右键菜单）；
 * 3. 「恢复默认」：把默认配置写回并刷新表单。
 */

// Firefox 里全局对象是 browser，Chrome 里是 chrome
const api = (typeof browser !== "undefined") ? browser : chrome;

// 默认引擎表（与 background.js 中的 DEFAULT_ENGINES 保持一致）
const DEFAULT_ENGINES = [
  { key: "google",      label: "Google 搜索", url: "https://www.google.com/search?q=%s",                 accessKey: "g", enabled: true },
  { key: "scholar",     label: "Google 学术", url: "https://scholar.google.com/scholar?q=%s",            accessKey: "s", enabled: true },
  { key: "xiaohongshu", label: "小红书",      url: "https://www.xiaohongshu.com/search_result?keyword=%s", accessKey: "x", enabled: true },
  { key: "github",      label: "GitHub",      url: "https://github.com/search?q=%s",                     accessKey: "h", enabled: true },
  { key: "bilibili",    label: "B站",         url: "https://search.bilibili.com/all?keyword=%s",         accessKey: "b", enabled: true },
];

/** 读取设置并与默认值合并（缺字段补默认），返回引擎数组 */
async function loadEngines() {
  let stored = null;
  try {
    const data = await api.storage.local.get("engines");
    stored = data && data.engines;
  } catch (e) {
    console.warn("读取设置失败，使用默认配置：", e);
  }
  const storedList = Array.isArray(stored) ? stored : [];
  return DEFAULT_ENGINES.map((def) => {
    const found = storedList.find((item) => item && item.key === def.key) || {};
    return {
      key: def.key,
      label: typeof found.label === "string" && found.label.trim() ? found.label : def.label,
      url: typeof found.url === "string" && found.url.includes("%s") ? found.url : def.url,
      accessKey: /^[a-zA-Z0-9]$/.test(found.accessKey || "") ? found.accessKey : def.accessKey,
      enabled: typeof found.enabled === "boolean" ? found.enabled : def.enabled,
    };
  });
}

/** 在表格中生成一行引擎设置 */
function renderRow(engine) {
  const tbody = document.getElementById("engine-rows");
  const tr = document.createElement("tr");
  tr.dataset.key = engine.key;

  // 启用复选框
  const tdEnabled = document.createElement("td");
  const enabledInput = document.createElement("input");
  enabledInput.type = "checkbox";
  enabledInput.className = "enabled";
  enabledInput.checked = engine.enabled;
  tdEnabled.appendChild(enabledInput);

  // 名称
  const tdLabel = document.createElement("td");
  const labelInput = document.createElement("input");
  labelInput.type = "text";
  labelInput.className = "label";
  labelInput.value = engine.label;
  labelInput.maxLength = 40;
  tdLabel.appendChild(labelInput);

  // 菜单快捷键（访问键）
  const tdKey = document.createElement("td");
  const keyInput = document.createElement("input");
  keyInput.type = "text";
  keyInput.className = "short accessKey";
  keyInput.value = engine.accessKey;
  keyInput.maxLength = 1;
  keyInput.placeholder = "1 个";
  keyInput.title = "单个字母或数字；右键菜单展开后按这个键直接搜索";
  tdKey.appendChild(keyInput);

  // 搜索链接
  const tdUrl = document.createElement("td");
  const urlInput = document.createElement("input");
  urlInput.type = "text";
  urlInput.className = "url";
  urlInput.value = engine.url;
  urlInput.placeholder = "https://example.com/search?q=%s";
  tdUrl.appendChild(urlInput);

  tr.append(tdEnabled, tdLabel, tdKey, tdUrl);
  tbody.appendChild(tr);
}

/** 用给定引擎数组重建整个表格 */
function renderTable(engines) {
  document.getElementById("engine-rows").innerHTML = "";
  for (const engine of engines) renderRow(engine);
}

/** 从表单收集当前编辑值 */
function collectFromForm() {
  const rows = document.querySelectorAll("#engine-rows tr");
  const list = [];
  rows.forEach((tr) => {
    list.push({
      key: tr.dataset.key,
      enabled: tr.querySelector(".enabled").checked,
      label: tr.querySelector(".label").value.trim(),
      accessKey: tr.querySelector(".accessKey").value.trim(),
      url: tr.querySelector(".url").value.trim(),
    });
  });
  return list;
}

/**
 * 校验：
 * - 名称不能为空；
 * - 快捷键必须是单个字母或数字；
 * - 所有【启用】引擎的快捷键互不重复；
 * - 搜索链接必须包含 %s。
 * 返回错误信息数组，空数组表示合法。
 */
function validate(list) {
  const errors = [];
  const usedKeys = new Map(); // 小写访问键 -> 引擎名，用于查重（g 和 G 视为同一个键）
  for (const engine of list) {
    const def = DEFAULT_ENGINES.find((d) => d.key === engine.key);
    const name = engine.label || def.label;

    if (!engine.label) errors.push(`「${name}」的名称不能为空。`);
    if (!/^[a-zA-Z0-9]$/.test(engine.accessKey)) {
      errors.push(`「${name}」的快捷键必须是 1 个字母或数字（当前是「${engine.accessKey || "空"}」）。`);
    } else if (engine.enabled) {
      const normalized = engine.accessKey.toLowerCase();
      if (usedKeys.has(normalized)) {
        errors.push(`「${name}」和「${usedKeys.get(normalized)}」的快捷键都是 ${engine.accessKey}，会冲突，请改一个。`);
      } else {
        usedKeys.set(normalized, name);
      }
    }
    if (!engine.url.includes("%s")) {
      errors.push(`「${name}」的搜索链接必须包含 %s（选中文字会替换到这里）。`);
    }
  }
  return errors;
}

/** 显示状态条；kind 为 "ok" 或 "err" */
function setStatus(text, kind) {
  const el = document.getElementById("status");
  el.textContent = text;
  el.className = kind === "ok" ? "ok" : "err";
}

/** 保存按钮：校验 → 写 storage → 提示 */
async function onSave() {
  const list = collectFromForm();
  const errors = validate(list);
  if (errors.length > 0) {
    setStatus("保存失败：\n· " + errors.join("\n· "), "err");
    return;
  }
  try {
    await api.storage.local.set({ engines: list });
    setStatus("已保存，右键菜单已更新。", "ok");
  } catch (e) {
    setStatus("保存失败：写入存储时出错（" + e.message + "）", "err");
  }
}

/** 恢复默认按钮：把默认配置写回并刷新表单 */
async function onReset() {
  try {
    await api.storage.local.set({ engines: DEFAULT_ENGINES.map((e) => ({ ...e })) });
    renderTable(DEFAULT_ENGINES.map((e) => ({ ...e })));
    setStatus("已恢复默认设置，右键菜单已更新。", "ok");
  } catch (e) {
    setStatus("恢复默认失败：写入存储时出错（" + e.message + "）", "err");
  }
}

// 页面初始化
(async function init() {
  renderTable(await loadEngines());
  document.getElementById("save").addEventListener("click", onSave);
  document.getElementById("reset").addEventListener("click", onReset);
})();
