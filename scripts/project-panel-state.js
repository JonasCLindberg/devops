(function initializeDevOpsProjectPanelState(global) {
  function create(storage, storageKey) {
    let hiddenProjectNames = new Set();
    try {
      if (storage && storageKey) hiddenProjectNames = new Set(JSON.parse(storage.getItem(storageKey) || '[]'));
    } catch (_) {
      hiddenProjectNames = new Set();
    }
    return {
      mode: 'all',
      manageMode: false,
      settingsFavoriteId: '',
      expandedGroups: new Set(),
      workItemType: 'Teamref',
      storageProject: '',
      editingFavoriteId: '',
      selectedFavoriteId: '',
      storagePickerFavoriteId: '',
      hiddenProjectNames,
      favorites: [],
    };
  }

  global.DevOpsProjectPanelState = Object.freeze({ create });
})(window);