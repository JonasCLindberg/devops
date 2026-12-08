(function initializeDevOpsBacklogData(global) {
  function visibleEpics(filteredItems, isWorkItemType, epicType) {
    return (filteredItems || []).filter(item => isWorkItemType(item, epicType));
  }

  function buildParentTotals(items, helpers) {
    const effortSumByParent = {};
    const remainingSumByParent = {};
    (items || []).forEach(item => {
      const parentId = helpers.getParentId(item);
      if (!parentId) return;
      const effort = helpers.getEffort(item);
      if (effort != null && !isNaN(Number(effort))) {
        effortSumByParent[parentId] = (effortSumByParent[parentId] || 0) + Number(effort);
      }
      const remaining = helpers.getRemaining(item);
      if (remaining != null && !isNaN(Number(remaining))) {
        remainingSumByParent[parentId] = (remainingSumByParent[parentId] || 0) + Number(remaining);
      }
    });
    return { effortSumByParent, remainingSumByParent };
  }

  function buildVisibleGroupTotals(sortedRows, parentTotals, groupMode, helpers) {
    const effortByProject = {};
    const remainingByProject = {};
    const effortSumByParent = parentTotals?.effortSumByParent || {};
    const remainingSumByParent = parentTotals?.remainingSumByParent || {};
    (sortedRows || []).forEach(({ item, rowClass }) => {
      if (!item || rowClass === 'project-row' || rowClass === 'separator-row') return;
      if (item.fields?.['System.WorkItemType'] !== 'Epic') return;
      let groupKey;
      if (groupMode === 'ao') groupKey = item.fields['Custom.bc7657eb-88c5-4322-947f-73e86a65dc14'] || '–';
      else if (groupMode === 'roadmap') groupKey = helpers.roadmapValue(item, '–');
      else if (groupMode === 'maconomy') groupKey = item.fields['Custom.Maconomy'] || '–';
      else groupKey = helpers.workItemProject(item, '');
      const ownEffort = helpers.getEffort(item);
      const epicEffort = ownEffort != null && ownEffort !== '' ? Number(ownEffort) : (effortSumByParent[item.id] ?? 0);
      effortByProject[groupKey] = (effortByProject[groupKey] || 0) + epicEffort;
      const ownRemaining = helpers.getRemaining(item);
      const epicRemaining = ownRemaining != null && ownRemaining !== '' ? Number(ownRemaining) : (remainingSumByParent[item.id] ?? 0);
      if (epicRemaining > 0) remainingByProject[groupKey] = (remainingByProject[groupKey] || 0) + epicRemaining;
    });
    return { effortByProject, remainingByProject };
  }

  function buildTableModel(filteredItems, allItems, groupMode, helpers) {
    const parentTotals = buildParentTotals(allItems, {
      getParentId: helpers.getParentId,
      getEffort: helpers.getEffort,
      getRemaining: helpers.getRemaining,
    });
    const sortedRows = helpers.sortRows(filteredItems);
    const visibleEpics = (filteredItems || []).filter(helpers.isEpic);
    const groupTotals = buildVisibleGroupTotals(sortedRows, parentTotals, groupMode, helpers);
    return { parentTotals, sortedRows, visibleEpics, ...groupTotals };
  }

  global.DevOpsBacklogData = Object.freeze({ visibleEpics, buildParentTotals, buildVisibleGroupTotals, buildTableModel });
})(window);