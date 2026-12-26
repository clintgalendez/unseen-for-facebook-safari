// Passes saved settings to inject.js, which has no access to extension storage.
const DEFAULTS = { read: true, typing: true, stories: true };

async function sendSettings() {
  const settings = await browser.storage.local.get(DEFAULTS);
  window.postMessage({ type: 'unseen-settings', settings }, location.origin);
}

browser.storage.onChanged.addListener(sendSettings);
sendSettings();
