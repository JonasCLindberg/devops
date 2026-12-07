(function initializeDevOpsStatusLanesView(global) {
  // Helpers (h) used by every renderer:
  //   escHtml, stateBadgeClass, workItemState, workItemType, remainingWork(item), originalEstimate(item),
  //   formatNumeric(value) -> string ('–' when empty)
  // The triage panel additionally uses: priorityLevel(item), priorityBadgeClass, priorityOptions,
  //   notStartedStateKey(state), editMode

  function sumDisplay(items, getter) {
    const values = (items || []).map(getter).filter(v => v != null && Number.isFinite(v));
    if (!values.length) return '–';
    return String(values.reduce((sum, value) => sum + value, 0));
  }

  function laneItemHtml(item, options, h) {
    const title = String(item?.fields?.['System.Title'] || `#${item.id}`).trim();
    const stateOverride = String(options?.stateOverride || '').trim();
    const state = stateOverride || h.workItemState(item);
    const type = h.workItemType(item);
    const remaining = h.formatNumeric(options?.forceRemainingZero ? 0 : h.remainingWork(item));
    const original = h.formatNumeric(h.originalEstimate(item));
    return `<div class="status-lane-row-item" data-item-id="${Number(item?.id || 0)}" onclick="openWorkItemModal(${item.id})">
    <div style="font-size:0.72rem;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${h.escHtml(type)}</div>
    <div class="status-lane-item-title" title="${h.escHtml(title)}">${h.escHtml(title)}</div>
    <div class="status-lane-item-state"><span class="badge ${h.stateBadgeClass(state)}">${h.escHtml(state || '–')}</span></div>
    <div class="status-lane-item-num" style="text-align:right;">${h.escHtml(remaining)}</div>
    <div class="status-lane-item-num" style="text-align:right;">${h.escHtml(original)}</div>
  </div>`;
  }

  function laneEmptyHtml() {
    return '<div class="status-lane-empty">Inga tickets</div>';
  }

  function laneHeaderSummaryHtml(items, options, h) {
    const remainingText = options?.forceRemainingZero ? '0' : sumDisplay(items, h.remainingWork);
    return `
    <span class="status-summary-chip">Tickets <strong>${items.length}</strong></span>
    <span class="status-summary-chip">Remaining <strong>${remainingText}</strong></span>
    <span class="status-summary-chip">Original <strong>${sumDisplay(items, h.originalEstimate)}</strong></span>`;
  }

  // Not-started items grouped by state; the DOM id suffix is used by the lane focus toggle.
  const TRIAGE_LANES = Object.freeze([
    { key: 'new', label: 'New', hint: 'State: New', domSuffix: 'New' },
    { key: 'pending', label: 'Pending', hint: 'State: Pending', domSuffix: 'Pending' },
    { key: 'ready', label: 'Ready to start', hint: 'State: Ready to start', domSuffix: 'Ready' },
    { key: 'other', label: 'Övriga ej påbörjade', hint: 'Andra ej påbörjade states', domSuffix: 'Other' },
  ].map(Object.freeze));

  function triageBuckets(items, h) {
    const buckets = { new: [], pending: [], ready: [], other: [] };
    (items || []).forEach(item => {
      const key = h.notStartedStateKey(h.workItemState(item));
      (Object.prototype.hasOwnProperty.call(buckets, key) ? buckets[key] : buckets.other).push(item);
    });
    return buckets;
  }

  function triagePriorityCell(item, h) {
    const currentPrio = h.priorityLevel(item);
    if (h.editMode) {
      return `<select class="prio-select" style="width:100%;font-size:0.74rem;padding:4px 6px;" onclick="event.stopPropagation()" onchange="event.stopPropagation();savePriorityLevel(${item.id}, this.value)">
          <option value="" ${!currentPrio ? 'selected' : ''}>–</option>
          ${h.priorityOptions.map(v => `<option value="${h.escHtml(v)}" ${currentPrio === v ? 'selected' : ''}>${h.escHtml(v)}</option>`).join('')}
        </select>`;
    }
    return currentPrio
      ? `<span class="prio-badge ${h.priorityBadgeClass(currentPrio)}" style="font-size:0.78rem;">${h.escHtml(currentPrio)}</span>`
      : '<span style="color:var(--muted);font-size:0.78rem;">–</span>';
  }

  function triageRowHtml(item, h) {
    const state = h.workItemState(item) || '–';
    const original = h.formatNumeric(h.originalEstimate(item));
    const createdDate = item?.fields?.['System.CreatedDate']
      ? new Date(item.fields['System.CreatedDate']).toLocaleDateString('sv-SE')
      : '–';
    return `<div class="status-triage-row-item" onclick="openWorkItemModal(${item.id})" title="#${item.id}">
      <div class="status-triage-cell-num">#${item.id}</div>
      <div class="status-triage-cell-title">${h.escHtml(String(item?.fields?.['System.Title'] || ''))}</div>
      <div><span class="badge ${h.stateBadgeClass(state)}">${h.escHtml(state)}</span></div>
      <div class="status-triage-cell-num" style="text-align:right;">${h.escHtml(original)}</div>
      <div class="status-triage-cell-date">${h.escHtml(createdDate)}</div>
      <div>${triagePriorityCell(item, h)}</div>
    </div>`;
  }

  function triageLaneHtml(lane, laneItems, h) {
    const body = laneItems.length
      ? `<div class="status-triage-grid-head">
          <div>ID</div>
          <div>Titel</div>
          <div>State</div>
          <div style="text-align:right;">Original</div>
          <div>Created date</div>
          <div>Priority level</div>
        </div>${laneItems.map(item => triageRowHtml(item, h)).join('')}`
      : '<div class="status-triage-empty">Inga tickets</div>';
    return `<div class="status-lane" id="statusTriageLane${lane.domSuffix}">
      <div class="status-lane-head" onclick="statusToggleTriageLaneFocus('${lane.key}')" title="Klicka för att visa endast denna lane">
        <div class="status-lane-head-title">
          <strong>${h.escHtml(lane.label)}</strong>
          <span class="status-summary-chip">${h.escHtml(lane.hint)}</span>
        </div>
        <div class="status-lane-summary">${laneHeaderSummaryHtml(laneItems, {}, h)}</div>
      </div>
      <div class="status-lane-body">${body}</div>
    </div>`;
  }

  function renderTriagePanel(items, from, to, h) {
    const fromText = from ? from.toLocaleDateString('sv-SE') : '–';
    const toText = to ? to.toLocaleDateString('sv-SE') : '–';
    const buckets = triageBuckets(items, h);
    const laneHtml = TRIAGE_LANES.map(lane => triageLaneHtml(lane, buckets[lane.key], h)).join('');
    return `
    <div class="status-triage-head">
      <span class="status-triage-title">Triage</span>
      <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;">
        <span class="status-summary-chip">Tickets <strong>${(items || []).length}</strong></span>
        <span class="status-summary-chip">Intervall <strong>${h.escHtml(fromText)} → ${h.escHtml(toText)}</strong></span>
      </div>
    </div>
    <div class="status-lanes-panel status-triage-lanes" id="statusTriageLanesPanel">
      ${laneHtml}
    </div>`;
  }

  global.DevOpsStatusLanesView = Object.freeze({
    TRIAGE_LANES,
    sumDisplay,
    laneItemHtml,
    laneEmptyHtml,
    laneHeaderSummaryHtml,
    triageBuckets,
    renderTriagePanel,
  });
})(window);
