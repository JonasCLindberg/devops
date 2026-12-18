(function initializeDevOpsActivityTabView(global) {
  async function renderTab(state, options, helpers) {
    const { document, activeTab, allItems, expandedEpicIds, showCompletedEpics } = options;
    const {
      renderGitHeatmap,
      formatYmd,
      selectedDateRange,
      buildWeeks,
      getVisibleEpics,
      getFeatureItems,
      getStoryItems,
      hierarchy,
      workItemParentId,
      statusEpicFilterTypeAllowed,
      buildGroupedHierarchyRows,
      listActionsHtml,
      groupingToolbarHtml,
      listMainHeaderHtml,
      listRowsHtml,
      fetchRevisions,
      debugWarn,
      workItemProject,
      aggregateEvents,
      hasRecentActivity,
      buildCompletionByItemId,
      buildStoryCompletionByEpicId,
      ticketsTableHtml,
      transitionsInRange,
      isQualifyingTicket,
      segmentLabel,
      epicLabel,
      assigneeName,
      featureHeatColor,
      epicHeatColor,
      escHtml,
    } = helpers;
    const wrap = document.getElementById('tableWrap');
    if (!wrap) return;
    const renderSeq = ++state.renderSeq;
    if (state.view === 'commits') {
      await renderGitHeatmap(wrap, renderSeq);
      return;
    }
    if (!state.fromDate) {
      const defaultFrom = new Date();
      defaultFrom.setDate(defaultFrom.getDate() - 6);
      state.fromDate = formatYmd(defaultFrom);
    }
    if (!state.toDate) state.toDate = formatYmd(new Date());
    const { from, to } = selectedDateRange(state);
    const weeks = buildWeeks(from, to);
    const epics = getVisibleEpics(allItems, showCompletedEpics);
    const epicIds = new Set(epics.map(item => Number(item.id)));
    const itemById = new Map(allItems.map(item => [Number(item?.id || 0), item]));
    const belongsToEpic = item => hierarchy.belongsToEpic(item, epicIds, itemById, workItemParentId);
    const features = getFeatureItems(allItems).filter(belongsToEpic);
    const stories = getStoryItems(allItems).filter(belongsToEpic);
    const rows = buildGroupedHierarchyRows(epics, features, stories, { groupMode: state.groupMode, includeStories: true });
    const trackedItems = [...new Map([...epics, ...features, ...allItems.filter(statusEpicFilterTypeAllowed)].map(item => [Number(item.id), item])).values()];
    const listWidth = 700;
    const titleWidth = 330;
    const stateWidth = 110;
    const roadmapWidth = 105;
    const sprintWidth = listWidth - titleWidth - stateWidth - roadmapWidth;
    const rowHeight = 38;
    const groupHeight = 30;
    const chartWidth = weeks.length * 86 + (state.showPeople ? 360 : 160 + 210 + 150) + 150;
    const nowTs = Date.now();
    const allExpanded = epics.length > 0 && epics.every(item => expandedEpicIds.has(item.id));
    const listActions = listActionsHtml({
      allExpanded,
      showCreate: false,
      showRefresh: true,
      refreshHandler: 'renderActivityTab()',
    });
    const groupingToolbar = groupingToolbarHtml({
      dropdown: true,
      groupMode: state.groupMode,
      modeVarName: 'activityState.groupMode',
      renderFnName: 'renderActivityTab',
      className: 'activity-grouping-control',
      labelClass: 'timeline-toolbar-label',
      styleExtra: 'padding:0;border:0;flex-shrink:0;flex-wrap:wrap;',
    });
    const listHeader = listMainHeaderHtml({ listActions, label: 'Ticket', padding: '0 8px', gap: '5px', labelStyle: 'flex:1;min-width:0;' });
    const listRows = listRowsHtml(rows, features, stories);
    wrap.innerHTML = renderShell({
      groupingToolbar,
      fromDate: state.fromDate,
      toDate: state.toDate,
      view: state.view,
      showPeople: state.showPeople,
      displayMode: state.displayMode,
      hideInactive: state.hideInactive,
      featureHeatColor,
      epicHeatColor,
      listWidth,
      titleWidth,
      stateWidth,
      roadmapWidth,
      sprintWidth,
      chartWidth,
      rowHeight,
      groupHeight,
      listActions,
      listHeaderHtml: listHeader,
      listRowsHtml: listRows,
      rows,
      escHtml,
    });

    let nextIndex = 0;
    const revisionResults = new Array(trackedItems.length);
    const workerCount = Math.min(8, trackedItems.length);
    await Promise.all(Array.from({ length: workerCount }, async () => {
      while (nextIndex < trackedItems.length) {
        const index = nextIndex++;
        const item = trackedItems[index];
        try {
          revisionResults[index] = { item, revisions: await fetchRevisions(item) };
        } catch (error) {
          debugWarn('renderActivityTab.revisions', error, { itemId: item.id, project: workItemProject(item, '') });
          revisionResults[index] = { item, revisions: [] };
        }
      }
    }));
    if (renderSeq !== state.renderSeq || activeTab !== 'aktivitet') return;
    const results = revisionResults.filter(Boolean);
    if (state.displayMode === 'stats') {
      const stats = buildPeopleStats(results, from, to, {
        transitionsInRange,
        isQualifyingTicket: isQualifyingTicket || statusEpicFilterTypeAllowed,
        segmentLabel,
        epicLabel,
        assigneeName,
      });
      const statsContainer = document.getElementById('activityStats');
      if (statsContainer) statsContainer.innerHTML = renderPeopleStats(stats, escHtml);
      return;
    }
    const eventsByItemId = aggregateEvents(results);
    const visibleHierarchy = hierarchy.visibleEpicHierarchy({
      epics,
      features,
      stories,
      itemById,
      eventsByItemId,
      hideInactive: state.hideInactive,
      nowTs,
      rows,
      groupMode: state.groupMode,
    }, {
      hasRecentActivity,
      getParentId: workItemParentId,
      buildGroupedRows: buildGroupedHierarchyRows,
    });
    const { visibleEpics, visibleFeatures, visibleRows } = visibleHierarchy;
    if (state.hideInactive) {
      const listContainer = document.getElementById('activityListRows');
      if (listContainer) listContainer.innerHTML = listRowsHtml(visibleRows, visibleFeatures, stories);
    }
    const completionByItemId = buildCompletionByItemId([...visibleEpics, ...visibleFeatures], weeks, results, allItems, to.getTime());
    const ticketRows = visibleRows.filter(row => row.item).map(row => row.item);
    const tickets = ticketsTableHtml(visibleRows, eventsByItemId, buildStoryCompletionByEpicId(ticketRows, allItems), weeks, nowTs, completionByItemId, {
      showPeople: state.showPeople,
      periodFromTs: from.getTime(),
      periodToTs: to.getTime(),
    });
    const header = document.getElementById('activityTicketsHeader');
    if (header) header.innerHTML = tickets.header;
    const chartRows = document.getElementById('activityChartRows');
    if (chartRows) chartRows.innerHTML = tickets.rows;
  }

  function renderShell(options) {
    const {
      groupingToolbar,
      fromDate,
      toDate,
      view = 'tickets',
      showPeople = false,
      displayMode = 'heatmap',
      hideInactive,
      featureHeatColor,
      epicHeatColor,
      listWidth,
      titleWidth,
      stateWidth,
      roadmapWidth,
      sprintWidth,
      chartWidth,
      rowHeight,
      groupHeight,
      listActions,
      listHeaderHtml,
      listRowsHtml,
      rows,
      escHtml,
    } = options;
    const initialChartRows = (rows || []).map(row => `<div style="height:${row.type === 'group' ? groupHeight : rowHeight}px;${row.type === 'group' ? 'background:var(--surface);border-bottom:1px solid var(--border);' : 'border-bottom:1px solid color-mix(in srgb, var(--muted) 8%, transparent);'}box-sizing:border-box;"></div>`).join('');
    const legend = `<span style="display:inline-flex;align-items:center;gap:5px;color:var(--muted);font-size:.72rem;">Statusbyten per vecka:
      <i style="width:12px;height:12px;border-radius:3px;background:var(--heat-1);"></i>1–2
      <i style="width:12px;height:12px;border-radius:3px;background:var(--heat-2);"></i>3–5
      <i style="width:12px;height:12px;border-radius:3px;background:var(--heat-3);"></i>6+
    </span>`;
    const ticketModeButtons = `<div class="backlog-view-mode activity-ticket-mode" role="group" aria-label="Bilagsläge">
      <button type="button" class="backlog-view-mode-btn${showPeople ? '' : ' active'}" aria-pressed="${!showPeople}" onclick="activitySetShowPeople(false)">Tickets</button>
      <button type="button" class="backlog-view-mode-btn${showPeople ? ' active' : ''}" aria-pressed="${showPeople}" onclick="activitySetShowPeople(true)">Personer</button>
    </div>`;
    const displayModeButtons = `<div class="backlog-view-mode activity-display-mode" role="group" aria-label="Aktivitetsvisning">
      <button type="button" class="backlog-view-mode-btn${displayMode === 'heatmap' ? ' active' : ''}" aria-pressed="${displayMode === 'heatmap'}" onclick="activitySetDisplayMode('heatmap')">Heatmap</button>
      <button type="button" class="backlog-view-mode-btn${displayMode === 'stats' ? ' active' : ''}" aria-pressed="${displayMode === 'stats'}" onclick="activitySetDisplayMode('stats')">Stats</button>
    </div>`;
    const dateToolbar = `<div class="activity-toolbar">
      ${groupingToolbar}
      <label class="activity-date-label"><span>Från</span><input type="date" class="col-filter" value="${escHtml(fromDate)}" onchange="activitySetDate('from',this.value)"></label>
      <label class="activity-date-label"><span>Till</span><input type="date" class="col-filter" value="${escHtml(toDate)}" onchange="activitySetDate('to',this.value)"></label>
      ${renderViewTabs(view)}
      ${view === 'tickets' ? `${displayModeButtons}${displayMode === 'heatmap' ? ticketModeButtons : ''}` : ''}
      ${view === 'tickets' && displayMode === 'heatmap' ? `<label class="activity-hide-inactive-label"><input type="checkbox" ${hideInactive ? 'checked' : ''} onchange="activitySetHideInactive(this.checked)"><span>Dölj inaktiva</span></label>` : ''}
      <div class="activity-export-wrap"><button class="btn btn-outline activity-export-button" onclick="activityDownloadActiveCsv()" title="Exportera aktiva tickets i valt datumintervall">Aktiva -&gt; .csv</button></div>
      ${displayMode === 'heatmap' ? `<div style="display:flex;align-items:center;gap:12px;margin-left:auto;flex-wrap:wrap;">${legend}</div>` : ''}
    </div>`;
    const listHeader = `<div style="height:42px;flex-shrink:0;display:flex;align-items:center;background:var(--surface2);border-bottom:2px solid var(--border);font-family:var(--font-ui);font-size:.64rem;color:var(--muted);"><div style="width:${titleWidth}px;flex-shrink:0;">${listHeaderHtml}</div><span style="width:${stateWidth}px;text-align:center;flex-shrink:0;">State</span><span style="width:${roadmapWidth}px;text-align:center;flex-shrink:0;">Roadmap</span><span style="width:${sprintWidth}px;text-align:center;flex-shrink:0;">Sprint</span></div>`;

    const content = displayMode === 'stats'
      ? `<div id="activityStats" class="activity-stats-content"><div class="activity-stats-loading" role="status">Sammanställer personer och segment…</div></div>`
      : `<div class="tl-body" style="min-width:0;">
        <div class="activity-ticket-list" style="position:sticky;left:0;z-index:3;flex-shrink:0;width:${listWidth}px;background:var(--surface);border-right:1px solid var(--border);">${listHeader}<div id="activityListRows">${listRowsHtml}</div></div>
        <div style="position:relative;flex-shrink:0;width:${chartWidth}px;"><div style="height:42px;position:sticky;top:0;z-index:2;" id="activityTicketsHeader"></div><div id="activityChartRows" style="position:relative;width:${chartWidth}px;">${initialChartRows}</div></div>
      </div>`;
    return `<div class="tl-wrap"><style>@media(max-width:600px){.activity-ticket-list{position:static!important;}}</style>${dateToolbar}${content}</div>`;
  }

  function buildPeopleStats(revisionResults, from, to, helpers) {
    const peopleBySegment = new Map();
    const segmentsByPerson = new Map();
    const epicsByPerson = new Map();
    (revisionResults || []).forEach(result => {
      const item = result?.item;
      if (!item || !helpers.isQualifyingTicket(item)) return;
      const transitions = helpers.transitionsInRange(result?.revisions || [], from, to);
      if (!transitions.some(transition => transition.isQualifying)) return;
      const segment = String(helpers.segmentLabel(item) || '–').trim() || '–';
      if (!peopleBySegment.has(segment)) peopleBySegment.set(segment, new Set());
      const person = String(helpers.assigneeName(item) || '').trim();
      if (!person || person === 'Ej tilldelad') return;
      peopleBySegment.get(segment).add(person);
      if (!segmentsByPerson.has(person)) segmentsByPerson.set(person, new Set());
      segmentsByPerson.get(person).add(segment);
      const epic = String(helpers.epicLabel?.(item) || '').trim();
      if (epic) {
        if (!epicsByPerson.has(person)) epicsByPerson.set(person, new Set());
        epicsByPerson.get(person).add(epic);
      }
    });
    const compare = (first, second) => first.localeCompare(second, 'sv-SE', { numeric: true, sensitivity: 'base' });
    return {
      segments: [...peopleBySegment].sort(([first], [second]) => compare(first, second)).map(([segment, people]) => ({ segment, people: [...people].sort(compare) })),
      people: [...segmentsByPerson].sort(([first], [second]) => compare(first, second)).map(([person, segments]) => ({ person, segments: [...segments].sort(compare) })),
      epicsByPerson: [...epicsByPerson].sort(([first], [second]) => compare(first, second)).map(([person, epics]) => ({ person, epics: [...epics].sort(compare) })),
    };
  }

  function renderPeopleStats(stats, escHtml) {
    const renderRows = (rows, firstValue, secondValue) => rows.length
      ? rows.map(row => `<tr><td>${escHtml(firstValue(row))}</td><td>${escHtml(secondValue(row))}</td></tr>`).join('')
      : '<tr><td colspan="2">Inga aktiva tickets i perioden.</td></tr>';
    return `<div class="activity-stats-grid">
      <section class="activity-stats-section" aria-labelledby="activityStatsBySegmentTitle">
        <h2 id="activityStatsBySegmentTitle">Personer per gruppering</h2>
        <table class="activity-stats-table"><thead><tr><th scope="col">Gruppering</th><th scope="col">Personer</th></tr></thead><tbody>${renderRows(stats.segments, row => row.segment, row => row.people.join(', ') || '–')}</tbody></table>
      </section>
      <section class="activity-stats-section" aria-labelledby="activityStatsByPersonTitle">
        <h2 id="activityStatsByPersonTitle">Gruppering per person</h2>
        <table class="activity-stats-table"><thead><tr><th scope="col">Person</th><th scope="col">Gruppering</th></tr></thead><tbody>${renderRows(stats.people, row => row.person, row => row.segments.join(', ') || '–')}</tbody></table>
      </section>
      <section class="activity-stats-section" aria-labelledby="activityStatsByEpicTitle">
        <h2 id="activityStatsByEpicTitle">Epics per person</h2>
        <table class="activity-stats-table"><thead><tr><th scope="col">Person</th><th scope="col">Epics</th></tr></thead><tbody>${renderRows(stats.epicsByPerson || [], row => row.person, row => row.epics.join(', ') || '–')}</tbody></table>
      </section>
    </div>`;
  }

  function segmentLabelForItem(item, itemById, helpers) {
    const visited = new Set();
    let current = item;
    while (current) {
      const currentId = Number(current.id || 0);
      if (visited.has(currentId)) break;
      visited.add(currentId);
      if (helpers.isEpic(current)) return helpers.groupLabel(current);
      current = itemById.get(Number(helpers.getParentId(current) || 0));
    }
    return helpers.groupLabel(item);
  }

  function epicLabelForItem(item, itemById, helpers) {
    const visited = new Set();
    let current = item;
    while (current) {
      const currentId = Number(current.id || 0);
      if (visited.has(currentId)) break;
      visited.add(currentId);
      if (helpers.isEpic(current)) return String(current.fields?.['System.Title'] || `#${currentId}`).trim();
      current = itemById.get(Number(helpers.getParentId(current) || 0));
    }
    return '';
  }

  function renderViewTabs(activeView = 'tickets') {
    return `<div class="backlog-view-mode activity-view-mode" role="group" aria-label="Aktivitetsvy">
      <button type="button" class="backlog-view-mode-btn${activeView === 'tickets' ? ' active' : ''}" id="activityViewTabTickets" aria-pressed="${activeView === 'tickets'}" onclick="activitySetView('tickets')">Tickets</button>
      <button type="button" class="backlog-view-mode-btn${activeView === 'commits' ? ' active' : ''}" id="activityViewTabCommits" aria-pressed="${activeView === 'commits'}" onclick="activitySetView('commits')">Git</button>
    </div>`;
  }

  global.DevOpsActivityTabView = Object.freeze({ renderTab, renderShell, renderViewTabs, buildPeopleStats, renderPeopleStats, segmentLabelForItem, epicLabelForItem });
})(window);