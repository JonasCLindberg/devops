(function initializeDevOpsEstimationData(global) {
  function buildModel(items, options, helpers) {
    const {
      showCompletedEpics,
      excludedStates,
      targetappsFilter,
      typFilter,
      superFilter,
      roadmapSelected,
      groupMode,
      nowTs,
    } = options;
    const epics = helpers.getEpicItems(items).filter(item => {
      const state = helpers.workItemStateLower(item);
      const isCompleted = excludedStates.some(excludedState => state.includes(excludedState));
      if (!isCompleted) return true;
      if (!showCompletedEpics) return false;
      const changed = item?.fields?.['System.ChangedDate'];
      if (!changed) return false;
      return (nowTs - new Date(changed).getTime()) / 86400000 <= 180;
    });
    const features = helpers.getFeatureItems(items).filter(item => !excludedStates.some(state => helpers.workItemStateLower(item).includes(state)));
    const stories = helpers.getStoryItems(items).filter(item => !excludedStates.some(state => helpers.workItemStateLower(item).includes(state)));
    const matchingEpics = epics.filter(epic => (!typFilter || String(epic.fields['Custom.Typ'] || '').toLowerCase().includes(typFilter))
      && (!superFilter || String(epic.fields['Custom.SuperEpic'] || '').toLowerCase().includes(superFilter)));
    const visibleEpics = targetappsFilter && roadmapSelected
      ? matchingEpics.filter(epic => {
        if (helpers.workItemProject(epic, '') !== 'Roadmap') return true;
        return (epic.fields['Custom.Targetapps'] || '').toLowerCase().split(',').map(value => value.trim()).includes(targetappsFilter);
      })
      : matchingEpics;
    const rows = helpers.buildGroupedRows(visibleEpics, features, stories, { groupMode, includeStories: true });
    const targetAppsOptions = [...new Set(helpers.getEpicItems(items)
      .filter(item => helpers.workItemProject(item, '') === 'Roadmap')
      .flatMap(item => (item.fields['Custom.Targetapps'] || '').split(',').map(value => value.trim()))
      .filter(Boolean))].sort();
    return {
      epics: visibleEpics,
      features,
      stories,
      rows,
      allExpanded: visibleEpics.length > 0 && visibleEpics.every(epic => helpers.isEpicExpanded(epic.id)),
      targetAppsOptions,
    };
  }

  global.DevOpsEstimationData = Object.freeze({ buildModel });
})(window);