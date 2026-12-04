(function initializeDevOpsKanbanOrdering(global) {
  function rankValue(item) {
    const stack = Number(item?.fields?.['Microsoft.VSTS.Common.StackRank']);
    if (Number.isFinite(stack)) return stack;
    const backlog = Number(item?.fields?.['Microsoft.VSTS.Common.BacklogPriority']);
    if (Number.isFinite(backlog)) return backlog;
    return Number.POSITIVE_INFINITY;
  }

  function sortByRank(first, second) {
    const firstRank = rankValue(first);
    const secondRank = rankValue(second);
    if (firstRank !== secondRank) return firstRank - secondRank;
    const firstTitle = String(first?.fields?.['System.Title'] || '');
    const secondTitle = String(second?.fields?.['System.Title'] || '');
    const titleOrder = firstTitle.localeCompare(secondTitle, 'sv-SE', { numeric: true, sensitivity: 'base' });
    if (titleOrder !== 0) return titleOrder;
    return Number(first?.id || 0) - Number(second?.id || 0);
  }

  function distributeGroupRanks(previousRank, nextRank, count) {
    const total = Number(count || 0);
    if (!Number.isFinite(total) || total <= 0) return [];
    if (Number.isFinite(previousRank) && Number.isFinite(nextRank) && nextRank > previousRank) {
      const step = (nextRank - previousRank) / (total + 1);
      return Array.from({ length: total }, (_, index) => previousRank + (step * (index + 1)));
    }
    if (Number.isFinite(previousRank)) {
      return Array.from({ length: total }, (_, index) => previousRank + ((index + 1) * 1000));
    }
    if (Number.isFinite(nextRank)) {
      return Array.from({ length: total }, (_, index) => nextRank - ((total - index) * 1000));
    }
    return Array.from({ length: total }, (_, index) => (index + 1) * 1000);
  }

  global.DevOpsKanbanOrdering = Object.freeze({ rankValue, sortByRank, distributeGroupRanks });
})(window);