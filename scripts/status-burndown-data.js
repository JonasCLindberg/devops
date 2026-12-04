(function initializeDevOpsStatusBurndownData(global) {
  function buildWorkSeries(revisionResults, from, to, mode, helpers) {
    if (!from || !to) return [];
    const fromDay = new Date(from.getFullYear(), from.getMonth(), from.getDate());
    const toDay = new Date(to.getFullYear(), to.getMonth(), to.getDate());
    if (fromDay.getTime() > toDay.getTime()) return [];
    const days = [];
    for (let timestamp = fromDay.getTime(); timestamp <= toDay.getTime(); timestamp += 86400000) days.push(new Date(timestamp));

    const models = (revisionResults || []).map(result => {
      const item = result?.item;
      const revisions = Array.isArray(result?.revisions) ? result.revisions : [];
      const original = helpers.getScopeValue(item, mode);
      const timeline = revisions.map(revision => {
        const fields = revision?.fields || {};
        const changedDateText = String(
          revision?.revisedDate
          || helpers.readFieldValue(fields['System.ChangedDate'])
          || revision?.changedDate
          || ''
        ).trim();
        const changedDate = new Date(changedDateText);
        if (!Number.isFinite(changedDate.getTime())) return null;
        const hasState = Object.prototype.hasOwnProperty.call(fields, 'System.State');
        const state = hasState ? String(helpers.readFieldValue(fields['System.State']) || '').trim() : '';
        const hasRemaining = Object.prototype.hasOwnProperty.call(fields, 'Microsoft.VSTS.Scheduling.RemainingWork');
        const parsedRemaining = hasRemaining
          ? helpers.parseNumericValue(helpers.readFieldValue(fields['Microsoft.VSTS.Scheduling.RemainingWork']))
          : null;
        return {
          ts: changedDate.getTime(),
          hasState,
          state,
          hasRemaining,
          remaining: parsedRemaining == null ? null : Math.max(0, Number(parsedRemaining)),
        };
      }).filter(Boolean).sort((first, second) => first.ts - second.ts);
      const currentState = helpers.getItemState(item);
      return {
        original,
        timeline,
        firstRevisionTs: timeline.length ? timeline[0].ts : null,
        cursor: -1,
        state: '',
        remaining: null,
        currentState,
        currentRemaining: mode === 'tickets'
          ? (helpers.isZeroRemainingState(currentState) ? 0 : 1)
          : Math.max(0, helpers.getRemainingWork(item) || 0),
      };
    });

    return days.map(day => {
      const dayEndTs = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 23, 59, 59, 999).getTime();
      let total = 0;
      models.forEach(model => {
        while (model.cursor + 1 < model.timeline.length && model.timeline[model.cursor + 1].ts <= dayEndTs) {
          model.cursor += 1;
          const point = model.timeline[model.cursor];
          if (point.hasState) model.state = point.state;
          if (point.hasRemaining) model.remaining = point.remaining;
        }
        const isBeforeFirstRevision = Number.isFinite(model.firstRevisionTs) && dayEndTs < model.firstRevisionTs;
        if (isBeforeFirstRevision) return;
        const hasHistoryForDay = model.cursor >= 0;
        const effectiveState = hasHistoryForDay ? model.state : model.currentState;
        let effectiveRemaining;
        if (helpers.isZeroRemainingState(effectiveState)) effectiveRemaining = 0;
        else if (mode === 'tickets') effectiveRemaining = 1;
        else if (model.remaining != null) effectiveRemaining = model.remaining;
        else if (model.original > 0) effectiveRemaining = model.original;
        else effectiveRemaining = model.currentRemaining;
        const safeRemaining = Math.max(0, Number.isFinite(effectiveRemaining) ? Number(effectiveRemaining) : 0);
        if (!safeRemaining) return;
        total += safeRemaining;
      });
      return { date: day, remaining: Math.round(total * 100) / 100 };
    });
  }

  function buildWorkSeriesWithDeltas(revisionResults, from, to, mode, helpers) {
    if (!from || !to) return { series: [], deltas: [] };
    const fromDay = new Date(from.getFullYear(), from.getMonth(), from.getDate());
    const baselineFrom = new Date(fromDay.getTime() - 86400000);
    const extended = buildWorkSeries(revisionResults, baselineFrom, to, mode, helpers);
    if (extended.length <= 1) return { series: [], deltas: [] };
    const series = extended.slice(1);
    const baseline = extended[0];
    const deltas = series.map((point, index) => {
      const previous = index === 0 ? baseline : series[index - 1];
      const previousRemaining = Number.isFinite(previous?.remaining) ? Number(previous.remaining) : 0;
      const currentRemaining = Number.isFinite(point?.remaining) ? Number(point.remaining) : 0;
      return Math.max(0, Math.round((previousRemaining - currentRemaining) * 100) / 100);
    });
    const baselineRemaining = Math.round((Number.isFinite(baseline?.remaining) ? Number(baseline.remaining) : 0) * 100) / 100;
    return { series, deltas, baselineRemaining };
  }

  function totalValue(revisionResults, mode, getOriginalEstimate) {
    if (mode === 'tickets') return Math.round((revisionResults || []).length * 100) / 100;
    return Math.round((revisionResults || []).reduce((sum, result) => {
      const value = getOriginalEstimate(result?.item);
      if (!Number.isFinite(value) || value <= 0) return sum;
      return sum + value;
    }, 0) * 100) / 100;
  }

  global.DevOpsStatusBurndownData = Object.freeze({ buildWorkSeries, buildWorkSeriesWithDeltas, totalValue });
})(window);