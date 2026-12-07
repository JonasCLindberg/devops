(function initializeDevOpsStatusFlowData(global) {
  function buildStatusListModel(items, options, helpers) {
    const {
      showCompletedEpics,
      excludedStates,
      nowMs,
      groupMode,
      filterBySprint,
      selectedPath,
      hasSelectedEpics,
    } = options;
    const epics = helpers.getEpicItems(items).filter(item => {
      const stateLower = helpers.getStateLower(item);
      const isCompleted = excludedStates.some(state => stateLower.includes(state));
      if (!isCompleted) return true;
      if (!showCompletedEpics) return false;
      const changed = item.fields['System.ChangedDate'];
      if (!changed) return false;
      return (nowMs - new Date(changed).getTime()) / 86400000 <= 180;
    });
    const features = helpers.getFeatureItems(items).filter(item => !excludedStates.some(state => helpers.getStateLower(item).includes(state)));
    const stories = helpers.getStoryItems(items).filter(item => !excludedStates.some(state => helpers.getStateLower(item).includes(state)));
    const rows = helpers.buildGroupedRows(epics, features, stories, { groupMode, includeStories: true });
    const leftItems = rows.filter(row => row.item).map(row => row.item).sort((first, second) => {
      const firstChanged = Date.parse(first?.fields?.['System.ChangedDate'] || '') || 0;
      const secondChanged = Date.parse(second?.fields?.['System.ChangedDate'] || '') || 0;
      if (secondChanged !== firstChanged) return secondChanged - firstChanged;
      return String(first?.fields?.['System.Title'] || '').localeCompare(String(second?.fields?.['System.Title'] || ''), 'sv-SE', { numeric: true, sensitivity: 'base' });
    });
    const hasActiveFilter = filterBySprint || hasSelectedEpics;
    const laneSourceItems = !hasActiveFilter ? [] : (items || []).filter(item => {
      if (filterBySprint && !helpers.itemMatchesSprint(item, selectedPath)) return false;
      if (hasSelectedEpics ? !helpers.epicFilterTypeAllowed(item) : !helpers.eligibleItemType(item)) return false;
      return helpers.itemUnderSelectedEpic(item);
    });
    return { epics, features, stories, rows, leftItems, hasActiveFilter, laneSourceItems };
  }

  function pickTransition(revisions, rangeFrom, rangeTo, helpers) {
    const fieldValue = helpers.readFieldValue;
    const stateProgressRank = state => {
      if (helpers.statusNotStartedStateKey(state)) return 0;
      const lane = helpers.statusLaneKeyForState(state);
      if (lane === 'started') return 1;
      if (lane === 'testing') return 2;
      if (lane === 'done') return 3;
      return 0;
    };

    const timeline = (revisions || []).map((revision, index) => {
      const state = String(fieldValue(revision?.fields?.['System.State']) || '').trim();
      const changedDateText = String(
        revision?.revisedDate
        || fieldValue(revision?.fields?.['System.ChangedDate'])
        || revision?.changedDate
        || ''
      ).trim();
      const changedDate = new Date(changedDateText);
      if (!state || !Number.isFinite(changedDate.getTime())) return null;
      const revisionNumber = Number(
        revision?.rev
        || revision?.id
        || fieldValue(revision?.fields?.['System.Rev'])
        || 0
      );
      return { state, changedDate, revisionNumber, index };
    }).filter(Boolean).sort((first, second) => {
      const firstTs = first.changedDate.getTime();
      const secondTs = second.changedDate.getTime();
      if (firstTs !== secondTs) return firstTs - secondTs;
      const firstRev = Number(first.revisionNumber) || 0;
      const secondRev = Number(second.revisionNumber) || 0;
      if (firstRev !== secondRev) return firstRev - secondRev;
      const firstRank = stateProgressRank(first.state);
      const secondRank = stateProgressRank(second.state);
      if (firstRank !== secondRank) return firstRank - secondRank;
      return (Number(first.index) || 0) - (Number(second.index) || 0);
    });

    let lastTransitionInRange = null;
    let lastMappableTransition = null;
    timeline.forEach((point, index) => {
      const previous = index > 0 ? timeline[index - 1] : null;
      if (previous && String(previous.state || '').trim().toLowerCase() === String(point.state || '').trim().toLowerCase()) return;
      const timestamp = point.changedDate.getTime();
      if (timestamp < rangeFrom.getTime() || timestamp > rangeTo.getTime()) return;
      if (!lastTransitionInRange || timestamp >= lastTransitionInRange.changedDate.getTime()) {
        lastTransitionInRange = { state: point.state, changedDate: point.changedDate };
      }
      const laneKey = helpers.statusLaneKeyForState(point.state);
      if (!laneKey) return;
      if (!lastMappableTransition || timestamp >= lastMappableTransition.changedDate.getTime()) {
        lastMappableTransition = { state: point.state, laneKey, changedDate: point.changedDate };
      }
    });
    if (lastTransitionInRange && lastMappableTransition && lastMappableTransition.changedDate.getTime() === lastTransitionInRange.changedDate.getTime()) {
      return lastMappableTransition;
    }
    return null;
  }

  function seriesDefs(revisionResults, helpers) {
    const stateSet = new Set();
    (revisionResults || []).forEach(result => {
      const itemState = String(helpers.getItemState(result?.item) || '').trim();
      if (itemState) stateSet.add(itemState);
      (result?.revisions || []).forEach(revision => {
        const revisionState = String(helpers.readFieldValue(revision?.fields?.['System.State']) || '').trim();
        if (revisionState) stateSet.add(revisionState);
      });
    });
    return helpers.normalizeStateOrder([...stateSet]).map(state => ({
      key: state,
      label: state,
      color: helpers.colorForState(state),
    }));
  }

  function buildLaneGroups(revisionResults, laneSourceItems, helpers) {
    const laneItems = { started: [], testing: [], done: [] };
    (revisionResults || []).forEach(result => {
      if (!result?.transition) return;
      const laneKey = result.transition.laneKey;
      if (!Object.prototype.hasOwnProperty.call(laneItems, laneKey)) return;
      laneItems[laneKey].push({ item: result.item, transition: result.transition });
    });

    const sortByTransition = (first, second) => {
      const firstDate = first.transition?.changedDate?.getTime?.() || 0;
      const secondDate = second.transition?.changedDate?.getTime?.() || 0;
      if (secondDate !== firstDate) return secondDate - firstDate;
      return String(first.item?.fields?.['System.Title'] || '').localeCompare(String(second.item?.fields?.['System.Title'] || ''), 'sv-SE', { numeric: true, sensitivity: 'base' });
    };
    laneItems.started.sort(sortByTransition);
    laneItems.testing.sort(sortByTransition);
    laneItems.done.sort(sortByTransition);

    const laneTransitionIds = new Set(Object.values(laneItems).flatMap(rows => rows.map(row => Number(row.item?.id || 0))));
    const notStartedItems = (laneSourceItems || [])
      .filter(item => helpers.statusStateUsesOriginalFallback(helpers.getItemState(item)))
      .filter(item => !laneTransitionIds.has(Number(item?.id || 0)))
      .sort((first, second) => {
        const firstDate = Date.parse(first?.fields?.['System.ChangedDate'] || '') || 0;
        const secondDate = Date.parse(second?.fields?.['System.ChangedDate'] || '') || 0;
        if (secondDate !== firstDate) return secondDate - firstDate;
        return String(first?.fields?.['System.Title'] || '').localeCompare(String(second?.fields?.['System.Title'] || ''), 'sv-SE', { numeric: true, sensitivity: 'base' });
      });
    return { laneItems, notStartedItems };
  }

  function buildTriageItems(items, helpers) {
    return (items || [])
      .filter(item => {
        if (helpers.filterBySprint && !helpers.itemMatchesSprint(item, helpers.selectedPath)) return false;
        if (helpers.hasSelectedEpics) {
          if (!helpers.epicFilterTypeAllowed(item)) return false;
        } else if (!helpers.eligibleItemType(item)) {
          return false;
        }
        if (!helpers.itemUnderSelectedEpic(item)) return false;
        if (!helpers.statusStateUsesOriginalFallback(helpers.getItemState(item))) return false;
        return helpers.itemCreatedInRange(item, helpers.from, helpers.to);
      })
      .sort((first, second) => {
        const firstDate = Date.parse(first?.fields?.['System.CreatedDate'] || '') || 0;
        const secondDate = Date.parse(second?.fields?.['System.CreatedDate'] || '') || 0;
        if (secondDate !== firstDate) return secondDate - firstDate;
        return String(first?.fields?.['System.Title'] || '').localeCompare(String(second?.fields?.['System.Title'] || ''), 'sv-SE', { numeric: true, sensitivity: 'base' });
      });
  }

  function timelineForItem(item, revisions, helpers) {
    const createdText = String(item?.fields?.['System.CreatedDate'] || '').trim();
    const createdDate = new Date(createdText);
    const createdTs = Number.isFinite(createdDate.getTime()) ? createdDate.getTime() : null;
    const timeline = (revisions || []).map((revision, index) => {
      const state = String(helpers.readFieldValue(revision?.fields?.['System.State']) || '').trim();
      const changedDateText = String(
        revision?.revisedDate
        || helpers.readFieldValue(revision?.fields?.['System.ChangedDate'])
        || revision?.changedDate
        || ''
      ).trim();
      const changedDate = new Date(changedDateText);
      if (!state || !Number.isFinite(changedDate.getTime())) return null;
      const revisionNumber = Number(revision?.rev || revision?.revisionNumber || 0) || index;
      return { state, ts: changedDate.getTime(), revisionNumber, index };
    }).filter(Boolean).sort((first, second) => {
      if (first.ts !== second.ts) return first.ts - second.ts;
      if (first.revisionNumber !== second.revisionNumber) return first.revisionNumber - second.revisionNumber;
      return first.index - second.index;
    });

    const deduped = [];
    timeline.forEach(point => {
      const previous = deduped[deduped.length - 1];
      if (previous && previous.state === point.state) return;
      deduped.push(point);
    });

    const currentState = String(helpers.getItemState(item) || '').trim();
    if (!deduped.length && currentState) {
      deduped.push({ state: currentState, ts: createdTs || Date.now(), revisionNumber: 0, index: 0 });
    }
    return { item, createdTs, currentState, timeline: deduped };
  }

  function categoryAtTs(model, timestamp) {
    if (!model) return '';
    const timeline = Array.isArray(model.timeline) ? model.timeline : [];
    if (!timeline.length) {
      if (model.createdTs != null && timestamp >= model.createdTs) return model.currentState || '';
      return '';
    }
    if (model.createdTs != null && timestamp < model.createdTs) return '';
    let state = '';
    for (let index = 0; index < timeline.length; index += 1) {
      const point = timeline[index];
      if (point.ts > timestamp) break;
      state = point.state;
    }
    return state || model.currentState || '';
  }

  function buildAnalysisData(revisionResults, from, to, helpers) {
    if (!from || !to || from.getTime() > to.getTime()) {
      return { series: [], ticketRows: [], maxTotal: 0, visibleRows: [], seriesDefs: [] };
    }
    const definitions = seriesDefs(revisionResults, helpers);
    const stateKeys = definitions.map(definition => definition.key);
    const models = (revisionResults || [])
      .map(result => timelineForItem(result?.item, result?.revisions || [], helpers))
      .filter(model => model?.item);
    const days = [];
    const startDay = new Date(from.getFullYear(), from.getMonth(), from.getDate());
    const endDay = new Date(to.getFullYear(), to.getMonth(), to.getDate());
    for (let time = startDay.getTime(); time <= endDay.getTime(); time += 86400000) days.push(new Date(time));

    const dayEndTimestamp = day => new Date(day.getFullYear(), day.getMonth(), day.getDate(), 23, 59, 59, 999).getTime();
    const countsForModel = model => {
      const counts = Object.fromEntries(stateKeys.map(key => [key, 0]));
      days.forEach(day => {
        const state = categoryAtTs(model, dayEndTimestamp(day));
        if (state && Object.prototype.hasOwnProperty.call(counts, state)) counts[state] += 1;
      });
      return counts;
    };
    const series = days.map(day => {
      const counts = Object.fromEntries(stateKeys.map(key => [key, 0]));
      models.forEach(model => {
        const state = categoryAtTs(model, dayEndTimestamp(day));
        if (state && Object.prototype.hasOwnProperty.call(counts, state)) counts[state] += 1;
      });
      return {
        date: day,
        dayKey: helpers.dateKey(day),
        counts,
        total: Object.values(counts).reduce((sum, value) => sum + value, 0),
      };
    });
    const ticketRows = models.map(model => {
      const counts = countsForModel(model);
      const total = Object.values(counts).reduce((sum, value) => sum + value, 0);
      return {
        id: Number(model.item?.id || 0),
        title: String(model.item?.fields?.['System.Title'] || `#${model.item?.id || ''}`).trim(),
        counts,
        total,
      };
    }).filter(row => row.total > 0).sort((first, second) => second.total - first.total || first.id - second.id);
    return {
      series,
      ticketRows,
      maxTotal: Math.max(1, ...ticketRows.map(row => Number(row.total) || 0), 1),
      visibleRows: ticketRows,
      seriesDefs: definitions,
    };
  }

  const REMAINING_WORK_FIELD = 'Microsoft.VSTS.Scheduling.RemainingWork';

  // Which done-lane tickets "Remaining=0" should update. Tickets with an empty or zero remaining
  // value are skipped; ids that are not loaded count as missing (reported as failures).
  function planRemainingZero(ids, items, parseNumericValue) {
    const byId = new Map();
    (items || []).forEach(item => {
      const id = Number(item?.id || 0);
      if (!byId.has(id)) byId.set(id, item);
    });
    const plan = { targets: [], skipped: 0, missing: 0 };
    [...new Set((ids || []).map(v => Number(v) || 0).filter(Boolean))].forEach(id => {
      const item = byId.get(id);
      if (!item) { plan.missing += 1; return; }
      const raw = item?.fields?.[REMAINING_WORK_FIELD];
      if (raw == null || String(raw).trim() === '') { plan.skipped += 1; return; }
      const current = parseNumericValue(raw);
      if (current == null || current === 0) { plan.skipped += 1; return; }
      plan.targets.push(item);
    });
    return plan;
  }

  function remainingZeroMessage({ ok, failed, skipped }) {
    const skippedText = skipped ? ` Hoppade över ${skipped} med 0 eller tomt värde.` : '';
    if (ok > 0 && failed === 0) return `Klara: satte Remaining Work = 0 för ${ok} ticket(s).${skippedText}`;
    if (ok > 0) return `Klara: uppdaterade ${ok}, misslyckades ${failed}.${skippedText}`;
    if (skipped > 0 && failed === 0) return `Klara: inga ändringar behövdes. ${skipped} ticket(s) hade 0 eller tomt Remaining Work.`;
    return 'Kunde inte uppdatera Remaining Work i Klara.';
  }

  global.DevOpsStatusFlowData = Object.freeze({ buildStatusListModel, pickTransition, seriesDefs, buildLaneGroups, buildTriageItems, timelineForItem, categoryAtTs, buildAnalysisData, REMAINING_WORK_FIELD, planRemainingZero, remainingZeroMessage });
})(window);