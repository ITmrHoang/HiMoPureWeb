// ============================================
// Content Script — ISOLATED World
// DOM monitoring, MutationObserver, config relay
// ============================================
(function () {
  'use strict';

  if (window.__BLOCK_POPUP_ISOLATED_INJECTED__) return;
  window.__BLOCK_POPUP_ISOLATED_INJECTED__ = true;

  let currentConfig = {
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
    blockPopups: true,
    blockRedirects: true,
    blockJS: true,
    currentDomain: location.hostname
  };

  // --- Helpers ---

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
        document.getElementById('ddg-captcha')
      ) {
        return true;
      }
    } catch (e) {}
    return false;
  }

  function isSecurityOrChallengeIframe(iframe, src) {
    if (!iframe) return false;
    const s = (src || iframe.src || iframe.getAttribute('src') || '').toLowerCase();
    const id = (iframe.id || '').toLowerCase();
    const cls = (iframe.className || '').toString().toLowerCase();
    const title = (iframe.title || '').toLowerCase();
    const name = (iframe.name || '').toLowerCase();

    // 1. Kiểm tra URL/src của iframe
    const challengeKeywords = [
      'cloudflare', 'challenges.cloudflare', 'turnstile', 'cfturnstile',
      'challenge-platform', 'recaptcha', 'google.com/recaptcha',
      'hcaptcha', 'datadome', 'kasada', 'arkoselabs', 'funcaptcha',
      'ddos-guard', 'imperva', 'incapsula', 'sucuri', 'awswaf', 'geetest'
    ];
    if (challengeKeywords.some(kw => s.includes(kw))) return true;

    // 2. Kiểm tra attributes (id, class, title, name)
    const attrKeywords = [
      'cf-chl', 'turnstile', 'challenge', 'captcha', 'recaptcha',
      'hcaptcha', 'datadome', 'ddg-captcha', 'security'
    ];
    if (attrKeywords.some(kw => id.includes(kw) || cls.includes(kw) || title.includes(kw) || name.includes(kw))) {
      return true;
    }

    return false;
  }

  function getRootDomain(hostname) {
    if (!hostname) return '';
    if (/^\d+\.\d+\.\d+\.\d+$/.test(hostname)) return hostname;
    const parts = hostname.split('.');
    if (parts.length <= 2) return hostname;
    const sld = ['co', 'com', 'net', 'org', 'gov', 'edu', 'ac'];
    if (parts.length >= 3 && sld.includes(parts[parts.length - 2])) {
      return parts.slice(-3).join('.');
    }
    return parts.slice(-2).join('.');
  }

  function isSameSite(host1, host2) {
    if (!host1 || !host2) return false;
    return getRootDomain(host1) === getRootDomain(host2);
  }

  function matchList(hostname, list) {
    if (!hostname || !list) return false;
    const root = getRootDomain(hostname);
    return list.some(d => {
      const wr = getRootDomain(d);
      return hostname === d || root === wr;
    });
  }

  function isExternalUrl(url) {
    // Trang nguồn tin cậy → cho phép mọi link
    if (matchList(currentConfig.currentDomain, currentConfig.sourceWhitelist)) return false;
    try {
      const parsed = new URL(url, location.href);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
      if (isSameSite(currentConfig.currentDomain, parsed.hostname)) return false;
      // Trang đích tin cậy → cho phép
      if (matchList(parsed.hostname, currentConfig.targetWhitelist)) return false;
      return true;
    } catch {
      return false;
    }
  }

  // --- Load config từ background và gửi cho MAIN world ---

  async function loadAndRelayConfig() {
    try {
      const response = await chrome.runtime.sendMessage({ type: 'GET_CONTENT_CONFIG' });
      if (response) {
        currentConfig = { ...currentConfig, ...response };
        // Relay sang MAIN world
        window.postMessage({
          type: '__BLOCK_POPUP_CONFIG__',
          config: currentConfig
        }, '*');
      }
    } catch (e) {
      // Extension context invalidated, bỏ qua
    }
  }

  loadAndRelayConfig();

  // --- Lắng nghe thông báo blocked từ MAIN world ---

  window.addEventListener('message', function (e) {
    if (e.source !== window) return;
    if (e.data?.type === '__BLOCK_POPUP_BLOCKED__') {
      // Forward tới background để log
      try {
        chrome.runtime.sendMessage({
          type: 'BLOCKED',
          url: e.data.url,
          method: e.data.method
        });
      } catch (err) {
        // Extension context invalidated
      }
    }
  });

  // --- Lắng nghe config update từ background ---

  try {
    chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
      if (msg.type === 'CONFIG_UPDATED') {
        loadAndRelayConfig();
        sendResponse({ ok: true });
      }
    });
  } catch (e) {
    // Extension context invalidated
  }

  // --- MutationObserver: chặn <meta http-equiv="refresh"> ---

  function removeExternalMetaRefresh(root) {
    if (isChallengePage()) return;
    const metas = root.querySelectorAll('meta[http-equiv="refresh"]');
    metas.forEach(meta => {
      const content = meta.getAttribute('content') || '';
      const urlMatch = content.match(/url\s*=\s*(.+)/i);
      if (urlMatch) {
        const targetUrl = urlMatch[1].trim().replace(/["';]/g, '');
        if (isExternalUrl(targetUrl)) {
          meta.remove();
          console.warn('[BlockPopup] 🗑️ Removed meta refresh →', targetUrl);
          try {
            chrome.runtime.sendMessage({
              type: 'BLOCKED',
              url: targetUrl,
              method: '<meta http-equiv="refresh">'
            });
          } catch (e) { }
        }
      }
    });
  }

  // --- MutationObserver: chặn <base target="_blank"> ---

  function removeBaseTargetBlank(root) {
    const bases = root.querySelectorAll('base[target="_blank"]');
    bases.forEach(base => {
      base.removeAttribute('target');
      console.warn('[BlockPopup] 🗑️ Removed <base target="_blank">');
    });
  }

  // --- MutationObserver: phát hiện CSS overlay tricks ---

  function detectOverlayLinks(root) {
    if (isChallengePage()) return;
    const links = root.querySelectorAll('a');
    links.forEach(link => {
      const style = window.getComputedStyle(link);
      const isOverlay =
        style.position === 'fixed' &&
        (parseInt(style.width) > window.innerWidth * 0.8 || style.width === '100%') &&
        (parseInt(style.height) > window.innerHeight * 0.8 || style.height === '100%') &&
        parseFloat(style.opacity) < 0.1;

      if (isOverlay && link.href && isExternalUrl(link.href)) {
        link.style.pointerEvents = 'none';
        link.removeAttribute('href');
        console.warn('[BlockPopup] 🗑️ Disabled overlay link →', link.href);
        try {
          chrome.runtime.sendMessage({
            type: 'BLOCKED',
            url: link.href || 'overlay-link',
            method: 'CSS overlay link'
          });
        } catch (e) { }
      }
    });
  }

  // --- MutationObserver: phát hiện <iframe> redirect tricks ---

  function checkIframes(root) {
    if (isChallengePage()) return;
    const iframes = root.querySelectorAll('iframe');
    iframes.forEach(iframe => {
      const src = iframe.src || iframe.getAttribute('src');
      if (isSecurityOrChallengeIframe(iframe, src)) return;
      if (src && isExternalUrl(src)) {
        // Kiểm tra iframe ẩn (dùng để redirect)
        const style = window.getComputedStyle(iframe);
        const isHidden =
          style.display === 'none' ||
          style.visibility === 'hidden' ||
          (parseInt(style.width) <= 1 && parseInt(style.height) <= 1) ||
          parseFloat(style.opacity) === 0;

        if (isHidden) {
          iframe.remove();
          console.warn('[BlockPopup] 🗑️ Removed hidden iframe →', src);
          try {
            chrome.runtime.sendMessage({
              type: 'BLOCKED',
              url: src,
              method: 'hidden <iframe>'
            });
          } catch (e) { }
        }
      }
    });
  }

  // --- Setup MutationObserver ---

  const observer = new MutationObserver((mutations) => {
    if (!currentConfig.enabled) return;

    for (const mutation of mutations) {
      // Kiểm tra các node mới thêm vào
      for (const node of mutation.addedNodes) {
        if (node.nodeType !== Node.ELEMENT_NODE) continue;

        // Check meta refresh
        if (node.tagName === 'META' && node.getAttribute('http-equiv')?.toLowerCase() === 'refresh') {
          removeExternalMetaRefresh(node.parentNode || document);
        }

        // Check base tag
        if (node.tagName === 'BASE' && node.getAttribute('target') === '_blank') {
          removeBaseTargetBlank(node.parentNode || document);
        }

        // Check hidden iframes
        if (node.tagName === 'IFRAME') {
          checkIframes(node.parentNode || document);
        }

        // Check object/embed
        if (node.tagName === 'OBJECT' || node.tagName === 'EMBED') {
          const src = node.data || node.src || node.getAttribute('data') || node.getAttribute('src');
          if (src && isExternalUrl(src)) {
            const style = window.getComputedStyle(node);
            if (style.display === 'none' || parseInt(style.width) <= 1) {
              node.remove();
              console.warn('[BlockPopup] 🗑️ Removed hidden object/embed →', src);
            }
          }
        }

        // Recursively check trong subtree
        if (node.querySelectorAll) {
          removeExternalMetaRefresh(node);
          removeBaseTargetBlank(node);
          checkIframes(node);
        }
      }
    }
  });

  // Bắt đầu observe ngay khi có document
  if (document.documentElement) {
    observer.observe(document.documentElement, {
      childList: true,
      subtree: true
    });
  } else {
    // Đợi documentElement xuất hiện
    const waitForDoc = new MutationObserver(() => {
      if (document.documentElement) {
        waitForDoc.disconnect();
        observer.observe(document.documentElement, {
          childList: true,
          subtree: true
        });
      }
    });
    waitForDoc.observe(document, { childList: true });
  }

  // --- Scan ban đầu khi DOM ready ---

  function initialScan() {
    removeExternalMetaRefresh(document);
    removeBaseTargetBlank(document);
    checkIframes(document);
    // Delay overlay check vì cần computed styles
    setTimeout(() => detectOverlayLinks(document), 1000);
    setTimeout(() => detectOverlayLinks(document), 3000);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initialScan);
  } else {
    initialScan();
  }

  console.log(
    '%c[BlockPopup] 🛡️ ISOLATED world protection active',
    'color: #3498db; font-weight: bold; font-size: 12px;'
  );
})();
