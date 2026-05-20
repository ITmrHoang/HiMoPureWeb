// ============================================
// Content Script — MAIN World
// 2 whitelist riêng: sourceWhitelist + targetWhitelist
// ============================================
(function () {
  'use strict';
  if (window.__BLOCK_POPUP_MAIN_INJECTED__) return;
  window.__BLOCK_POPUP_MAIN_INJECTED__ = true;

  const _config = {
    enabled: true,
    sourceWhitelist: ['google.com', 'google.com.vn', 'bing.com', 'facebook.com', 'youtube.com', 'duckduckgo.com', 'yahoo.com'],
    targetWhitelist: [],
    blockPopups: true, blockRedirects: true, blockJS: true,
    currentDomain: location.hostname
  };

  function getRootDomain(h) { if (!h) return ''; if (/^\d+\.\d+\.\d+\.\d+$/.test(h)) return h; const p = h.split('.'); if (p.length <= 2) return h; const s = ['co', 'com', 'net', 'org', 'gov', 'edu', 'ac']; if (p.length >= 3 && s.includes(p[p.length - 2])) return p.slice(-3).join('.'); return p.slice(-2).join('.'); }
  function isSameSite(a, b) { return a && b && getRootDomain(a) === getRootDomain(b); }
  function matchList(hostname, list) {
    if (!hostname || !list) return false;
    const root = getRootDomain(hostname);
    return list.some(d => { const w = getRootDomain(d); return hostname === d || root === w; });
  }

  // ★ Kiểm tra ngay từ đầu: nếu trang hiện tại là trang nguồn tin cậy
  //   → KHÔNG override bất cứ hàm nào, không gắn event listener nào
  //   → Extension hoàn toàn vô hình, 0% overhead, trang chạy y như gốc
  const _isSourceTrusted = matchList(_config.currentDomain, _config.sourceWhitelist);

  if (_isSourceTrusted) {
    // Chỉ lắng nghe config update (nhẹ, không ảnh hưởng hiệu năng)
    window.addEventListener('message', function (e) {
      if (e.source !== window || e.data?.type !== '__BLOCK_POPUP_CONFIG__') return;
      Object.assign(_config, e.data.config);
    });
    console.log('%c[BlockPopup] 🛡️ MAIN world — Trusted source, skipping overrides', 'color:#2ecc71;font-weight:bold;font-size:12px;');
    return; // ← THOÁT NGAY, không chạy bất cứ thứ gì bên dưới
  }

  function isAllowedUrl(url) {
    if (!_config.enabled || !url) return true;
    // Trang nguồn tin cậy → mọi link OK
    if (matchList(_config.currentDomain, _config.sourceWhitelist)) return true;
    try {
      if (url.startsWith('#') || url.startsWith('javascript:') || url === 'about:blank') return true;
      let parsed; try { parsed = new URL(url, location.href); } catch { return true; }
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return true;
      if (isSameSite(_config.currentDomain, parsed.hostname)) return true;
      // Trang đích tin cậy → cho phép
      if (matchList(parsed.hostname, _config.targetWhitelist)) return true;
      return false;
    } catch { return true; }
  }

  function notifyBlocked(url, method) {
    window.postMessage({ type: '__BLOCK_POPUP_BLOCKED__', url, method }, '*');
    console.warn(`%c[BlockPopup] ⛔ ${method}%c → ${url}`, 'color:#e74c3c;font-weight:bold;', 'color:#e67e22;');
  }

  // === Các override chỉ chạy trên trang KHÔNG TIN CẬY ===

  // 1. window.open
  const _open = window.open;
  window.open = function (...args) {
    if (!_config.enabled) return _open.apply(this, args);
    const url = args[0];
    if (_config.blockPopups && !isAllowedUrl(url)) { notifyBlocked(url || '', 'window.open()'); return null; }
    return _open.apply(this, args);
  };

  // 2. eval (blockJS)
  const _eval = window.eval;
  window.eval = function (code) {
    if (!_config.enabled) return _eval.call(this, code);
    if (_config.blockJS && typeof code === 'string') {
      const p = [/window\.open\s*\(/i, /location\s*[.=]/i, /location\.(?:href|assign|replace)\s*[=(]/i, /document\.location/i];
      for (const r of p) { if (r.test(code)) console.warn('[BlockPopup] ⚠️ Suspicious eval:', code.substring(0, 200)); }
    }
    return _eval.call(this, code);
  };

  // 3. document.write (blockJS)
  const _write = document.write, _writeln = document.writeln;
  function filterMeta(html) {
    if (!_config.enabled || !_config.blockJS || typeof html !== 'string') return html;
    const pat = /<meta\s+http-equiv\s*=\s*["']?refresh["']?\s+content\s*=\s*["']([^"']*)["']/gi;
    let m; while ((m = pat.exec(html)) !== null) {
      const u = m[1].match(/url\s*=\s*(.+)/i);
      if (u) { const t = u[1].trim().replace(/["';]/g, ''); if (!isAllowedUrl(t)) { notifyBlocked(t, 'document.write(meta refresh)'); html = html.replace(m[0], ''); } }
    } return html;
  }
  document.write = function (...args) {
    if (!_config.enabled) return _write.apply(this, args);
    return _write.apply(this, args.map(filterMeta));
  };
  document.writeln = function (...args) {
    if (!_config.enabled) return _writeln.apply(this, args);
    return _writeln.apply(this, args.map(filterMeta));
  };

  // 4. createElement('a').click() (blockJS)
  const _create = document.createElement;
  document.createElement = function (...args) {
    if (!_config.enabled) return _create.apply(this, args);
    const el = _create.apply(this, args);
    const tag = args[0];
    if (_config.blockJS && typeof tag === 'string' && tag.toLowerCase() === 'a') {
      const _click = el.click;
      el.click = function () {
        if (!_config.enabled) return _click.call(this);
        const href = this.href || this.getAttribute('href');
        if (href && !isAllowedUrl(href)) { notifyBlocked(href, 'createElement("a").click()'); return; }
        return _click.call(this);
      };
    }
    return el;
  };

  // 5. Click — check domain đích
  document.addEventListener('click', function (e) {
    if (!_config.enabled) return;
    const a = e.target.closest?.('a');
    if (!a || !a.href || isAllowedUrl(a.href)) return;
    const isNew = a.target === '_blank';
    if ((isNew && _config.blockPopups) || (!isNew && _config.blockRedirects)) {
      e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
      notifyBlocked(a.href, isNew ? '<a target="_blank"> click' : '<a> redirect click');
      return false;
    }
  }, true);

  // 6. Form submit
  document.addEventListener('submit', function (e) {
    if (!_config.enabled) return;
    const f = e.target; if (f.tagName !== 'FORM' || !f.action) return;
    if (isAllowedUrl(f.action)) return;
    const isNew = f.target === '_blank';
    if ((isNew && _config.blockPopups) || (!isNew && _config.blockRedirects)) {
      e.preventDefault(); e.stopPropagation();
      notifyBlocked(f.action, isNew ? '<form target="_blank">' : '<form> redirect');
      return false;
    }
  }, true);

  // 7. Mousedown/mouseup — CHỈ chặn trên click vào thẻ <a> có href ngoài
  ['mousedown', 'mouseup', 'pointerdown', 'pointerup'].forEach(ev => {
    document.addEventListener(ev, function (e) {
      if (!_config.enabled) return;
      const a = e.target.closest?.('a');
      if (!a || !a.href || isAllowedUrl(a.href)) return;
      const isNew = a.target === '_blank';
      if ((isNew && _config.blockPopups) || (!isNew && _config.blockRedirects)) {
        e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
        notifyBlocked(a.href, `${ev} on <a>`); return false;
      }
    }, true);
  });

  window.addEventListener('message', function (e) {
    if (e.source !== window || e.data?.type !== '__BLOCK_POPUP_CONFIG__') return;
    Object.assign(_config, e.data.config);
  });

  console.log('%c[BlockPopup] 🛡️ MAIN world active — Overrides enabled', 'color:#2ecc71;font-weight:bold;font-size:12px;');
})();
