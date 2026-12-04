(function initializeDevOpsWorkflowRules(global) {
  const doneStateFragments = ['ready for deploy to production', 'in production', 'completed', 'closed', 'done', 'resolved', 'released', 'deployed', 'archived'];
  const testingStateFragments = ['ready for test', 'testing'];
  const startedStateFragments = ['in progress', 'active', 'committed', 'in development', 'in review', 'doing', 'open'];

  function statusLaneKeyForState(state) {
    const normalized = String(state || '').trim().toLowerCase();
    if (!normalized) return '';
    if (doneStateFragments.some(value => normalized.includes(value))) return 'done';
    if (testingStateFragments.some(value => normalized.includes(value))) return 'testing';
    if (startedStateFragments.some(value => normalized.includes(value))) return 'started';
    return '';
  }

  function statusNotStartedStateKey(state) {
    const normalized = String(state || '').trim().toLowerCase();
    if (!normalized) return '';
    if (doneStateFragments.some(value => normalized.includes(value))) return '';
    if (testingStateFragments.some(value => normalized.includes(value))) return '';
    if (startedStateFragments.some(value => normalized.includes(value))) return '';
    if (['ready to start', 'ready for start'].some(value => normalized.includes(value))) return 'ready';
    if (['pending', 'waiting'].some(value => normalized.includes(value))) return 'pending';
    if (['new', 'to do', 'todo', 'proposed', 'assigned', 'not started', 'ej påbörjad'].some(value => normalized.includes(value))) return 'new';
    return '';
  }

  function statusStateUsesOriginalFallback(state) {
    return !!statusNotStartedStateKey(state);
  }

  function statusLaneLabel(key) {
    return key === 'started' ? 'Påbörjade' : 'Klara';
  }

  function statusLaneClass(key) {
    return key === 'started' ? 'status-lane-started' : 'status-lane-done';
  }

  function statusEligibleItemType(item, getWorkItemType) {
    return !['Epic', 'Sprint Goal', 'Info', 'Visual board'].includes(getWorkItemType(item));
  }

  function kanbanEligibleItemType(item, getWorkItemType) {
    return !['Sprint Goal', 'Info', 'Visual board'].includes(getWorkItemType(item));
  }

  function statusEpicFilterTypeAllowed(item, getWorkItemType) {
    return ['User Story', 'Bug', 'Task'].includes(getWorkItemType(item));
  }

  function kanbanStateOrderWeight(state) {
    const lane = statusLaneKeyForState(state);
    if (statusNotStartedStateKey(state)) return 1;
    if (lane === 'started') return 2;
    if (lane === 'testing') return 3;
    if (lane === 'done') return 4;
    return 2;
  }

  function kanbanStateSort(first, second) {
    const firstWeight = kanbanStateOrderWeight(first);
    const secondWeight = kanbanStateOrderWeight(second);
    if (firstWeight !== secondWeight) return firstWeight - secondWeight;
    return String(first || '').localeCompare(String(second || ''), 'sv-SE', { numeric: true, sensitivity: 'base' });
  }

  function kanbanColumnState(state) {
    const normalized = String(state || '').trim();
    const stateKey = normalized.toLowerCase();
    if (stateKey === 'proposed') return 'New';
    if (['active', 'in progress'].includes(stateKey)) return 'In Progress';
    return normalized;
  }

  global.DevOpsWorkflowRules = Object.freeze({
    statusLaneKeyForState,
    statusNotStartedStateKey,
    statusStateUsesOriginalFallback,
    statusLaneLabel,
    statusLaneClass,
    statusEligibleItemType,
    kanbanEligibleItemType,
    statusEpicFilterTypeAllowed,
    kanbanStateOrderWeight,
    kanbanStateSort,
    kanbanColumnState,
  });
})(window);