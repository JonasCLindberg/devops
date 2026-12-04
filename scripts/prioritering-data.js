(function initializeDevOpsPrioriteringData(global) {
  function buildModel(items, options, helpers) {
    const {
      showCompletedEpics,
      excludedStates,
      nowMs,
      typFilter,
      superFilter,
      targetAppsFilter,
      roadmapSelected,
      groupMode,
    } = options;
    const epics = helpers.getEpicItems(items).filter(epic => {
      const state = helpers.getStateLower(epic);
      if (!excludedStates.some(value => state.includes(value))) return true;
      if (!showCompletedEpics) return false;
      const changed = epic.fields['System.ChangedDate'];
      return !!changed && (nowMs - new Date(changed).getTime()) / 86400000 <= 180;
    });
    let filtered = epics;
    if (typFilter) filtered = filtered.filter(epic => String(epic.fields['Custom.Typ'] || '').toLowerCase().includes(typFilter));
    if (superFilter) filtered = filtered.filter(epic => String(epic.fields['Custom.SuperEpic'] || '').toLowerCase().includes(superFilter));
    if (targetAppsFilter && roadmapSelected) {
      filtered = filtered.filter(epic => {
        if (helpers.getWorkItemProject(epic, '') !== 'Roadmap') return true;
        const apps = String(epic.fields['Custom.Targetapps'] || '').toLowerCase().split(',').map(value => value.trim());
        return apps.includes(targetAppsFilter);
      });
    }
    const features = helpers.getFeatureItems(items).filter(item => !excludedStates.some(value => helpers.getStateLower(item).includes(value)));
    const stories = helpers.getStoryItems(items).filter(item => !excludedStates.some(value => helpers.getStateLower(item).includes(value)));
    const rows = helpers.buildGroupedRows(filtered, features, stories, { groupMode, includeStories: true });
    const typValues = [...new Set((items || []).map(item => item.fields['Custom.Typ']).filter(Boolean))].sort();
    const superValues = [...new Set((items || []).map(item => item.fields['Custom.SuperEpic']).filter(Boolean))].sort();
    return { epics, filtered, features, stories, rows, typValues, superValues };
  }

  global.DevOpsPrioriteringData = Object.freeze({ buildModel });
})(window);