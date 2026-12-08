(function initializeDevOpsSprintMovePlan(global) {
  // Ordering and move planning for sprint goals. StackRank decides the order within an iteration
  // (lower = higher up); new ranks go midway between neighbours and the iteration is rebalanced
  // to 1000, 2000, ... when the gap gets too small.
  const STACK_RANK = 'Microsoft.VSTS.Common.StackRank';
  const EPSILON = 0.000001;
  const RANK_STEP = 1000;

  function rankValue(item) {
    if (!item) return null;
    const n = Number(item.fields[STACK_RANK]);
    return Number.isFinite(n) ? n : null;
  }

  // Ranked items first (ascending), then unranked items by id.
  function sortByRank(a, b) {
    const ra = rankValue(a);
    const rb = rankValue(b);
    if (ra == null && rb == null) return (a.id || 0) - (b.id || 0);
    if (ra == null) return 1;
    if (rb == null) return -1;
    return ra - rb;
  }

  function computeNewRank(prevRank, nextRank) {
    if (prevRank != null && nextRank != null) {
      if (nextRank <= prevRank) return prevRank + 0.1;
      return prevRank + (nextRank - prevRank) / 2;
    }
    if (prevRank != null) return prevRank + RANK_STEP;
    if (nextRank != null) return nextRank - RANK_STEP;
    return RANK_STEP;
  }

  function rankNeedsRebalance(prevRank, nextRank, newRank) {
    const rankGapTooSmall = prevRank != null && nextRank != null && Math.abs(nextRank - prevRank) < EPSILON;
    const rankTooClose = (prevRank != null && Math.abs(newRank - prevRank) < EPSILON)
      || (nextRank != null && Math.abs(nextRank - newRank) < EPSILON)
      || !Number.isFinite(newRank);
    return rankGapTooSmall || rankTooClose;
  }

  // Rank between the neighbours at the drop position (before beforeItemId, else last).
  function rankAtPosition(targetItems, beforeItemId) {
    let insertIndex = targetItems.length;
    if (beforeItemId != null) {
      const idx = targetItems.findIndex(i => i.id === beforeItemId);
      if (idx >= 0) insertIndex = idx;
    }
    const prevRank = rankValue(insertIndex > 0 ? targetItems[insertIndex - 1] : null);
    const nextRank = rankValue(insertIndex < targetItems.length ? targetItems[insertIndex] : null);
    const newRank = computeNewRank(prevRank, nextRank);
    return { prevRank, nextRank, newRank, needsRebalance: rankNeedsRebalance(prevRank, nextRank, newRank) };
  }

  // Ranks to write when rebalancing (already sorted) goals: [{ item, rank }] for changed ranks only.
  function rebalancePlan(sortedGoals) {
    return sortedGoals
      .map((item, idx) => ({ item, rank: (idx + 1) * RANK_STEP }))
      .filter(({ item, rank }) => {
        const current = rankValue(item);
        return !(current != null && Math.abs(current - rank) < EPSILON);
      });
  }

  // Where a goal is dropped. Backlog and "Ej satt" columns mean "no iteration" (normalizedPath '').
  // The target project comes from the column, the path's first segment, or the source project.
  function moveTarget(rawTargetPath, sourceProject, helpers) {
    const raw = String(rawTargetPath || '').trim();
    const meta = helpers.columnMeta(raw);
    const targetProject = String(
      meta?.project || (raw && !raw.startsWith('__') ? raw.split('\\')[0] : '') || sourceProject || ''
    ).trim();
    const isBacklog = raw === '__unscheduled__' || helpers.isBacklogPathKey(raw);
    const normalizedPath = isBacklog ? '' : raw;
    return {
      rawPath: raw,
      targetProject,
      normalizedPath,
      identity: normalizedPath ? helpers.pathIdentity(normalizedPath) : '',
      crossProject: !!targetProject && targetProject !== sourceProject,
    };
  }

  function planMove(item, rawTargetPath, beforeItemId, goals, helpers) {
    const project = helpers.getProject(item, '');
    const currentPath = String(item.fields['System.IterationPath'] || '').trim();
    const target = moveTarget(rawTargetPath, project, helpers);
    const currentIdentity = currentPath ? helpers.pathIdentity(currentPath) : '';
    const targetGoals = goalsInTarget(goals, item.id, target, helpers);
    const rank = rankAtPosition(targetGoals, beforeItemId);
    const isSameIteration = currentIdentity === target.identity;
    const isSameRank = rankValue(item) === rank.newRank;
    return {
      project,
      currentPath,
      currentIdentity,
      target,
      targetGoals,
      newRank: rank.newRank,
      needsRebalance: rank.needsRebalance,
      isSameIteration,
      isSameRank,
      shouldSkip: isSameIteration && isSameRank,
    };
  }

  function planDropBeforeCard(targetCard, beforeItemId, draggedItemId, isSprintGoal) {
    if (!targetCard || !isSprintGoal(targetCard)) return null;
    if (!draggedItemId || draggedItemId === beforeItemId) return null;
    return {
      itemId: draggedItemId,
      beforeItemId,
      targetPath: String(targetCard.fields['System.IterationPath'] || '').trim() || '__unscheduled__',
    };
  }

  // Goals already in the target column (excluding the moved one), sorted by rank. For a backlog
  // target: goals without an iteration-like path in the target project.
  function goalsInTarget(goals, movedId, target, helpers) {
    return goals
      .filter(goal => goal.id !== movedId)
      .filter(goal => {
        const path = String(goal.fields['System.IterationPath'] || '').trim();
        if (!target.identity) {
          if (path && helpers.isIterationLikePath(path)) return false;
          return !target.targetProject || helpers.getProject(goal, '') === target.targetProject;
        }
        return path && helpers.pathIdentity(path) === target.identity;
      })
      .sort(sortByRank);
  }

  // Goals in the iteration with the given path ('' = goals without iteration), sorted by rank.
  function goalsInIteration(goals, pathKey, pathIdentity) {
    const path = String(pathKey || '').trim();
    const identity = path ? pathIdentity(path) : '';
    return goals
      .filter(goal => {
        const p = String(goal.fields['System.IterationPath'] || '').trim();
        if (!identity) return !p;
        return p && pathIdentity(p) === identity;
      })
      .sort(sortByRank);
  }

  // Last-resort paths from the iteration API: exact path matches first, then same leaf name.
  function liveFallbackCandidates(apiPaths, normalizedPath) {
    const leaf = (normalizedPath.split('\\').pop() || '').trim().toLowerCase();
    const live = [
      ...apiPaths.filter(p => String(p || '').trim().toLowerCase() === normalizedPath.toLowerCase()),
      ...apiPaths.filter(p => (String(p || '').split('\\').pop() || '').trim().toLowerCase() === leaf),
    ];
    return { live, unique: [...new Set(live.map(x => String(x || '').trim()).filter(Boolean))] };
  }

  // Project root iteration used when an iteration cannot be removed (backlog moves).
  function rootIterationPath(project, currentPath) {
    return String(project || currentPath.split('\\')[0] || '').trim();
  }

  function rankOp(rank) {
    return { op: 'add', path: `/fields/${STACK_RANK}`, value: rank };
  }

  global.DevOpsSprintMovePlan = Object.freeze({
    STACK_RANK,
    rankValue,
    sortByRank,
    computeNewRank,
    rankNeedsRebalance,
    rankAtPosition,
    rebalancePlan,
    moveTarget,
    goalsInTarget,
    goalsInIteration,
    liveFallbackCandidates,
    rootIterationPath,
    rankOp,
    planMove,
    planDropBeforeCard,
  });
})(window);
