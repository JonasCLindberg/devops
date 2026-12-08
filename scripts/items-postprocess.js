(function initializeDevOpsItemsPostprocess(global) {
  const INCLUDED_EXCLUDED_STATE_TYPES = new Set(['epic', 'feature', 'user story', 'bug', 'task', 'sprint goal']);

  function filterAndNormalize(items, excludedStates, helpers) {
    const filteredItems = (items || []).filter(item => {
      const state = helpers.workItemStateLower(item);
      if (state.includes('removed')) return false;
      const isExcluded = excludedStates.some(excludedState => state.includes(excludedState));
      if (!isExcluded) return true;
      const type = (item.fields['System.WorkItemType'] || '').toLowerCase().trim();
      return INCLUDED_EXCLUDED_STATE_TYPES.has(type);
    });
    helpers.normalizeRoadmapValuesOnItems(filteredItems);
    return filteredItems;
  }

  function buildLookupMaps(items, fetchedParents, helpers) {
    const epicMap = {};
    const featureMap = {};
    const addItem = (target, item) => {
      const project = helpers.workItemProject(item, '');
      target[item.id] = {
        title: item.fields['System.Title'] || `#${item.id}`,
        url: helpers.workItemUrl(item.id, project),
      };
    };

    (fetchedParents || []).forEach(item => {
      addItem(helpers.isFeature(item) ? featureMap : epicMap, item);
    });
    helpers.getEpicItems(items).forEach(item => addItem(epicMap, item));
    helpers.getFeatureItems(items).forEach(item => addItem(featureMap, item));
    return { epicMap, featureMap };
  }

  function collectTags(items) {
    return [...new Set(
      (items || []).flatMap(item => (item.fields['System.Tags'] || '').split(';').map(tag => tag.trim()).filter(Boolean))
    )].sort((a, b) => a.localeCompare(b));
  }

  function detectPriorityField(items, candidates) {
    for (const item of items || []) {
      for (const candidate of candidates) {
        if (item.fields[candidate] != null) return candidate;
      }
    }
    return candidates[0];
  }

  global.DevOpsItemsPostprocess = Object.freeze({ filterAndNormalize, buildLookupMaps, collectTags, detectPriorityField });
})(window);