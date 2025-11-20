// Options script for Select Similar Messages extension

const DEFAULT_SETTINGS = {
  matchBy: 'sender',
  ignoreReplyPrefix: true,
  includeSubfolders: false
};

// Load saved settings
async function loadSettings() {
  const result = await browser.storage.local.get('settings');
  const settings = result.settings || DEFAULT_SETTINGS;
  
  document.getElementById('matchBy').value = settings.matchBy;
  document.getElementById('ignoreReplyPrefix').checked = settings.ignoreReplyPrefix;
  // document.getElementById('includeSubfolders').checked = settings.includeSubfolders;
}

// Save settings
async function saveSettings() {
  const settings = {
    matchBy: document.getElementById('matchBy').value,
    ignoreReplyPrefix: document.getElementById('ignoreReplyPrefix').checked,
    includeSubfolders: false // document.getElementById('includeSubfolders').checked
  };
  
  await browser.storage.local.set({ settings });
  
  // Show save confirmation
  const saveStatus = document.getElementById('saveStatus');
  saveStatus.style.display = 'block';
  setTimeout(() => {
    saveStatus.style.display = 'none';
  }, 2000);
}

// Initialize
document.addEventListener('DOMContentLoaded', loadSettings);

// Auto-save when settings change
document.getElementById('matchBy').addEventListener('change', saveSettings);
document.getElementById('ignoreReplyPrefix').addEventListener('change', saveSettings);
// document.getElementById('includeSubfolders').addEventListener('change', saveSettings);

