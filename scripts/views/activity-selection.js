(function initializeDevOpsActivitySelection(global) {
  function visibleEpics(items, includeCompleted, helpers, nowTs = Date.now()) {
    const { getEpicItems, workItemStateLower, excludedStates } = helpers;
    return getEpicItems(items).filter(epic => {
      const isCompleted = excludedStates.some(state => workItemStateLower(epic).includes(state));
      if (!isCompleted) return true;
      if (!includeCompleted) return false;
      const changedAt = Date.parse(epic?.fields?.['System.ChangedDate'] || '');
      return Number.isFinite(changedAt) && (nowTs - changedAt) / 86400000 <= 180;
    });
  }

  global.DevOpsActivitySelection = Object.freeze({ visibleEpics });
})(window);