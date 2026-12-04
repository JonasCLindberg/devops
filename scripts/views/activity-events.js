(function initializeDevOpsActivityEvents(global) {
  function aggregateEvents(revisionResults, items, getParentId, getTransitions) {
    const eventsByItemId = new Map();
    const itemById = new Map((items || []).map(item => [Number(item?.id || 0), item]));
    (revisionResults || []).forEach(result => {
      const sourceItemId = Number(result.item?.id || 0);
      const events = getTransitions(result.revisions).map(event => ({
        ...event,
        sourceItemId,
      }));
      if (!events.length) return;
      let current = result.item;
      for (let depth = 0; current && depth < 10; depth += 1) {
        const currentId = Number(current.id || 0);
        if (!eventsByItemId.has(currentId)) eventsByItemId.set(currentId, []);
        eventsByItemId.get(currentId).push(...events);
        current = itemById.get(Number(getParentId(current) || 0));
      }
    });
    return eventsByItemId;
  }

  function hasRecentActivity(events, nowTs) {
    const latestTs = (events || []).filter(event => event.isQualifying)
      .reduce((latest, event) => Math.max(latest, event.ts), 0);
    return latestTs > 0 && nowTs - latestTs < 14 * 86400000;
  }

  global.DevOpsActivityEvents = Object.freeze({ aggregateEvents, hasRecentActivity });
})(window);