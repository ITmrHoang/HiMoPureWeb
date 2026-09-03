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
    sourceWhitelist: [
      'google.com', 'google.com.vn', 'bing.com', 'facebook.com', 'youtube.com', 'duckduckgo.com', 'yahoo.com',
      // Dịch vụ xác thực, chống DDoS, Bot & Captcha
      'cloudflare.com', 'challenges.cloudflare.com', 'cfturnstile.com', 'cloudflareinsights.com', 'cf-chl-turnstile.net',
      'ddos-guard.net', 'ddos-guard.biz',
      'hcaptcha.com', 'recaptcha.net', 'datadome.co', 'kasada.io',
      'incapsula.com', 'imperva.com', 'sucuri.net',
      'arkoselabs.com', 'funcaptcha.com', 'geetest.com', 'geevisit.com',
      'awswaf.com', 'akamai.com', 'akamaized.net', 'qrator.net', 'stormwall.pro',
      'fastly.net', 'cleantalk.org', 'yunaq.com', 'anquan.org', 'blazingfast.io',
      // Dịch vụ SSO & Tài khoản phổ biến
      'microsoft.com', 'microsoftonline.com', 'live.com',
      'apple.com', 'github.com', 'x.com', 'twitter.com', 'auth0.com', 'okta.com', 'discord.com'
    ],
    targetWhitelist: [
      'googleapis.com', 'gstatic.com',
      // Dịch vụ xác thực, chống DDoS, Bot & Captcha
      'cloudflare.com', 'challenges.cloudflare.com', 'cfturnstile.com', 'cloudflareinsights.com', 'cf-chl-turnstile.net',
      'ddos-guard.net', 'ddos-guard.biz',
      'hcaptcha.com', 'recaptcha.net', 'datadome.co', 'kasada.io',
      'incapsula.com', 'imperva.com', 'sucuri.net',
      'arkoselabs.com', 'funcaptcha.com', 'geetest.com', 'geevisit.com',
      'awswaf.com', 'akamai.com', 'akamaized.net', 'qrator.net', 'stormwall.pro',
      'fastly.net', 'cleantalk.org', 'yunaq.com', 'anquan.org', 'blazingfast.io',
      // Thư viện JS & CDN
      'unpkg.com', 'jsdelivr.net', 'cdnjs.cloudflare.com',
      // Dịch vụ phổ biến
      'fbcdn.net', 'facebook.com', 'youtube.com', 'google.com', 'google.com.vn',
      'googleusercontent.com', 'microsoft.com', 'microsoftonline.com', 'live.com', 'office.com',
      'apple.com', 'github.com', 'x.com', 'twitter.com', 'auth0.com', 'okta.com', 'discord.com'
    ],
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

  // Nhận diện trang xác thực chống DDoS / Bot (Cloudflare Turnstile, DDoS-Guard...)
  function isChallengePage() {
    try {
      const pathAndSearch = (location.pathname + location.search).toLowerCase();
      if (
        pathAndSearch.includes('/cdn-cgi/challenge-platform/') ||
        pathAndSearch.includes('__cf_chl_') ||
        pathAndSearch.includes('cf_chl_') ||
        pathAndSearch.includes('ddg_challenge')
      ) {
        return true;
      }
      const title = (document.title || '').toLowerCase();
      if (
        title.includes('just a moment...') ||
        title.includes('checking your browser') ||
        title.includes('attention required! | cloudflare') ||
        title.includes('ddos-guard') ||
        title.includes('security check')
      ) {
        return true;
      }
      if (
        document.getElementById('challenge-form') ||
        document.getElementById('challenge-stage') ||
        document.getElementById('challenge-running') ||
        document.getElementById('challenge-spinner') ||
        document.getElementById('challenge-error-title') ||
        document.getElementById('cf-wrapper') ||
        document.getElementById('cf-content') ||
        document.getElementById('ddg-captcha') ||
        document.querySelector('.cf-turnstile, [data-turnstile], iframe[src*="challenges.cloudflare.com"]')
      ) {
        return true;
      }
    } catch (e) {}
    return false;
  }

  // ★ Kiểm tra ngay từ đầu: nếu trang hiện tại là trang nguồn tin cậy HOẶC trang xác thực
  //   → KHÔNG override bất cứ hàm nào, không gắn event listener nào
  //   → Extension hoàn toàn vô hình, 0% overhead, trang chạy y như gốc
  const _isSourceTrusted = matchList(_config.currentDomain, _config.sourceWhitelist);

  if (_isSourceTrusted || isChallengePage()) {
    // Chỉ lắng nghe config update (nhẹ, không ảnh hưởng hiệu năng)
    window.addEventListener('message', function (e) {
      if (e.source !== window || e.data?.type !== '__BLOCK_POPUP_CONFIG__') return;
      Object.assign(_config, e.data.config);
    });
    console.log('%c[BlockPopup] 🛡️ MAIN world — Trusted source or challenge page, skipping overrides', 'color:#2ecc71;font-weight:bold;font-size:12px;');
    return; // ← THOÁT NGAY, không chạy bất cứ thứ gì bên dưới
  }

  // --- Cơ chế ngụy trang hàm gốc (Stealth Native Mock) ---
  // Tránh việc Cloudflare Bot Management kiểm tra toString() phát hiện bot
  const _origToString = Function.prototype.toString;
  const _nativeMap = new WeakMap();

  function makeNative(targetFn, originalFn) {
    if (typeof originalFn === 'function') {
      try {
        const origStr = _origToString.call(originalFn);
        _nativeMap.set(targetFn, origStr);
      } catch (e) {}
    }
    try {
      Object.defineProperty(targetFn, 'name', { value: originalFn.name, configurable: true });
      Object.defineProperty(targetFn, 'length', { value: originalFn.length, configurable: true });
    } catch (e) {}
    return targetFn;
  }

  try {
    Function.prototype.toString = function () {
      if (_nativeMap.has(this)) {
        return _nativeMap.get(this);
      }
      return _origToString.call(this);
    };
    _nativeMap.set(Function.prototype.toString, _origToString.call(_origToString));
  } catch (e) {}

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
  window.open = makeNative(function (...args) {
    if (!_config.enabled || isChallengePage()) return _open.apply(this, args);
    const url = args[0];
    if (_config.blockPopups && !isAllowedUrl(url)) { notifyBlocked(url || '', 'window.open()'); return null; }
    return _open.apply(this, args);
  }, _open);

  // 2. createElement('a').click() (blockJS)
  const _create = document.createElement;
  document.createElement = makeNative(function (...args) {
    if (!_config.enabled || isChallengePage()) return _create.apply(this, args);
    const el = _create.apply(this, args);
    const tag = args[0];
    if (_config.blockJS && typeof tag === 'string' && tag.toLowerCase() === 'a') {
      const _click = el.click;
      el.click = makeNative(function () {
        if (!_config.enabled || isChallengePage()) return _click.call(this);
        const href = this.href || this.getAttribute('href');
        if (href && !isAllowedUrl(href)) { notifyBlocked(href, 'createElement("a").click()'); return; }
        return _click.call(this);
      }, _click);
    }
    return el;
  }, _create);

  // 3. Click — check domain đích
  document.addEventListener('click', function (e) {
    if (!_config.enabled || isChallengePage()) return;
    if (e.target.closest?.('#challenge-stage, #challenge-form, .cf-turnstile, [data-turnstile]')) return;
    const a = e.target.closest?.('a');
    if (!a || !a.href || isAllowedUrl(a.href)) return;
    const isNew = a.target === '_blank';
    if ((isNew && _config.blockPopups) || (!isNew && _config.blockRedirects)) {
      e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
      notifyBlocked(a.href, isNew ? '<a target="_blank"> click' : '<a> redirect click');
      return false;
    }
  }, true);

  // 4. Form submit
  document.addEventListener('submit', function (e) {
    if (!_config.enabled || isChallengePage()) return;
    const f = e.target; if (f.tagName !== 'FORM' || !f.action) return;
    // Không chặn form xác thực Cloudflare / Captcha
    if (f.id === 'challenge-form' || f.action.includes('/cdn-cgi/') || f.action.includes('challenge')) return;
    if (isAllowedUrl(f.action)) return;
    const isNew = f.target === '_blank';
    if ((isNew && _config.blockPopups) || (!isNew && _config.blockRedirects)) {
      e.preventDefault(); e.stopPropagation();
      notifyBlocked(f.action, isNew ? '<form target="_blank">' : '<form> redirect');
      return false;
    }
  }, true);

  // 5. Mousedown/mouseup — CHỈ chặn trên click vào thẻ <a> có href ngoài
  ['mousedown', 'mouseup', 'pointerdown', 'pointerup'].forEach(ev => {
    document.addEventListener(ev, function (e) {
      if (!_config.enabled || isChallengePage()) return;
      if (e.target.closest?.('#challenge-stage, #challenge-form, .cf-turnstile, [data-turnstile]')) return;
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
