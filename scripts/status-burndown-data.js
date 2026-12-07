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

  // Per-day burn with the items that contributed to it. Used for the burndown chart totals,
  // the PDF export and the debug table. "grossBurn" is the sum of all positive item burns.
  function dailyBurnRows(revisionResults, series, deltas, mode, helpers) {
    const rows = (series || []).map((point, idx) => ({
      dayKey: helpers.dateKey(point.date),
      delta: Math.round((Number.isFinite(deltas?.[idx]) ? Number(deltas[idx]) : 0) * 100) / 100,
      contributors: [],
    }));
    if (!rows.length) return [];

    const fieldValue = value => {
      if (value == null) return '';
      if (typeof value === 'object') {
        if (value.newValue != null) return value.newValue;
        if (value.value != null) return value.value;
      }
      return value;
    };

    const models = (revisionResults || []).map(result => {
      const item = result?.item;
      if (!item) return null;
      const itemId = Number(item.id || 0);
      const title = String(item?.fields?.['System.Title'] || `#${itemId}`).trim();
      const revisions = Array.isArray(result?.revisions) ? result.revisions : [];
      const original = helpers.getScopeValue(item, mode);

      const timeline = revisions.map(rev => {
        const fields = rev?.fields || {};
        const changedDateText = String(
          rev?.revisedDate
          || fieldValue(fields['System.ChangedDate'])
          || rev?.changedDate
          || ''
        ).trim();
        const changedDate = new Date(changedDateText);
        if (!Number.isFinite(changedDate.getTime())) return null;

        const hasState = Object.prototype.hasOwnProperty.call(fields, 'System.State');
        const state = hasState ? String(fieldValue(fields['System.State']) || '').trim() : '';
        const hasRemaining = Object.prototype.hasOwnProperty.call(fields, 'Microsoft.VSTS.Scheduling.RemainingWork');
        const parsedRemaining = hasRemaining
          ? helpers.parseNumericValue(fieldValue(fields['Microsoft.VSTS.Scheduling.RemainingWork']))
          : null;

        return {
          ts: changedDate.getTime(),
          hasState,
          state,
          hasRemaining,
          remaining: parsedRemaining == null ? null : Math.max(0, Number(parsedRemaining)),
        };
      }).filter(Boolean).sort((a, b) => a.ts - b.ts);

      return {
        itemId,
        title,
        original,
        timeline,
        doneTransitionDayKeys: (() => {
          const keys = new Set();
          timeline.forEach((point, index) => {
            if (!point.hasState) return;
            const currentState = String(point.state || '').trim();
            if (!currentState) return;
            const previous = index > 0 ? timeline[index - 1] : null;
            const previousState = String(previous?.state || '').trim().toLowerCase();
            const normalizedCurrent = currentState.toLowerCase();
            if (previous && previousState === normalizedCurrent) return;
            if (!helpers.isZeroRemainingState(currentState)) return;
            // Only count transitions INTO done, not transitions between done states.
            if (previous && helpers.isZeroRemainingState(previousState)) return;
            keys.add(helpers.dateKey(new Date(point.ts)));
          });
          return keys;
        })(),
        firstRevisionTs: timeline.length ? timeline[0].ts : null,
        cursor: -1,
        state: '',
        remaining: null,
        currentState: helpers.getItemState(item),
        currentRemaining: mode === 'tickets'
          ? (helpers.isZeroRemainingState(helpers.getItemState(item)) ? 0 : 1)
          : Math.max(0, helpers.getRemainingWork(item) || 0),
      };
    }).filter(Boolean);

    const firstDay = series[0]?.date;
    const baselineDayEndTs = firstDay
      ? new Date(firstDay.getFullYear(), firstDay.getMonth(), firstDay.getDate() - 1, 23, 59, 59, 999).getTime()
      : 0;

    const computeSnapshotAt = (model, dayEndTs) => {
      while (model.cursor + 1 < model.timeline.length && model.timeline[model.cursor + 1].ts <= dayEndTs) {
        model.cursor += 1;
        const point = model.timeline[model.cursor];
        if (point.hasState) model.state = point.state;
        if (point.hasRemaining) model.remaining = point.remaining;
      }

      const isBeforeFirstRevision = Number.isFinite(model.firstRevisionTs) && dayEndTs < model.firstRevisionTs;
      if (isBeforeFirstRevision) {
        return { remaining: 0, state: '' };
      }

      const hasHistoryForDay = model.cursor >= 0;
      const effectiveState = hasHistoryForDay ? model.state : model.currentState;

      let effectiveRemaining;
      if (helpers.isZeroRemainingState(effectiveState)) {
        effectiveRemaining = 0;
      } else if (mode === 'tickets') {
        effectiveRemaining = 1;
      } else if (model.remaining != null) {
        effectiveRemaining = model.remaining;
      } else if (model.original > 0) {
        effectiveRemaining = model.original;
      } else if (!hasHistoryForDay) {
        effectiveRemaining = model.currentRemaining;
      } else {
        effectiveRemaining = model.currentRemaining;
      }
      return {
        remaining: Math.max(0, Number.isFinite(effectiveRemaining) ? Number(effectiveRemaining) : 0),
        state: effectiveState,
      };
    };

    const prevByItem = new Map();
    models.forEach(model => {
      prevByItem.set(model.itemId, computeSnapshotAt(model, baselineDayEndTs));
    });

    rows.forEach((row, idx) => {
      const day = series[idx]?.date;
      const dayEndTs = day
        ? new Date(day.getFullYear(), day.getMonth(), day.getDate(), 23, 59, 59, 999).getTime()
        : 0;
      models.forEach(model => {
        const prevSnapshot = prevByItem.get(model.itemId) || { remaining: 0, state: '' };
        const currSnapshot = computeSnapshotAt(model, dayEndTs);
        const prev = Number(prevSnapshot.remaining || 0);
        const curr = Number(currSnapshot.remaining || 0);
        let burn = Math.max(0, Math.round((prev - curr) * 100) / 100);

        // Re-estimation while still not started is scope adjustment, not burn.
        if (mode !== 'tickets') {
          const prevNotStarted = !!helpers.isNotStartedState(prevSnapshot.state);
          const currNotStarted = !!helpers.isNotStartedState(currSnapshot.state);
          if (prevNotStarted && currNotStarted) burn = 0;
        }

        // If an item is created and moved to done on the same day, day-end snapshots can be 0 -> 0.
        // Credit the day with its original scope on the done-transition day.
        if (burn === 0 && prev === 0 && curr === 0 && model.original > 0 && model.doneTransitionDayKeys.has(row.dayKey)) {
          burn = model.original;
        }
        if (burn > 0) {
          row.contributors.push({
            itemId: model.itemId,
            title: model.title,
            burn,
            prev,
            curr,
          });
        }
        prevByItem.set(model.itemId, currSnapshot);
      });
      row.grossBurn = Math.round(row.contributors.reduce((sum, c) => sum + c.burn, 0) * 100) / 100;
      row.contributors.sort((a, b) => b.burn - a.burn || a.itemId - b.itemId);
    });

    return rows;
  }

  global.DevOpsStatusBurndownData = Object.freeze({ buildWorkSeries, buildWorkSeriesWithDeltas, totalValue, dailyBurnRows });
})(window);