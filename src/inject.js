// GitHub Copilot 桌面端中文注入器 v8
// 相比 v7：文档创建前注入（首帧即中文，不闪）+ 变更按帧处理（不再等 200ms/1.2s）
const fs = require('fs');
const path = require('path');
const http = require('http');

const PORT = 9222;
const DICT_PATH = path.join(__dirname, 'dictionary.json');
const LOG_PATH = path.join(__dirname, '..', 'inject.log');
function log(msg) {
  try { fs.appendFileSync(LOG_PATH, new Date().toISOString() + '  ' + msg + '\r\n'); } catch (e) {}
}


// 单实例：避免重复双击启动器时堆出多个注入器
const LOCK = path.join(require('os').tmpdir(), 'copilot-zh-injector.lock');
try {
  const old = parseInt(fs.readFileSync(LOCK, 'utf8'), 10);
  if (old && old !== process.pid) {
    try { process.kill(old, 0); log('[copilot-zh] 已有注入器在运行，本实例退出。'); process.exit(0); } catch (e) { /* 已退出 */ }
  }
} catch (e) { /* 无锁 */ }
fs.writeFileSync(LOCK, String(process.pid));
process.on('exit', () => { try { if (fs.readFileSync(LOCK, 'utf8').trim() === String(process.pid)) fs.unlinkSync(LOCK); } catch (e) {} });

function buildSource() {
  const DICT = JSON.parse(fs.readFileSync(DICT_PATH, 'utf8'));
  return `(() => {
  try {
  if (window.__czh && window.__czh.v === 8) { return 'already'; }
  window.__czh = { v: 8, written: 0, stage: 'starting' };
  const D = ${JSON.stringify(DICT)};
  const T = D.texts || {}, A = D.attrs || {}, WE = D.wholeElements || {};
  const NT = new Set(D.noTranslate || []);
  const TR = (D.textPatterns || []).map(function (x) { return [new RegExp(x[0], x[2] || ''), x[1]]; });
  const AR = (D.attrPatterns || []).map(function (x) { return [new RegExp(x[0], x[2] || ''), x[1]]; });
  const CJK = /[\\u4e00-\\u9fff]/;
  const SKIP = 'pre,code,script,style,textarea,[contenteditable="true"]';
  const SKIP_WALK = 'script,style';
  const ATTRS = ['placeholder', 'aria-label', 'title', 'alt'];
  let hits = 0;

  function fixNode(n) {
    const p = n.parentElement;
    if (!p || p.closest(SKIP)) return 0;
    const raw = n.nodeValue || '';
    const t = raw.trim();
    if (!t || t.length < 2 || t.length > 400) return 0;
    if (CJK.test(t)) return 0;
    if (NT.has(t)) return 0;
    if (T[t] !== undefined) { if (raw !== T[t]) { n.nodeValue = T[t]; return 1; } return 0; }
    for (let i = 0; i < TR.length; i++) {
      if (TR[i][0].test(t)) {
        const v = t.replace(TR[i][0], TR[i][1]);
        if (raw !== v) { n.nodeValue = v; return 1; }
        return 0;
      }
    }
    return 0;
  }

  function fixAttrs(el) {
    if (!el.getAttribute) return 0;
    let c = 0;
    for (let k = 0; k < ATTRS.length; k++) {
      const a = ATTRS[k];
      const v = el.getAttribute(a);
      if (!v || v.length < 2 || v.length > 400 || CJK.test(v) || !/[A-Za-z]/.test(v)) continue;
      if (NT.has(v)) continue;
      const hit = A[v] !== undefined ? A[v] : T[v];
      if (hit !== undefined) {
        if (v !== hit) { el.setAttribute(a, hit); c++; }
        continue;
      }
      for (let i = 0; i < AR.length; i++) {
        if (AR[i][0].test(v)) {
          const nv = v.replace(AR[i][0], AR[i][1]);
          if (nv !== v) { el.setAttribute(a, nv); c++; }
          break;
        }
      }
    }
    return c;
  }

  function fixWhole(el) {
    if (el.children.length > 0) return 0;
    const kids = el.childNodes;
    let tn = 0;
    for (let i = 0; i < kids.length; i++) if (kids[i].nodeType === 3 && kids[i].textContent.trim()) tn++;
    if (tn < 2) return 0;
    const full = el.textContent.trim();
    if (WE[full] !== undefined && el.textContent !== WE[full]) { el.textContent = WE[full]; return 1; }
    return 0;
  }

  function walk(root) {
    let c = 0;
    if (!root) return 0;
    if (root.nodeType === 3) return fixNode(root);
    if (root.nodeType !== 1) return 0;
    c += fixAttrs(root);
    const w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) {
        if (n.nodeType === 1 && n.matches && n.matches(SKIP_WALK)) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    let n;
    while ((n = w.nextNode())) {
      if (n.nodeType === 3) c += fixNode(n);
      else { c += fixAttrs(n); c += fixWhole(n); }
    }
    hits += c;
    return c;
  }

  let queue = [];
  let timer = null;
  function flush() {
    timer = null;
    const items = queue;
    queue = [];
    for (let i = 0; i < items.length; i++) {
      try { if (items[i] && items[i].isConnected !== false) walk(items[i]); } catch (e) {}
    }
  }
  function schedule(nodes) {
    for (let i = 0; i < nodes.length; i++) if (nodes[i]) queue.push(nodes[i]);
    if (queue.length > 3000) queue = queue.slice(-3000);
    if (!timer) timer = requestAnimationFrame(flush);
  }

  const obs = new MutationObserver(function (recs) {
    const add = [];
    for (let i = 0; i < recs.length; i++) {
      const r = recs[i];
      if (r.type === 'attributes') { add.push(r.target); continue; }
      if (r.type === 'characterData') { add.push(r.target); continue; }
      const nodes = r.addedNodes;
      for (let j = 0; j < nodes.length; j++) {
        const nd = nodes[j];
        if (nd.nodeType === 1 || nd.nodeType === 3) add.push(nd);
      }
    }
    if (add.length) schedule(add);
  });
  function full() { try { walk(document.body || document.documentElement); } catch (e) {} }

  // document-start 阶段 documentElement 可能还不存在，轮询等待后再挂监听
  function boot() {
    const root = document.documentElement;
    if (!root) { setTimeout(boot, 10); return; }
    obs.observe(root, {
      childList: true, subtree: true, characterData: true,
      attributes: true, attributeFilter: ATTRS
    });
    full();
    document.addEventListener('DOMContentLoaded', full, { once: true });
    setInterval(full, 3000);
    window.__czh.stage = 'ready';
    window.__czh.dictSize = Object.keys(T).length;
    window.__czh.written = hits;
  }
  boot();
  return 'installed:' + hits;
  } catch (e) {
    window.__czh = { v: 8, error: String(e && e.message || e) };
    return 'error:' + (e && e.message);
  }
})();`;
}

