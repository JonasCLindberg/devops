(function initializeDevOpsActivityState(global) {
  function createTabState() {
    return {
      fromDate: '',
      toDate: '',
      groupMode: 'projekt',
      view: 'tickets',
      showPeople: false,
      displayMode: 'heatmap',
      exportExcludedIds: new Set(),
      gitMetric: 'commits',
      hideInactive: false,
      renderSeq: 0,
      revisionInFlight: new Map(),
      gitCache: new Map(),
      commits: {
        fromDate: '',
        toDate: '',
        view: 'commits',
        statsMetric: 'commits',
        statsHideInactive: false,
        renderSeq: 0,
        currentRows: [],
        currentErrors: [],
        currentView: 'commits',
        cache: new Map(),
      },
    };
  }

  function stateKey(state) {
    const normalized = String(state || '').trim().toLowerCase();
    if (normalized === 'proposed') return 'new';
    if (normalized === 'active') return 'in progress';
    if (normalized === 'resolved' || normalized === 'closed') return 'completed';
    return normalized;
  }

  function transitions(revisions, readFieldValue = value => value) {
    const points = (revisions || []).map((revision, index) => {
      const state = String(readFieldValue(revision?.fields?.['System.State']) || '').trim();
      const changedAt = String(
        revision?.revisedDate
        || readFieldValue(revision?.fields?.['System.ChangedDate'])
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

    const result = [];
    for (let index = 1; index < points.length; index += 1) {
      const point = points[index];
      const previous = points[index - 1];
      const currentStateKey = stateKey(point.state);
      const previousStateKey = stateKey(previous.state);
      if (currentStateKey === previousStateKey) continue;
      result.push({
        state: point.state,
        ts: point.ts,
        isQualifying: ['in progress', 'in production', 'completed'].includes(currentStateKey),
        isDone: currentStateKey === 'in production' || currentStateKey === 'completed',
      });
    }
    return result;
  }

  function transitionsInRange(revisions, from, to, readFieldValue) {
    return transitions(revisions, readFieldValue)
      .filter(transition => transition.isQualifying && transition.ts >= from.getTime() && transition.ts <= to.getTime())
      .map(transition => ({
        ...transition,
        color: stateKey(transition.state) === 'in progress' ? 'var(--st-warn-ink)' : 'var(--st-ok-ink)',
      }));
  }

  global.DevOpsActivityState = Object.freeze({ createTabState, stateKey, transitions, transitionsInRange });
})(window);