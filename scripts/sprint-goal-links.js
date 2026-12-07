(function initializeDevOpsSprintGoalLinks(global) {
  // Tickets are linked to sprint goals with "System.LinkTypes.Related" relations; a ticket belongs
  // to at most one sprint goal (re-linking removes its other goal relations).
  const RELATED = 'system.linktypes.related';

  function relationTargetId(relUrl) {
    const m = String(relUrl || '').match(/\/workitems\/(\d+)(?:$|\?|\/)/i);
    return m ? Number(m[1]) : null;
  }

  const isRelated = relation => String(relation.rel || '').toLowerCase() === RELATED;

  // Sprint goal ids a ticket's relations point to (any relation type containing "related").
  function linkedGoalIds(relations, sprintGoalIds) {
    const ids = new Set();
    (relations || []).forEach(r => {
      if (!String(r.rel || '').toLowerCase().includes('related')) return;
      const targetId = relationTargetId(r.url);
      if (!!targetId && sprintGoalIds.has(targetId)) ids.add(targetId);
    });
    return ids;
  }

  function sameIdSet(a, b) {
    return a.size === b.size && [...a].every(id => b.has(id));
  }

  // Before linking: is there already a Related relation whose URL ends with the goal id?
  function hasRelatedUrlTo(relations, goalId) {
    return (relations || []).some(r => isRelated(r) && String(r.url || '').toLowerCase().endsWith(`/workitems/${goalId}`));
  }

  // After linking: did Azure DevOps persist a Related relation to the goal?
  function hasRelatedLinkTo(relations, goalId) {
    return (relations || []).some(r => isRelated(r) && relationTargetId(r.url) === goalId);
  }

  // Patch that removes the ticket's existing sprint-goal relations (highest index first) and adds
  // a Related relation to the new goal. replacedCount > 0 means the ticket moved between goals.
  function relinkPatch(relations, sprintGoalIds, relationUrl) {
    const indexes = [];
    (relations || []).forEach((r, idx) => {
      if (!isRelated(r)) return;
      const targetId = relationTargetId(r.url);
      if (targetId && sprintGoalIds.has(targetId)) indexes.push(idx);
    });
    const ops = indexes.sort((a, b) => b - a).map(idx => ({ op: 'remove', path: `/relations/${idx}` }));
    ops.push({ op: 'add', path: '/relations/-', value: { rel: 'System.LinkTypes.Related', url: relationUrl } });
    return { ops, replacedCount: indexes.length };
  }

  const LINKED_TYPE_ORDER = Object.freeze({ epic: 1, feature: 2, 'user story': 3 });

  // Epics, features and stories linked to a goal, ordered by type then title.
  function linkedTicketItems(linkMap, items, goalId) {
    const typeOf = item => String(item.fields['System.WorkItemType'] || '').toLowerCase().trim();
    const out = [];
    for (const [ticketId, goalIds] of linkMap.entries()) {
      if (!goalIds || !goalIds.has(goalId)) continue;
      const item = items.find(i => i.id === ticketId);
      if (!item || !Object.prototype.hasOwnProperty.call(LINKED_TYPE_ORDER, typeOf(item))) continue;
      out.push(item);
    }
    return out.sort((a, b) => {
      const oa = LINKED_TYPE_ORDER[typeOf(a)] || 99;
      const ob = LINKED_TYPE_ORDER[typeOf(b)] || 99;
      if (oa !== ob) return oa - ob;
      return String(a.fields['System.Title'] || '').localeCompare(String(b.fields['System.Title'] || ''), 'sv-SE', { numeric: true, sensitivity: 'base' });
    });
  }

  // Ticket id carried by a drag: "sprintLinkTicketId", else "text/plain" as "sprint-link-ticket:<id>".
  function linkTicketIdFromTransfer(getData) {
    const fromKey = Number(getData('sprintLinkTicketId') || 0);
    if (fromKey) return fromKey;
    const match = String(getData('text/plain') || '').trim().match(/^sprint-link-ticket:(\d+)$/i);
    return match ? Number(match[1]) : null;
  }

  // Root iterations tried (in order) when an epic is taken out of the focus sprint.
  function rootIterationCandidates(project) {
    return [project, `${project}\\Backlog`, `${project}\\Iteration`];
  }

  global.DevOpsSprintGoalLinks = Object.freeze({
    relationTargetId,
    linkedGoalIds,
    sameIdSet,
    hasRelatedUrlTo,
    hasRelatedLinkTo,
    relinkPatch,
    linkedTicketItems,
    linkTicketIdFromTransfer,
    rootIterationCandidates,
  });
})(window);
