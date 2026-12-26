const DEFAULTS = { read: true, typing: true, stories: true };

browser.storage.local.get(DEFAULTS).then((settings) => {
  for (const [key, enabled] of Object.entries(settings)) {
    const checkbox = document.getElementById(key);
    checkbox.checked = enabled;
    checkbox.addEventListener('change', () => browser.storage.local.set({ [key]: checkbox.checked }));
  }
});
