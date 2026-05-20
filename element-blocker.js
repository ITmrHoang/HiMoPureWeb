(function() {
  'use strict';

  const $selectorInput = document.getElementById('selectorInput');
  const $addSelectorBtn = document.getElementById('addSelectorBtn');
  const $selectorContainer = document.getElementById('selectorContainer');
  const $emptySelector = document.getElementById('emptySelector');
  const $pickElementBtn = document.getElementById('pickElementBtn');

  // Load blocked elements from storage (Dummy for now, to be integrated with real storage)
  function loadSelectors() {
    // In a real scenario, fetch this via chrome.runtime.sendMessage
    const dummyList = [];
    renderSelectors(dummyList);
  }

  function renderSelectors(list) {
    $selectorContainer.querySelectorAll('.whitelist-item').forEach(el => el.remove());
    if (!list.length) { 
      $emptySelector.classList.remove('hidden'); 
      return; 
    }
    $emptySelector.classList.add('hidden');
    list.forEach(selector => {
      const item = document.createElement('div');
      item.className = 'whitelist-item';
      item.innerHTML = `<span class="whitelist-domain">${esc(selector)}</span><button class="whitelist-remove rm-selector" data-selector="${esc(selector)}">✕</button>`;
      $selectorContainer.appendChild(item);
    });
  }

  function esc(s) { 
    const d = document.createElement('div'); 
    d.textContent = s; 
    return d.innerHTML; 
  }

  // Add new selector
  $addSelectorBtn.addEventListener('click', () => {
    const val = $selectorInput.value.trim();
    if (!val) return;
    
    // Simulate adding to storage
    const item = document.createElement('div');
    item.className = 'whitelist-item';
    item.innerHTML = `<span class="whitelist-domain">${esc(val)}</span><button class="whitelist-remove rm-selector" data-selector="${esc(val)}">✕</button>`;
    $emptySelector.classList.add('hidden');
    $selectorContainer.appendChild(item);
    $selectorInput.value = '';
    
    // TODO: Send to background to save
  });

  // Pick Element Button
  $pickElementBtn.addEventListener('click', () => {
    // Inject a content script to enable element picker mode
    chrome.tabs.query({active: true, currentWindow: true}, function(tabs) {
      if (tabs[0]) {
        // We will send a message to the content script to start picker mode
        console.log("Start Element Picker mode in tab", tabs[0].id);
        // chrome.tabs.sendMessage(tabs[0].id, {type: 'START_ELEMENT_PICKER'});
        window.close(); // Close popup to let user pick
      }
    });
  });

  // Remove selector
  $selectorContainer.addEventListener('click', (e) => {
    if (e.target.classList.contains('rm-selector')) {
      e.target.parentElement.remove();
      if ($selectorContainer.querySelectorAll('.whitelist-item').length === 0) {
        $emptySelector.classList.remove('hidden');
      }
      // TODO: Send to background to delete
    }
  });

  loadSelectors();
})();
