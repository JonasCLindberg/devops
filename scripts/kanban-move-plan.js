(function initializeDevOpsKanbanMovePlan(global) {
  const ITERATION_PATH = '/fields/System.IterationPath';
  const STATE_PATH = '/fields/System.State';
  const STACK_RANK_PATH = '/fields/Microsoft.VSTS.Common.StackRank';

  // Cards to move: the whole selection when the dragged card is part of it, otherwise just the
  // dragged card; without a dragged card, the selection.
  function movingIds(draggedId, selectedIds) {
    const dragged = Number(draggedId);
    const selected = new Set(selectedIds || []);
    const ids = dragged > 0 && selected.has(dragged)
      ? [...selected]
      : (dragged > 0 ? [dragged] : [...selected]);
    return [...new Set(ids.filter(id => Number(id) > 0))];
  }

  function uniquePaths(paths) {
    return [...new Set((paths || []).map(path => String(path || '').trim()).filter(Boolean))];
  }

  // Error message when some items are not in the target sprint's project, else ''.
  function projectMismatchError(items, targetProject, getProject) {
    const incompatible = (items || []).filter(item => String(getProject(item, '') || '').trim() !== targetProject);
    if (!incompatible.length) return '';
    const sample = incompatible.slice(0, 3).map(item => `#${item.id} (${getProject(item, 'Okant')})`).join(', ');
    const extra = incompatible.length > 3 ? ` +${incompatible.length - 3} till` : '';
    return `Kanban kan bara flytta tickets till sprintar i samma projekt. Målsprinten ligger i ${targetProject}, men följande tickets gör det inte: ${sample}${extra}.`;
  }

  function anyWithoutSprint(items, isNoSprintPath) {
    return (items || []).some(item => {
      const currentPath = String(item.fields?.['System.IterationPath'] || '').trim();
      return !currentPath || isNoSprintPath(currentPath);
    });
  }

  // Patch variants to try, in order, for setting the iteration path: replace first when the
  // field exists, add first when it does not.
  function iterationPatchVariants(candidate, hasIterationField) {
    const replace = { op: 'replace', path: ITERATION_PATH, value: candidate };
    const add = { op: 'add', path: ITERATION_PATH, value: candidate };
    return hasIterationField ? [replace, add] : [add, replace];
  }

  // Neighbours around the drop position in the (rank-sorted) target column.
  function dropNeighbours(targetItems, beforeItemId) {
    let insertIndex = targetItems.length;
    if (beforeItemId != null) {
      const idx = targetItems.findIndex(item => Number(item.id) === Number(beforeItemId));
      if (idx >= 0) insertIndex = idx;
    }
    return {
      prev: insertIndex > 0 ? targetItems[insertIndex - 1] : null,
      next: insertIndex < targetItems.length ? targetItems[insertIndex] : null,
    };
  }

  // Ops for one dropped card: state change (if any) and its new stack rank (if finite).
  function dropOps(currentState, resolvedState, rank) {
    const ops = [];
    if (currentState !== resolvedState) ops.push({ op: 'replace', path: STATE_PATH, value: resolvedState });
    if (Number.isFinite(rank)) ops.push({ op: 'add', path: STACK_RANK_PATH, value: rank });
    return ops;
  }

  // Retry variant when replacing the state fails: use "add" for the state op. null when not applicable.
  function stateRetryOps(ops) {
    if (!ops.some(op => op.path === STATE_PATH && op.op === 'replace')) return null;
    return ops.map(op => (op.path === STATE_PATH && op.op === 'replace' ? { ...op, op: 'add' } : op));
  }

  global.DevOpsKanbanMovePlan = Object.freeze({
    movingIds,
    uniquePaths,
    projectMismatchError,
    anyWithoutSprint,
    iterationPatchVariants,
    dropNeighbours,
    dropOps,
    stateRetryOps,
  });
})(window);
