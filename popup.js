// ============================================
// Block Popup & Redirect — Popup Script
// 2 whitelist + per-site config + persistent save
// ============================================
(function () {
  'use strict';

  const $enabled = document.getElementById('enabledToggle');
  const $siteDomain = document.getElementById('siteDomain');
  const $blockedCount = document.getElementById('blockedCount');
  const $blockPopups = document.getElementById('blockPopups');
  const $blockRedirects = document.getElementById('blockRedirects');
  const $blockJS = document.getElementById('blockJS');
  const $resetSiteBtn = document.getElementById('resetSiteBtn');
  const $siteConfigNote = document.getElementById('siteConfigNote');

  const $sourceInput = document.getElementById('sourceInput');
  const $addSourceBtn = document.getElementById('addSourceBtn');
  const $sourceContainer = document.getElementById('sourceContainer');
  const $emptySource = document.getElementById('emptySource');

  const $targetInput = document.getElementById('targetInput');
  const $addTargetBtn = document.getElementById('addTargetBtn');
  const $targetContainer = document.getElementById('targetContainer');
  const $emptyTarget = document.getElementById('emptyTarget');

  const $logContainer = document.getElementById('logContainer');
  const $emptyLog = document.getElementById('emptyLog');
  const $clearLogBtn = document.getElementById('clearLogBtn');
  const $container = document.querySelector('.container');

  let currentTabId = null;
  let currentDomain = '';

  // --- Init ---
  async function init() {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab) currentTabId = tab.id;

    chrome.runtime.sendMessage({ type: 'GET_CONFIG', tabId: currentTabId }, (res) => {
      if (chrome.runtime.lastError || !res) return;

      const { config, siteConfig, siteOverride, tabDomain, blockedCount, blockedList } = res;
      currentDomain = tabDomain;

      $siteDomain.textContent = tabDomain || '—';
      $blockedCount.textContent = blockedCount || 0;

      // Hiển thị effective config (đã merge global + per-site)
      $enabled.checked = config.enabled;
      $blockPopups.checked = siteConfig.blockPopups;
      $blockRedirects.checked = siteConfig.blockRedirects;
      $blockJS.checked = siteConfig.blockJS;

      if (!config.enabled) $container.classList.add('disabled');
      if (siteOverride) $siteConfigNote.style.display = 'block';

      // Render 2 danh sách
      renderList($sourceContainer, $emptySource, config.sourceWhitelist || [], 'rm-source');
      renderList($targetContainer, $emptyTarget, config.targetWhitelist || [], 'rm-target');
      renderLog(blockedList || []);
    });
  }

  // --- Render ---
  function renderList($box, $empty, list, cls) {
    $box.querySelectorAll('.whitelist-item').forEach(el => el.remove());
    if (!list.length) { $empty.classList.remove('hidden'); return; }
    $empty.classList.add('hidden');
    list.forEach(d => {
      const item = document.createElement('div');
      item.className = 'whitelist-item';
      item.innerHTML = `<span class="whitelist-domain">${esc(d)}</span><button class="whitelist-remove ${cls}" data-domain="${esc(d)}">✕</button>`;
      $box.appendChild(item);
    });
  }

  function renderLog(list) {
    $logContainer.querySelectorAll('.log-item').forEach(el => el.remove());
    if (!list.length) { $emptyLog.classList.remove('hidden'); return; }
    $emptyLog.classList.add('hidden');
    [...list].reverse().forEach(e => {
      const item = document.createElement('div');
      item.className = 'log-item';
      const u = e.url.length > 60 ? e.url.substring(0, 60) + '…' : e.url;
      const t = new Date(e.time).toLocaleTimeString('vi-VN');
      item.innerHTML = `<span class="log-url" title="${esc(e.url)}">${esc(u)}</span><span class="log-method">${esc(e.method)} • ${t}</span>`;
      $logContainer.appendChild(item);
    });
  }

  function esc(s) { const d = document.createElement('div'); d.textContent = s; return d.innerHTML; }

  // --- Save per-site config ---
  function saveSite(key, value) {
    if (!currentDomain) return;
    chrome.runtime.sendMessage({
      type: 'SET_SITE_CONFIG',
      domain: currentDomain,
      siteConfig: { [key]: value }
    }, () => {
      if (chrome.runtime.lastError) console.warn('Save failed:', chrome.runtime.lastError);
      $siteConfigNote.style.display = 'block';
    });
  }

  // --- Toggle events ---
  $enabled.addEventListener('change', () => {
    $container.classList.toggle('disabled', !$enabled.checked);
    chrome.runtime.sendMessage({
      type: 'SET_GLOBAL_CONFIG',
      config: { enabled: $enabled.checked }
    });
  });
  $blockPopups.addEventListener('change', () => saveSite('blockPopups', $blockPopups.checked));
  $blockRedirects.addEventListener('change', () => saveSite('blockRedirects', $blockRedirects.checked));
  $blockJS.addEventListener('change', () => saveSite('blockJS', $blockJS.checked));

  $resetSiteBtn.addEventListener('click', () => {
    if (!currentDomain) return;
    chrome.runtime.sendMessage({ type: 'RESET_SITE_CONFIG', domain: currentDomain }, () => {
      $siteConfigNote.style.display = 'none';
      init();
    });
  });

  // --- Whitelist events ---
  function cleanDomain(raw) {
    let d = raw.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '').replace(/^www\./, '');
    return (d && d.length >= 3 && d.includes('.')) ? d : null;
  }

  $addSourceBtn.addEventListener('click', () => {
    const d = cleanDomain($sourceInput.value); if (!d) return;
    chrome.runtime.sendMessage({ type: 'ADD_SOURCE', domain: d }, (r) => {
      if (r?.ok) { renderList($sourceContainer, $emptySource, r.list, 'rm-source'); $sourceInput.value = ''; }
    });
  });
  $sourceInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') $addSourceBtn.click(); });

  $addTargetBtn.addEventListener('click', () => {
    const d = cleanDomain($targetInput.value); if (!d) return;
    chrome.runtime.sendMessage({ type: 'ADD_TARGET', domain: d }, (r) => {
      if (r?.ok) { renderList($targetContainer, $emptyTarget, r.list, 'rm-target'); $targetInput.value = ''; }
    });
  });
  $targetInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') $addTargetBtn.click(); });

  document.addEventListener('click', (e) => {
    if (e.target.classList.contains('rm-source')) {
      chrome.runtime.sendMessage({ type: 'REMOVE_SOURCE', domain: e.target.dataset.domain }, (r) => {
        if (r?.ok) renderList($sourceContainer, $emptySource, r.list, 'rm-source');
      });
    } else if (e.target.classList.contains('rm-target')) {
      chrome.runtime.sendMessage({ type: 'REMOVE_TARGET', domain: e.target.dataset.domain }, (r) => {
        if (r?.ok) renderList($targetContainer, $emptyTarget, r.list, 'rm-target');
      });
    }
  });

  $clearLogBtn.addEventListener('click', () => {
    chrome.runtime.sendMessage({ type: 'CLEAR_LOG', tabId: currentTabId }, () => {
      renderLog([]); $blockedCount.textContent = '0';
    });
  });

  // --- Tab Navigation & Dynamic Loading ---
  const tabBtns = document.querySelectorAll('.tab-btn[data-tab]');
  const tabContents = document.querySelectorAll('.tab-content');
  const templateCache = {};

  tabBtns.forEach(btn => {
    btn.addEventListener('click', async () => {
      // Update active button
      tabBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      // Update active content
      const targetId = btn.getAttribute('data-tab');
      tabContents.forEach(tc => {
        tc.style.display = tc.id === targetId ? 'block' : 'none';
      });

      // Load dynamic template if needed (Element Blocker)
      if (targetId === 'tab-element') {
        const container = document.getElementById('tab-element');
        if (!templateCache['element-blocker']) {
          try {
            const res = await fetch('element-blocker.html');
            const html = await res.text();
            templateCache['element-blocker'] = html;
            container.innerHTML = html;
            
            // Execute the scripts within the fetched HTML manually
            const scripts = container.querySelectorAll('script');
            scripts.forEach(oldScript => {
              const newScript = document.createElement('script');
              Array.from(oldScript.attributes).forEach(attr => newScript.setAttribute(attr.name, attr.value));
              newScript.appendChild(document.createTextNode(oldScript.innerHTML));
              oldScript.parentNode.replaceChild(newScript, oldScript);
            });
          } catch (e) {
            container.innerHTML = `<div class="loading-state" style="color:var(--danger)">Lỗi khi tải giao diện: ${e.message}</div>`;
          }
        }
      }
    });
  });

  const openOptionsBtn = document.getElementById('openOptionsBtn');
  if (openOptionsBtn) {
    openOptionsBtn.addEventListener('click', () => {
      if (chrome.runtime.openOptionsPage) {
        chrome.runtime.openOptionsPage();
      } else {
        window.open(chrome.runtime.getURL('options.html'));
      }
    });
  }

  init();
})();
