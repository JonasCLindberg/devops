(function initializeDevOpsBacklogFilter(global) {
  const domain = global.DevOpsDomain;
  const DAY_MS = 1000 * 60 * 60 * 24;
  const COMPLETED_EPIC_MAX_AGE_DAYS = 180;
  const AFFARSOM_FIELD = 'Custom.bc7657eb-88c5-4322-947f-73e86a65dc14';

  // Only Epics, Features and User Stories are listed in the backlog (no Task, Bug, Sprint Goal, ...).
  const BACKLOG_TYPES = Object.freeze(['Epic', 'Feature', 'User Story']);

  const COMPLETED_STATES = Object.freeze(['completed', 'done', 'resolved', 'closed', 'ready for prod', 'released', 'deployed', 'finished', 'cancelled', 'canceled', 'removed', 'archived', 'won\'t fix']);
  const ACTIVE_PATTERNS = Object.freeze(['new', 'to do', 'todo', 'active', 'in progress', 'in development', 'in review', 'committed', 'open', 'pending', 'doing', 'waiting', 'proposed', 'ready to start', 'assigned']);

  // A state is treated as completed when it matches a completed state, or when it is
  // non-empty and matches no known active pattern (unknown custom states count as done).
  function isCompletedState(stateLower) {
    const isCompleted = COMPLETED_STATES.some(m => stateLower.includes(m));
    const isKnownActive = ACTIVE_PATTERNS.some(m => stateLower.includes(m));
    return isCompleted || (stateLower !== '' && !isKnownActive);
  }

  function splitTags(value) {
    return String(value || '').split(';').map(t => t.trim().toLowerCase()).filter(Boolean);
  }

  function sprintMatches(iterationPath, query) {
    const path = iterationPath || '';
    const sprintLabel = (path.split('\\').filter(Boolean).pop() || path || '').toLowerCase();
    return sprintLabel.includes(query) || path.toLowerCase().includes(query);
  }

  // Exact (lower-cased) match; an empty field never matches.
  function equalsFilter(value, filter) {
    const normalized = String(value || '').toLowerCase();
    return !!normalized && normalized === filter;
  }

  function containsFilter(value, filter) {
    return String(value || '').toLowerCase().includes(filter);
  }

  function passesStatusFilter(item, stateLower, options, nowMs) {
    const type = item.fields['System.WorkItemType'];
    if (isCompletedState(stateLower)) {
      // Completed items are only shown as Epics changed within the last 180 days, when enabled.
      if (!options.showCompletedEpics || type !== 'Epic') return false;
      const changed = item.fields['System.ChangedDate'];
      if (!changed) return false;
      // Written as "not older than" so an unparseable date (NaN) still shows the epic.
      return !((nowMs - new Date(changed).getTime()) / DAY_MS > COMPLETED_EPIC_MAX_AGE_DAYS);
    }
    // Non-completed: must match at least one selected status (empty selection matches nothing).
    return [...options.selectedStatuses].some(key => {
      const statusFilter = options.statusFilters.find(s => s.key === key);
      return statusFilter && statusFilter.match.some(m => stateLower.includes(m));
    });
  }

  function passesColumnFilters(item, stateLower, columnFilters, context) {
    const f = item.fields;
    const type = f['System.WorkItemType'];
    const { helpers, priorityField, childTagsByParent } = context;

    if (columnFilters.typ && type.toLowerCase() !== columnFilters.typ) return false;
    if (columnFilters.status && !stateLower.includes(columnFilters.status)) return false;
    if (columnFilters.sprint && !sprintMatches(f['System.IterationPath'], columnFilters.sprint)) return false;
    if (columnFilters.valuearea && !containsFilter(f[AFFARSOM_FIELD], columnFilters.valuearea)) return false;
    // Epics have no priority level, so the priority filter never hides them.
    if (columnFilters.priority && type !== 'Epic' && !equalsFilter(f[priorityField], columnFilters.priority)) return false;
    if (columnFilters.customtyp && !equalsFilter(f['Custom.Typ'], columnFilters.customtyp)) return false;
    if (columnFilters.tshirt && !equalsFilter(f['Custom.Tshirt'], columnFilters.tshirt)) return false;
    if (columnFilters.roadmap && !equalsFilter(helpers.normalizeRoadmapValue(f['Custom.Roadmap'], ''), columnFilters.roadmap)) return false;
    if (columnFilters.milestone && !containsFilter(f['Custom.Milestone'], columnFilters.milestone)) return false;
    if (columnFilters.superepic && !equalsFilter(f['Custom.SuperEpic'], columnFilters.superepic)) return false;
    if (columnFilters.maconomy && !containsFilter(f['Custom.Maconomy'], columnFilters.maconomy)) return false;
    // Target apps only exist in the Roadmap project; other projects are not filtered.
    if (columnFilters.targetapps && helpers.workItemProject(item, '') === 'Roadmap'
      && String(f['Custom.Targetapps'] || '').toLowerCase() !== columnFilters.targetapps) return false;
    if (columnFilters.tags && type !== 'Epic') {
      // Epics always pass (section headers); Features also pass when a child has the tag.
      const hasTag = splitTags(f['System.Tags']).includes(columnFilters.tags);
      const childHasTag = type === 'Feature' && !!childTagsByParent.get(item.id)?.has(columnFilters.tags);
      if (!hasTag && !childHasTag) return false;
    }
    if (columnFilters.app && !containsFilter(helpers.workItemProject(item, ''), columnFilters.app)) return false;
    if (columnFilters.title && !containsFilter(f['System.Title'], columnFilters.title)) return false;
    return true;
  }

  function buildChildTagsByParent(items) {
    const map = new Map();
    (items || []).forEach(child => {
      const parentId = child.fields['System.Parent'];
      if (parentId == null) return;
      if (!map.has(parentId)) map.set(parentId, new Set());
      splitTags(child.fields['System.Tags']).forEach(tag => map.get(parentId).add(tag));
    });
    return map;
  }

  // options: { search, onlyOrphans, showCompletedEpics, selectedStatuses (Set), statusFilters,
  //            columnFilters (lower-cased values), priorityField, nowMs }
  // helpers: { normalizeRoadmapValue, workItemProject }
  function filterItems(items, options, helpers) {
    const allItems = items || [];
    const search = String(options.search || '').toLowerCase();
    const columnFilters = options.columnFilters || {};
    const nowMs = options.nowMs ?? Date.now();
    const allItemIds = new Set(allItems.map(i => i.id));
    const context = {
      helpers,
      priorityField: options.priorityField,
      childTagsByParent: columnFilters.tags ? buildChildTagsByParent(allItems) : new Map(),
    };

    return allItems.filter(item => {
      const f = item.fields;
      const type = f['System.WorkItemType'];
      if (!BACKLOG_TYPES.includes(type)) return false;
      const stateLower = domain.workItemStateLower(item);

      // Orphans: non-Epic items without a parent among the loaded items.
      if (options.onlyOrphans) {
        if (type === 'Epic') return false;
        const parentId = f['System.Parent'];
        if (parentId && allItemIds.has(parentId)) return false;
      }

      if (!passesStatusFilter(item, stateLower, options, nowMs)) return false;
      // Completed epics that pass the status filter skip column filters and search.
      if (isCompletedState(stateLower)) return true;

      if (!passesColumnFilters(item, stateLower, columnFilters, context)) return false;

      if (!search) return true;
      return String(f['System.Title'] || '').toLowerCase().includes(search) || String(item.id).includes(search);
    });
  }

  global.DevOpsBacklogFilter = Object.freeze({
    BACKLOG_TYPES,
    COMPLETED_STATES,
    ACTIVE_PATTERNS,
    isCompletedState,
    filterItems,
  });
})(window);
