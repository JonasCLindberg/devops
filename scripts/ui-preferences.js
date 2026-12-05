(function initializeDevOpsUiPreferences(global) {
  const THEME_CLASSES = Object.freeze({ light: 'light-mode', bdo: 'bdo-mode' });

  // Theme from body classes: "bdo" (light BDO theme), "light" (legacy) or "dark".
  function themeFromClassList(classList) {
    if (classList.contains(THEME_CLASSES.bdo)) return 'bdo';
    if (classList.contains(THEME_CLASSES.light)) return 'light';
    return 'dark';
  }

  function applyThemeClasses(classList, theme) {
    classList.remove(THEME_CLASSES.light, THEME_CLASSES.bdo);
    if (THEME_CLASSES[theme]) classList.add(THEME_CLASSES[theme]);
  }

  // Only "dark" is kept from storage; everything else (incl. legacy "light") starts as BDO.
  function themeFromStorage(saved) {
    return saved === 'dark' ? 'dark' : 'bdo';
  }

  function sidebarButtonState(collapsed) {
    return collapsed
      ? { text: '›', title: 'Expandera vänsterpanelen' }
      : { text: '‹', title: 'Kollapsa vänsterpanelen' };
  }

  // On unless explicitly stored as "0"; missing or unreadable -> fallback.
  function readFlag(storage, key, fallback = false) {
    try {
      const value = storage.getItem(key);
      return value === null ? fallback : value !== '0';
    } catch (_) {
      return fallback;
    }
  }

  // On only when explicitly stored as "1".
  function readStrictFlag(storage, key) {
    try {
      return storage.getItem(key) === '1';
    } catch (_) {
      return false;
    }
  }

  function writeFlag(storage, key, value) {
    try { storage.setItem(key, value ? '1' : '0'); } catch (_) {}
  }

  global.DevOpsUiPreferences = Object.freeze({
    themeFromClassList,
    applyThemeClasses,
    themeFromStorage,
    sidebarButtonState,
    readFlag,
    readStrictFlag,
    writeFlag,
  });
})(window);
