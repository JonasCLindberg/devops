(function initializeDevOpsInfoTemplateData(global) {
  function normalizeType(value) {
    const raw = String(value || '').trim().toLowerCase();
    if (raw === 'debrief') return 'Debrief';
    if (raw === 'scope') return 'Scope';
    if (raw === 'plan') return 'Plan';
    return '';
  }

  function typeFromTabIndex(index) {
    if (Number(index) === 0) return 'Debrief';
    if (Number(index) === 1) return 'Scope';
    if (Number(index) === 2) return 'Plan';
    return 'Debrief';
  }

  function pageSelectorForType(infoType) {
    const normalized = normalizeType(infoType) || 'Debrief';
    if (normalized === 'Scope') return '#page-1';
    if (normalized === 'Plan') return '#page-2';
    return '#page-0';
  }

  function rebuildParentMaps(items, helpers) {
    const byParent = new Map();
    const byParentType = new Map();
    (items || []).forEach(item => {
      const parentId = Number(helpers.getParentId(item) || 0);
      if (!parentId) return;

      const infoType = normalizeType(helpers.getInfoType(item)) || 'Debrief';
      const previous = byParent.get(parentId);
      if (!previous || helpers.changedTime(item) >= helpers.changedTime(previous)) {
        byParent.set(parentId, item);
      }

      const key = `${parentId}|${infoType}`;
      const previousType = byParentType.get(key);
      if (!previousType || helpers.changedTime(item) >= helpers.changedTime(previousType)) {
        byParentType.set(key, item);
      }
    });
    return { byParent, byParentType };
  }

  function findChildByParent(parentId, infoType, maps, allInfoItems, helpers) {
    const pid = Number(parentId || 0);
    if (!pid) return null;
    const normalizedType = normalizeType(infoType);
    if (normalizedType) {
      const key = `${pid}|${normalizedType}`;
      const mapped = maps.byParentType.get(key);
      if (mapped) return mapped;
      return (allInfoItems || []).find(item => {
        const parentIdValue = Number(helpers.getParentId(item) || 0);
        return parentIdValue === pid && normalizeType(helpers.getInfoType(item)) === normalizedType;
      }) || null;
    }
    return maps.byParent.get(pid) || (allInfoItems || []).find(item => Number(helpers.getParentId(item) || 0) === pid) || null;
  }

  function buildUpdateOperations(templateHtml, infoType) {
    const normalizedType = normalizeType(infoType) || 'Debrief';
    return [
      { op: 'add', path: '/fields/System.Description', value: templateHtml },
      { op: 'add', path: '/fields/Custom.InfoType', value: normalizedType },
    ];
  }

  function buildCreateOperations(parentItem, project, templateHtml, infoType) {
    const normalizedType = normalizeType(infoType) || 'Debrief';
    const parentTitle = String(parentItem?.fields?.['System.Title'] || '').trim() || `#${parentItem?.id || ''}`;
    const parentUrl = `https://dev.azure.com/BDO-Sweden/_apis/wit/workItems/${parentItem.id}`;
    return [
      { op: 'add', path: '/fields/System.Title', value: `Info ${normalizedType} - ${parentTitle}` },
      { op: 'add', path: '/fields/System.Description', value: templateHtml },
      { op: 'add', path: '/fields/Custom.InfoType', value: normalizedType },
      { op: 'add', path: '/relations/-', value: { rel: 'System.LinkTypes.Hierarchy-Reverse', url: parentUrl } },
    ];
  }

  global.DevOpsInfoTemplateData = Object.freeze({
    normalizeType,
    typeFromTabIndex,
    pageSelectorForType,
    rebuildParentMaps,
    findChildByParent,
    buildUpdateOperations,
    buildCreateOperations,
  });
})(window);