function getTargets() {
  return new Promise((resolve) => {
    const req = http.get({ host: '127.0.0.1', port: PORT, path: '/json/list', timeout: 2500 }, (res) => {
      let d = '';
      res.on('data', (c) => (d += c));
      res.on('end', () => {
        try { resolve(JSON.parse(d)); } catch (e) { resolve([]); }
      });
    });
    req.on('error', () => resolve([]));
    req.on('timeout', () => { req.destroy(); resolve([]); });
  });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function attach() {
  let misses = 0;
  for (;;) {
    const list = await getTargets();
    const page = Array.isArray(list)
      ? list.find((t) => t.type === 'page' && (t.url || '').indexOf('tauri.localhost') >= 0)
      : null;
    if (!page || !page.webSocketDebuggerUrl) {
      misses++;
      // 应用已关闭：等待约 90 秒仍无窗口就自动退出，避免后台常驻
      if (misses > 75) { log('[copilot-zh] Copilot 已关闭，注入器退出。'); process.exit(0); }
      await sleep(1200);
      continue;
    }
    misses = 0;

    const ws = new WebSocket(page.webSocketDebuggerUrl);
    const pending = new Map();
    let id = 0;
    const call = (method, params) => new Promise((resolve) => {
      const myId = ++id;
      pending.set(myId, resolve);
      try { ws.send(JSON.stringify({ id: myId, method, params })); } catch (e) { resolve(null); }
    });

    const opened = await new Promise((resolve) => {
      ws.addEventListener('open', () => resolve(true));
      ws.addEventListener('error', () => resolve(false));
      setTimeout(() => resolve(false), 5000);
    });
    if (!opened) { try { ws.close(); } catch (e) {} await sleep(1500); continue; }

    ws.addEventListener('message', (ev) => {
      let m;
      try { m = JSON.parse(ev.data); } catch (e) { return; }
      if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
    });

    // 关键：让翻译脚本在每次文档创建时就执行，首帧即中文
    await call('Page.enable', {});
    await call('Page.addScriptToEvaluateOnNewDocument', { source: buildSource() });
    const now = await call('Runtime.evaluate', { expression: buildSource(), returnByValue: true });
    const v = now && now.result && now.result.result ? now.result.result.value : '?';
    log('[copilot-zh] 已注入当前页面：' + v);

    let closed = false;
    ws.addEventListener('close', () => { closed = true; });
    while (!closed) { await sleep(4000); }
    log('[copilot-zh] 页面连接断开，重新等待……');
    await sleep(1000);
  }
}

log('[copilot-zh] 中文注入器 v8 已启动（文档级注入）');
attach().catch((e) => { log(e); process.exit(1); });
