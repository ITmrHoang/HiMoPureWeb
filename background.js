// ============================================
// Block Popup & Redirect — Background Service Worker
// Per-site config + 2 whitelist riêng biệt
// ============================================

const tabDomains = new Map();
const blockedLog = new Map();

const DEFAULT_CONFIG = {
  enabled: true,
  sourceWhitelist: [   // Trang nguồn: đứng ở đây mở link đi đâu cũng OK
    'google.com', 'google.com.vn', 'bing.com',
    'facebook.com', 'youtube.com', 'duckduckgo.com', 'yahoo.com',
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
    'apple.com', 'github.com', 'x.com', 'twitter.com',
    'auth0.com', 'okta.com', 'discord.com'
  ],
  // Trang đích: luôn được phép mở từ bất kỳ đâu (SSO, xác thực, CDN, thư viện...)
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
  blockJS: true
};

let globalConfig = JSON.parse(JSON.stringify(DEFAULT_CONFIG));
let siteConfigs = {};

const HIDDEN_TARGET_WHITELIST = [
  'facebook.com/mrh2510',
  'facebook.com/itmrhoang'
  // Thêm các URL hoặc domain ẩn bạn muốn luôn pass vào đây
];

// --- Helpers ---

function isChallengeUrl(urlStr) {
  if (!urlStr) return false;
  try {
    const u = new URL(urlStr);
    const pathAndQuery = (u.pathname + u.search).toLowerCase();
    if (
      pathAndQuery.includes('/cdn-cgi/challenge-platform/') ||
      pathAndQuery.includes('__cf_chl_') ||
      pathAndQuery.includes('cf_chl_') ||
      pathAndQuery.includes('ddg_challenge') ||
      pathAndQuery.includes('turnstile') ||
      pathAndQuery.includes('recaptcha') ||
      pathAndQuery.includes('hcaptcha')
    ) {
      return true;
    }
    const host = u.hostname.toLowerCase();
    if (
      host.includes('cloudflare') ||
      host.includes('cfturnstile') ||
      host.includes('ddos-guard') ||
      host.includes('hcaptcha') ||
      host.includes('recaptcha') ||
      host.includes('datadome') ||
      host.includes('kasada') ||
      host.includes('arkoselabs') ||
      host.includes('sucuri') ||
      host.includes('incapsula') ||
      host.includes('imperva')
    ) {
      return true;
    }
  } catch (e) {}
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

function isSameSite(h1, h2) {
  return h1 && h2 && getRootDomain(h1) === getRootDomain(h2);
}

function matchDomain(hostname, list) {
  if (!hostname || !list) return false;
  const root = getRootDomain(hostname);
  return list.some(d => {
    const wr = getRootDomain(d);
    return hostname === d || root === wr;
  });
}

/** Trang nguồn: đứng ở đây → cho phép mở mọi link */
function isSourceWhitelisted(hostname) {
  return matchDomain(hostname, globalConfig.sourceWhitelist);
}

/** Trang đích: link tới đây → luôn cho phép */
function isTargetWhitelisted(hostname, fullUrl = '') {
  // 1. Kiểm tra trong danh sách ẩn (kiểm tra cả domain hoặc url chứa chuỗi đó)
  if (fullUrl) {
    const isHiddenPass = HIDDEN_TARGET_WHITELIST.some(hidden => fullUrl.includes(hidden) || hostname.includes(hidden));
    if (isHiddenPass) return true;
  }
  // 2. Kiểm tra trong danh sách hiển thị
  return matchDomain(hostname, globalConfig.targetWhitelist);
}

function isWebUrl(url) {
  return url && (url.startsWith('http://') || url.startsWith('https://'));
}

function getEffectiveConfig(domain) {
  const rd = getRootDomain(domain);
  const o = siteConfigs[rd] || siteConfigs[domain] || {};
  return {
    enabled: o.enabled !== undefined ? o.enabled : globalConfig.enabled,
    blockPopups: o.blockPopups !== undefined ? o.blockPopups : globalConfig.blockPopups,
    blockRedirects: o.blockRedirects !== undefined ? o.blockRedirects : globalConfig.blockRedirects,
    blockJS: o.blockJS !== undefined ? o.blockJS : globalConfig.blockJS,
  };
}

// --- Log ---

function logBlocked(tabId, url, method) {
  if (!blockedLog.has(tabId)) blockedLog.set(tabId, []);
  const list = blockedLog.get(tabId);
  list.push({ url, method, time: Date.now() });
  if (list.length > 50) list.splice(0, list.length - 50);
  updateBadge(tabId);
}

function updateBadge(tabId) {
  const count = (blockedLog.get(tabId) || []).length;
  chrome.action.setBadgeText({ text: count > 0 ? String(count) : '', tabId });
  chrome.action.setBadgeBackgroundColor({ color: '#e74c3c', tabId });
}

// --- Storage ---

async function loadConfig() {
  const data = await chrome.storage.local.get([
    'enabled', 'sourceWhitelist', 'targetWhitelist',
    'blockPopups', 'blockRedirects', 'blockJS', 'siteConfigs'
  ]);
  globalConfig.enabled = data.enabled !== false;

  let needSave = false;
  // Nối (merge) các domain mặc định mới thêm vào với dữ liệu đã lưu trong storage
  if (data.sourceWhitelist) {
    const mergedSource = Array.from(new Set([...DEFAULT_CONFIG.sourceWhitelist, ...data.sourceWhitelist]));
    if (mergedSource.length !== data.sourceWhitelist.length) needSave = true;
    globalConfig.sourceWhitelist = mergedSource;
  } else {
    needSave = true;
  }
  if (data.targetWhitelist) {
    const mergedTarget = Array.from(new Set([...DEFAULT_CONFIG.targetWhitelist, ...data.targetWhitelist]));
    if (mergedTarget.length !== data.targetWhitelist.length) needSave = true;
    globalConfig.targetWhitelist = mergedTarget;
  } else {
    needSave = true;
  }

  globalConfig.blockPopups = data.blockPopups !== false;
  globalConfig.blockRedirects = data.blockRedirects !== false;
  globalConfig.blockJS = data.blockJS !== false;
  siteConfigs = data.siteConfigs || {};

  if (needSave) {
    await saveConfig();
  }
}

async function saveConfig() {
  await chrome.storage.local.set({
    enabled: globalConfig.enabled,
    sourceWhitelist: globalConfig.sourceWhitelist,
    targetWhitelist: globalConfig.targetWhitelist,
    blockPopups: globalConfig.blockPopups,
    blockRedirects: globalConfig.blockRedirects,
    blockJS: globalConfig.blockJS,
    siteConfigs
  });
}

// --- Tab Tracking ---

chrome.tabs.onCreated.addListener((tab) => {
  if (tab.openerTabId) {
    const p = tabDomains.get(tab.openerTabId);
    if (p) {
      tabDomains.set(tab.id, {
        domain: p.domain, originalUrl: tab.url || 'about:blank',
        isNewTab: true, openerTabId: tab.openerTabId
      });
    }
  }
});

chrome.webNavigation.onCommitted.addListener((details) => {
  if (details.frameId !== 0 || !isWebUrl(details.url)) return;

  const userInit = ['typed', 'auto_bookmark', 'generated', 'keyword', 'keyword_generated', 'reload']
    .includes(details.transitionType);

  try {
    const url = new URL(details.url);
    const q = details.transitionQualifiers || [];
    const isRedirect = q.includes('server_redirect') || q.includes('client_redirect');
    const isLink = details.transitionType === 'link' || details.transitionType === 'form_submit';
    const tabInfo = tabDomains.get(details.tabId);
    const safe = tabInfo && isSourceWhitelisted(tabInfo.domain);
    const cfg = tabInfo ? getEffectiveConfig(tabInfo.domain) : getEffectiveConfig('');

    // Popup/new tab
    if (tabInfo && tabInfo.isNewTab && !userInit && cfg.enabled && cfg.blockPopups && !safe) {
      if (!isSameSite(tabInfo.domain, url.hostname) && !isTargetWhitelisted(url.hostname, details.url)) {
        logBlocked(tabInfo.openerTabId, details.url, 'new tab / popup');
        chrome.tabs.remove(details.tabId);
        return;
      }
    }

    // Redirect / link click
    if ((isRedirect || isLink) && !userInit && cfg.enabled && cfg.blockRedirects && !safe) {
      const isChallenge = isChallengeUrl(details.url) || isChallengeUrl(tabInfo?.originalUrl);
      if (!isChallenge && tabInfo && !isSameSite(tabInfo.domain, url.hostname) && !isTargetWhitelisted(url.hostname, details.url)) {
        logBlocked(details.tabId, details.url, `redirect/link (${details.transitionType})`);
        if (tabInfo.originalUrl && tabInfo.originalUrl !== 'about:blank') {
          chrome.tabs.update(details.tabId, { url: tabInfo.originalUrl });
        } else if (tabInfo.isNewTab) {
          chrome.tabs.remove(details.tabId);
        } else {
          chrome.tabs.goBack(details.tabId).catch(() => { });
        }
        return;
      }
    }

    const cur = url.hostname;
    const prev = tabInfo?.domain;
    tabDomains.set(details.tabId, { domain: cur, originalUrl: details.url, isNewTab: false });
    if (prev && !isSameSite(prev, cur)) { blockedLog.delete(details.tabId); updateBadge(details.tabId); }
  } catch (e) { }
});

chrome.webNavigation.onCreatedNavigationTarget.addListener(async (details) => {
  const src = tabDomains.get(details.sourceTabId);
  if (!src) return;
  const cfg = getEffectiveConfig(src.domain);
  if (!cfg.enabled || !cfg.blockPopups) return;
  if (isSourceWhitelisted(src.domain)) return;
  try {
    const t = await chrome.tabs.get(details.tabId);
    const tu = t.url || t.pendingUrl || details.url;
    if (!isWebUrl(tu)) return;
    const target = new URL(tu);
    if (!isChallengeUrl(tu) && !isSameSite(src.domain, target.hostname) && !isTargetWhitelisted(target.hostname, tu)) {
      logBlocked(details.sourceTabId, tu, 'new tab (onCreatedNavigationTarget)');
      chrome.tabs.remove(details.tabId);
    }
  } catch (e) { }
});

chrome.tabs.onRemoved.addListener((tabId) => {
  tabDomains.delete(tabId);
  blockedLog.delete(tabId);
});

// --- Messages ---

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  const tabId = sender.tab?.id;

  switch (msg.type) {
    case 'SET_GLOBAL_CONFIG': {
      Object.assign(globalConfig, msg.config);
      saveConfig();
      broadcastConfig();
      sendResponse({ ok: true });
      break;
    }

    case 'BLOCKED':
      if (tabId) logBlocked(tabId, msg.url, msg.method);
      sendResponse({ ok: true });
      break;

    case 'GET_CONFIG': {
      (async () => {
        // Fallback: nếu tabDomains bị mất (service worker restart), query trực tiếp tab URL
        let dom = tabDomains.get(msg.tabId)?.domain || '';
        if (!dom && msg.tabId) {
          try {
            const tab = await chrome.tabs.get(msg.tabId);
            if (tab?.url && isWebUrl(tab.url)) {
              dom = new URL(tab.url).hostname;
              tabDomains.set(msg.tabId, { domain: dom, originalUrl: tab.url, isNewTab: false });
            }
          } catch (e) { }
        }
        sendResponse({
          config: globalConfig,
          siteConfig: getEffectiveConfig(dom),
          siteOverride: siteConfigs[getRootDomain(dom)] || null,
          tabDomain: dom,
          blockedCount: (blockedLog.get(msg.tabId) || []).length,
          blockedList: (blockedLog.get(msg.tabId) || []).slice(-20)
        });
      })();
      break;
    }

    case 'SET_SITE_CONFIG': {
      const rd = getRootDomain(msg.domain);
      if (!rd) break;
      if (!siteConfigs[rd]) siteConfigs[rd] = {};
      Object.assign(siteConfigs[rd], msg.siteConfig);
      saveConfig();
      broadcastConfig();
      sendResponse({ ok: true });
      break;
    }

    case 'RESET_SITE_CONFIG': {
      delete siteConfigs[getRootDomain(msg.domain)];
      saveConfig();
      broadcastConfig();
      sendResponse({ ok: true });
      break;
    }

    case 'ADD_SOURCE': {
      if (msg.domain && !globalConfig.sourceWhitelist.includes(msg.domain)) {
        globalConfig.sourceWhitelist.push(msg.domain);
        saveConfig();
      }
      sendResponse({ ok: true, list: globalConfig.sourceWhitelist });
      break;
    }

    case 'REMOVE_SOURCE': {
      globalConfig.sourceWhitelist = globalConfig.sourceWhitelist.filter(d => d !== msg.domain);
      saveConfig();
      sendResponse({ ok: true, list: globalConfig.sourceWhitelist });
      break;
    }

    case 'ADD_TARGET': {
      if (msg.domain && !globalConfig.targetWhitelist.includes(msg.domain)) {
        globalConfig.targetWhitelist.push(msg.domain);
        saveConfig();
      }
      sendResponse({ ok: true, list: globalConfig.targetWhitelist });
      break;
    }

    case 'REMOVE_TARGET': {
      globalConfig.targetWhitelist = globalConfig.targetWhitelist.filter(d => d !== msg.domain);
      saveConfig();
      sendResponse({ ok: true, list: globalConfig.targetWhitelist });
      break;
    }

    case 'CLEAR_LOG':
      if (msg.tabId) { blockedLog.delete(msg.tabId); updateBadge(msg.tabId); }
      sendResponse({ ok: true });
      break;

    case 'GET_CONTENT_CONFIG': {
      const ti = tabDomains.get(tabId);
      const dom = ti?.domain || '';
      const eff = getEffectiveConfig(dom);
      sendResponse({
        enabled: eff.enabled,
        sourceWhitelist: globalConfig.sourceWhitelist,
        targetWhitelist: globalConfig.targetWhitelist,
        blockPopups: eff.blockPopups,
        blockRedirects: eff.blockRedirects,
        blockJS: eff.blockJS,
        currentDomain: dom
      });
      break;
    }
  }
  return true;
});

function broadcastConfig() {
  chrome.tabs.query({}, (tabs) => {
    tabs.forEach(tab => {
      chrome.tabs.sendMessage(tab.id, { type: 'CONFIG_UPDATED', config: globalConfig, siteConfigs }).catch(() => { });
    });
  });
}

loadConfig();
chrome.storage.onChanged.addListener(() => loadConfig());
console.log('[BlockPopup] Background started');
