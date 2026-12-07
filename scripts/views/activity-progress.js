(function initializeDevOpsActivityProgress(global) {
  function childrenByParent(items, getParentId) {
    const children = new Map();
    (items || []).forEach(item => {
      const parentId = Number(getParentId(item) || 0);
      if (!parentId) return;
      if (!children.has(parentId)) children.set(parentId, []);
      children.get(parentId).push(item);
    });
    return children;
  }

  function sortedHistory(revisions, readRevisionFieldValue) {
    return (revisions || []).map((revision, index) => {
      const state = String(readRevisionFieldValue(revision?.fields?.['System.State']) || '').trim();
      const changedAt = String(
        revision?.revisedDate
        || readRevisionFieldValue(revision?.fields?.['System.ChangedDate'])
        || revision?.changedDate
        || ''
      ).trim();
      const ts = Date.parse(changedAt);
      if (!state || !Number.isFinite(ts)) return null;
      const revisionNumber = Number(revision?.rev || revision?.revisionNumber || 0);
      return { state, ts, revisionNumber, index };
    }).filter(Boolean).sort((a, b) => {
      if (a.ts !== b.ts) return a.ts - b.ts;
      if (a.revisionNumber !== b.revisionNumber) return a.revisionNumber - b.revisionNumber;
      return a.index - b.index;
    });
  }

  function descendants(root, children, getItemId, acceptItem) {
    const rootId = Number(getItemId(root) || 0);
    const seen = new Set([rootId]);
    const queue = [...(children.get(rootId) || [])];
    const accepted = [];
    while (queue.length) {
      const item = queue.shift();
      const itemId = Number(getItemId(item) || 0);
      if (!itemId || seen.has(itemId)) continue;
      seen.add(itemId);
      if (acceptItem(item)) accepted.push(item);
      queue.push(...(children.get(itemId) || []));
    }
    return accepted;
  }

  function buildCompletionByItemId(roots, weeks, revisionResults, items, rangeEndTs, helpers, nowTs = Date.now()) {
    const { getParentId, readRevisionFieldValue, includeTicket, isDoneState } = helpers;
    const children = childrenByParent(items, getParentId);
    const historyByItemId = new Map();
    (revisionResults || []).forEach(result => {
      historyByItemId.set(Number(result.item?.id || 0), sortedHistory(result.revisions, readRevisionFieldValue));
    });

    const completionByItemId = new Map();
    (roots || []).forEach(root => {
      const tickets = descendants(root, children, item => item?.id, includeTicket);
      completionByItemId.set(Number(root.id), weeks.map(week => {
        const asOfTs = Math.min(week.endTs - 1, rangeEndTs, nowTs);
        let done = 0;
        tickets.forEach(item => {
          const history = historyByItemId.get(Number(item.id)) || [];
          let state = '';
          for (const point of history) {
            if (point.ts > asOfTs) break;
            state = point.state;
          }
          if (isDoneState(state)) done += 1;
        });
        const total = tickets.length;
        return { total, done, percent: total ? Math.round((done / total) * 100) : 0 };
      }));
    });
    return completionByItemId;
  }

  function buildStoryCompletionByEpicId(epics, items, helpers) {
    const { getParentId, isStory, getState, isDoneState } = helpers;
    const children = childrenByParent(items, getParentId);
    const completionByEpicId = new Map();
    (epics || []).forEach(epic => {
      let total = isStory(epic) ? 1 : 0;
      let done = total && isDoneState(getState(epic)) ? 1 : 0;
      descendants(epic, children, item => item?.id, isStory).forEach(story => {
        total += 1;
        if (isDoneState(getState(story))) done += 1;
      });
      completionByEpicId.set(Number(epic.id), { total, done });
    });
    return completionByEpicId;
  }

  global.DevOpsActivityProgress = Object.freeze({ buildCompletionByItemId, buildStoryCompletionByEpicId });
})(window);