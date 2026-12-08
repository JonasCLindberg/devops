(function initializeDevOpsStatusState(global) {
  function create(storage, storageKey) {
    let burndownMode = 'estimates';
    try {
      burndownMode = storage.getItem(storageKey) === 'tickets' ? 'tickets' : 'estimates';
    } catch (_) {
      burndownMode = 'estimates';
    }

    return {
      selectedSprintPath: '',
      tabFromDate: '',
      tabToDate: '',
      revisionCache: new Map(),
      renderSeq: 0,
      selectedEpicIds: new Set(),
      filterBySprint: false,
      burndownMode,
      rightTab: 'tickets',
      focusedLane: '',
      triageFocusedLane: '',
      doneLaneItemIds: [],
    };
  }

  global.DevOpsStatusState = Object.freeze({ create });
})(window);