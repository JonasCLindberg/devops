(function initializeDevOpsActivityHierarchy(global) {
  function belongsToEpic(item, epicIds, itemById, getParentId) {
    if (epicIds.has(Number(item?.id || 0))) return true;
    let parentId = Number(getParentId(item) || 0);
    for (let depth = 0; parentId && depth < 10; depth += 1) {
      if (epicIds.has(parentId)) return true;
      parentId = Number(getParentId(itemById.get(parentId)) || 0);
    }
    return false;
  }

  function visibleEpicHierarchy(options, helpers) {
    const {
      epics,
      features,
      stories,
      itemById,
      eventsByItemId,
      hideInactive,
      nowTs,
      rows,
      groupMode,
    } = options;
    const visibleEpics = hideInactive
      ? epics.filter(epic => helpers.hasRecentActivity(eventsByItemId.get(Number(epic.id)), nowTs))
      : epics;
    const visibleEpicIds = new Set(visibleEpics.map(epic => Number(epic.id)));
    const visibleFeatures = features.filter(feature => belongsToEpic(feature, visibleEpicIds, itemById, helpers.getParentId));
    const visibleRows = hideInactive
      ? helpers.buildGroupedRows(visibleEpics, visibleFeatures, stories, { groupMode, includeStories: true })
      : rows;
    return { visibleEpics, visibleFeatures, visibleRows };
  }

  function featureForWorkItemId(itemId, featureIds, itemById, getParentId) {
    let current = itemById.get(Number(itemId)) || null;
    for (let depth = 0; current && depth < 10; depth += 1) {
      const currentId = Number(current.id || 0);
      if (featureIds.has(currentId)) return currentId;
      current = itemById.get(Number(getParentId(current) || 0)) || null;
    }
    return null;
  }

  function gitParentId(item, getParentId) {
    const parentId = Number(getParentId(item) || 0);
    if (parentId) return parentId;
    const parentRelation = (item?.relations || []).find(relation => relation.rel === 'System.LinkTypes.Hierarchy-Reverse');
    return Number(String(parentRelation?.url || '').match(/\/workItems\/(\d+)(?:[/?#]|$)/i)?.[1] || 0);
  }

  global.DevOpsActivityHierarchy = Object.freeze({ belongsToEpic, visibleEpicHierarchy, featureForWorkItemId, gitParentId });
})(window);