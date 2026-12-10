(function initializeDevOpsSprintGoalsView(global) {
  function renderFocusRow(row, helpers) {
    const item = row.item;
    const isStory = row.type === 'story';
    const rowFocusIterPath = helpers.focusIterPathForItem(item);
    const rowFocusIterIdentity = helpers.focusIterIdentityForItem(item);
    const currentIterPath = String(item.fields['System.IterationPath'] || '').replace(/\//g, '\\').trim();
    const currentIterIdentity = currentIterPath ? helpers.sprintPathIdentity(currentIterPath) : '';
    const isInFocusIteration = currentIterIdentity && rowFocusIterIdentity && currentIterIdentity === rowFocusIterIdentity;
    const hasGoalLink = helpers.linkedTicketIds.has(item.id);
    const currentIter = currentIterPath.split('\\').pop() || '–';
    const iterTrunc = currentIter.length > 20 ? currentIter.slice(0, 20) + '…' : currentIter;
    const iterDisplay = isInFocusIteration ? iterTrunc : `<span style="opacity:0.72;">${iterTrunc}</span>`;
    const linkMarker = hasGoalLink
      ? '<span style="position:absolute;top:-3px;right:-3px;width:7px;height:7px;border-radius:999px;background:var(--accent);border:1px solid var(--surface2);" title="Länkad till sprintmål"></span>'
      : '';
    const iterStyle = isInFocusIteration
      ? 'flex-shrink:0;font-size:0.74rem;color:var(--st-warn-ink);cursor:pointer;padding:2px 7px;border-radius:999px;border:1px solid var(--st-warn-ink);background:var(--st-warn-bg);font-weight:600;'
      : `flex-shrink:0;font-size:0.75rem;color:${rowFocusIterPath ? 'var(--muted)' : 'color-mix(in srgb, var(--muted) 60%, transparent)'};cursor:${rowFocusIterPath ? 'pointer' : 'not-allowed'};padding:2px 4px;border-radius:3px;border:1px solid ${rowFocusIterPath ? 'color-mix(in srgb, var(--accent) 20%, transparent)' : 'color-mix(in srgb, var(--muted) 18%, transparent)'};`;
    const iterTitle = rowFocusIterPath
      ? 'Klicka: sätt iteration. Dra till sprintmål: länka ticket'
      : 'Ingen matchande fokus-sprint i detta projekt';
    return helpers.renderHierarchyCell(item, {
      type: row.type,
      width: '100%',
      height: 36,
      borderRight: 'none',
      hasChildren: helpers.rowHasChildren(item, row.type),
      rowExtraStyle: 'border-bottom:1px solid color-mix(in srgb, var(--muted) 8%, transparent);font-size:0.86rem;',
      trailingHtml: `<span class="sprint-focus-iter-col" draggable="true" data-item-id="${item.id}" data-focus-iter="${helpers.escHtml(rowFocusIterPath)}" ondragstart="sprintFocusChipDragStart(event, ${item.id})" ondragend="sprintFocusChipDragEnd()" style="${iterStyle}${isStory && rowFocusIterPath ? '' : 'cursor:inherit;'}position:relative;" title="${iterTitle}">${iterDisplay}${linkMarker}</span>`,
    });
  }

  function renderFocusSections(groupedSections, unlinkedRows, renderRow, escHtml) {
    const groupedHtml = (groupedSections || []).map(({ goal, rows }) => {
      const goalTitle = goal.fields['System.Title'] || `Sprintmål #${goal.id}`;
      return `<div style="border-bottom:1px solid var(--border);">
        <div style="padding:8px 10px;background:color-mix(in srgb, var(--accent) 8%, transparent);border-bottom:1px solid var(--border);font-size:0.75rem;font-weight:700;color:var(--text);display:flex;justify-content:space-between;gap:8px;">
          <span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escHtml(goalTitle)}</span>
          <span style="font-family:var(--font-mono);color:var(--muted);">${rows.length}</span>
        </div>
        <div>${rows.length ? rows.map(renderRow).join('') : '<div style="padding:8px 10px;color:var(--muted);font-size:0.78rem;">Inga länkade epics/features/stories</div>'}</div>
      </div>`;
    }).join('');
    const unlinkedHtml = `<div style="border-bottom:1px solid var(--border);">
      <div style="padding:8px 10px;background:color-mix(in srgb, var(--muted) 12%, transparent);border-bottom:1px solid var(--border);font-size:0.72rem;font-weight:700;color:var(--muted);">Ej länkade</div>
      <div>${unlinkedRows.length ? unlinkedRows.map(renderRow).join('') : '<div style="padding:8px 10px;color:var(--muted);font-size:0.78rem;">Inga</div>'}</div>
    </div>`;
    return groupedHtml + unlinkedHtml;
  }

  function renderFocusRows(rows, groupByGoal, groupedSections, unlinkedRows, renderRow, escHtml) {
    if (groupByGoal) return renderFocusSections(groupedSections, unlinkedRows, renderRow, escHtml);
    return (rows || []).map(row => {
      if (row.type === 'group') {
        return `<div style="padding:4px 10px 2px;font-size:0.68rem;font-weight:700;color:var(--muted);letter-spacing:0;font-family:var(--font-ui);border-top:1px solid var(--border);background:var(--surface);">${escHtml(row.label)}</div>`;
      }
      return renderRow(row);
    }).join('');
  }

  function renderFocusPanel(options) {
    const { rowsHtml, allExpanded, groupByGoal, onlyCurrent, groupMode } = options;
    return `<div style="min-width:562px;max-width:702px;background:var(--surface2);border:1px solid var(--border);border-radius:8px;display:flex;flex-direction:column;overflow:hidden;">
      <div style="padding:6px 10px;border-bottom:1px solid var(--border);display:flex;align-items:center;justify-content:space-between;gap:8px;">
        <span style="font-family:var(--font-ui);font-size:0.65rem;letter-spacing:0;color:var(--muted);">Epics & Features</span>
        <div style="display:flex;gap:4px;">
          <button class="btn btn-outline sprint-focus-collapse-btn" data-all-expanded="${allExpanded ? '1' : '0'}" style="width:auto;min-width:28px;padding:2px 6px;font-size:0.8rem;line-height:1.2;" title="${allExpanded ? 'Kollapsa allt' : 'Expandera allt'}" aria-label="${allExpanded ? 'Kollapsa allt' : 'Expandera allt'}">${allExpanded ? '▾' : '▸'}</button>
          <button class="btn btn-outline sprint-focus-group-btn ${groupByGoal ? 'active' : ''}" style="width:auto;padding:2px 8px;font-size:0.72rem;line-height:1.2;${groupByGoal ? 'border-color:var(--accent);color:var(--accent);' : ''}" title="Gruppera per sprintmål">${groupByGoal ? 'Grupperat: mål' : 'Gruppera: mål'}</button>
          <button class="btn btn-outline sprint-focus-list-filter-btn ${onlyCurrent ? 'active' : ''}" style="width:auto;padding:2px 8px;font-size:0.72rem;line-height:1.2;${onlyCurrent ? 'border-color:var(--accent);color:var(--accent);' : ''}">${onlyCurrent ? 'Visar: endast i sprint' : 'Filtrera: endast i sprint'}</button>
          <button class="btn btn-outline sprint-focus-refresh-btn" style="width:auto;padding:2px 8px;font-size:0.72rem;line-height:1.2;" title="Uppdatera alla data">🔄</button>
        </div>
      </div>
      <div style="padding:4px 8px;border-bottom:1px solid var(--border);display:flex;align-items:center;gap:4px;background:var(--surface);flex-shrink:0;">
        <span style="font-family:var(--font-ui);font-size:0.65rem;color:var(--muted);margin-right:2px;">Gruppera:</span>
        ${['projekt', 'ao', 'roadmap', 'maconomy'].map(key => {
          const label = { projekt: 'Projekt', ao: 'Affärsområde', roadmap: 'Roadmap', maconomy: 'Maconomy' }[key];
          return `<button class="group-btn sprint-focus-listgroup-btn${groupMode === key ? ' active' : ''}" data-sfgmode="${key}" style="font-size:0.7rem;padding:1px 7px;">${label}</button>`;
        }).join('')}
      </div>
      <div style="flex:1;overflow-y:auto;">${rowsHtml || '<div style="padding:10px;font-size:0.8rem;color:var(--muted);">Ingen</div>'}</div>
    </div>`;
  }

  function buildFocusPanelHtml(items, columnModel, cardsByPath, state, helpers) {
    const {
      hasFocusMode,
      displayColumnKeys,
      columnKeys,
      sprintPhaseByColumnKey,
    } = columnModel;
    if (!hasFocusMode) return '';

    let epics = helpers.getEpicItems(items);
    const features = helpers.getFeatureItems(items)
      .filter(item => !helpers.excludedStates.some(excluded => helpers.workItemStateLower(item).includes(excluded)));
    epics = epics.filter(item => !helpers.excludedStates.some(excluded => helpers.workItemStateLower(item).includes(excluded)));
    const storyItems = helpers.getStoryItems(items)
      .filter(item => !helpers.excludedStates.some(excluded => helpers.workItemStateLower(item).includes(excluded)));

    const focusIterationContext = helpers.buildFocusIterationContext({
      focusPath: state.focusPath,
      focusPhase: state.focusPhase,
      displayColumnKeys,
      columnKeys,
      sprintPhaseByColumnKey,
    }, {
      getMeta: helpers.sprintColumnMetaForPath,
      isBacklogPathKey: helpers.sprintIsBacklogPathKey,
      getProject: helpers.workItemProject,
      sprintPathIdentity: helpers.sprintPathIdentity,
    });
    const { focusIterPathForItem, focusIterIdentityForItem } = focusIterationContext;

    const focusHierarchyModel = helpers.buildFocusHierarchyRows(epics, features, storyItems, state.focusListGroupMode, {
      workItemProject: helpers.workItemProject,
      roadmapValue: helpers.roadmapValue,
      getMaconomyName: helpers.getMaconomyName,
      getParentId: helpers.workItemParentId,
      buildGroupedHierarchyRows: helpers.buildGroupedHierarchyRows,
      isFeatureExpanded: helpers.isFeatureExpanded,
    });
    const rows = focusHierarchyModel.rows;
    const visibleTicketIds = rows.map(row => Number(row.item?.id)).filter(Boolean);
    if (visibleTicketIds.length) {
      helpers.sprintLoadGoalLinkMarkers(visibleTicketIds)
        .then(changed => {
          if (changed && helpers.isSprintTabActive()) helpers.scheduleSprintRender();
        })
        .catch(() => {});
    }

    const rowsToRender = state.focusListOnlyCurrent
      ? rows.filter(row => {
          const item = row.item;
          if (!item) return false;
          const currentIterPath = String(item.fields['System.IterationPath'] || '').replace(/\//g, '\\').trim();
          const currentIterIdentity = currentIterPath ? helpers.sprintPathIdentity(currentIterPath) : '';
          const targetFocusIdentity = focusIterIdentityForItem(item);
          return currentIterIdentity && targetFocusIdentity && currentIterIdentity === targetFocusIdentity;
        })
      : rows;

    const renderRow = row => renderFocusRow(row, {
      focusIterPathForItem,
      focusIterIdentityForItem,
      sprintPathIdentity: helpers.sprintPathIdentity,
      linkedTicketIds: state.linkedTicketIds,
      rowHasChildren: (item, type) => helpers.hierarchyRowHasChildren(item, type, features, storyItems),
      renderHierarchyCell: helpers.hierarchyListCellHtml,
      escHtml: helpers.escHtml,
    });

    let groupedSections = [];
    let unlinkedRows = [];
    if (state.focusGroupByGoal) {
      const focusedGoalCards = (cardsByPath[state.focusPath] || []).filter(helpers.sprintGoalType).sort(helpers.sprintSortByRank);
      const focusGroupModel = helpers.sprintGoalsData.buildGoalLinkedRows(
        rowsToRender,
        focusedGoalCards,
        features,
        storyItems,
        state.ticketGoalLinkMap,
        helpers.workItemParentId,
      );
      groupedSections = focusGroupModel.groupedSections;
      unlinkedRows = focusGroupModel.unlinkedRows;
    }
    const rowsHtml = renderFocusRows(rowsToRender, state.focusGroupByGoal, groupedSections, unlinkedRows, renderRow, helpers.escHtml);
    const allExpanded = epics.length > 0 && features.length > 0
      ? epics.every(item => helpers.expandedEpicIds.has(item.id)) && features.every(item => helpers.expandedFeatureIds.has(item.id))
      : (epics.length > 0 ? epics.every(item => helpers.expandedEpicIds.has(item.id)) : features.every(item => helpers.expandedFeatureIds.has(item.id)));

    return renderFocusPanel({
      rowsHtml,
      allExpanded,
      groupByGoal: state.focusGroupByGoal,
      onlyCurrent: state.focusListOnlyCurrent,
      groupMode: state.focusListGroupMode,
    });
  }

  function renderBoardHtml(state, options, helpers) {
    const { items, teams, goalCount, columnModel, cardsByPath } = options;
    const {
      sprintGoalsData,
      sprintColumnMetaForPath,
      sprintFormatDate,
      sprintStateIterationsCatalog,
      workItemProject,
      sprintIsIterationLikePath,
      sprintIsBacklogPathKey,
      sprintPathIdentity,
      sprintBacklogPathKey,
      sprintSortByRank,
      sprintGoalIsDone,
      sprintGoalLinkedTicketItems,
      hierarchyListCellHtml,
      sprintBacklogProjectFromKey,
      escHtml,
      sprintBuildCreateSprintCardHtml,
      sprintBuildCreateSprintButtonsHtml,
      focusPanelHelpers,
      sprintBuildContentHtml,
      sprintBuildToolbarHtml,
    } = helpers;
    const {
      aliasesByColumnKey,
      sprintPhaseByColumnKey,
      columnKeys,
      hasFocusMode,
      displayColumnKeys,
    } = columnModel;
    const columnDateText = pathKey => sprintGoalsData.formatColumnDateText(pathKey, aliasesByColumnKey, {
      getMeta: sprintColumnMetaForPath,
      formatDate: sprintFormatDate,
      iterationCatalog: sprintStateIterationsCatalog,
    });
    const columnHtmlEntries = renderColumnEntries(displayColumnKeys, {
      sprintPhaseByPath: sprintPhaseByColumnKey,
      inlineCreatePath: state.inlineCreatePath,
      focusPath: state.focusPath,
      focusPhase: state.focusPhase,
      hasFocusMode,
      showGoalTicketGroups: state.showGoalTicketGroups,
      inlineEditItemId: state.inlineEditItemId,
      cardsByPath,
    }, {
      columnMetaForPath: sprintColumnMetaForPath,
      columnDateText,
      isBacklogPathKey: sprintIsBacklogPathKey,
      isGoalDone: sprintGoalIsDone,
      getLinkedTickets: sprintGoalLinkedTicketItems,
      renderHierarchyCell: hierarchyListCellHtml,
      backlogProjectFromKey: sprintBacklogProjectFromKey,
      escHtml,
    });
    const allColumnsHtml = renderColumns(columnHtmlEntries, {
      focusPath: state.focusPath,
      focusPhase: state.focusPhase,
      hasFocusMode,
      displayColumnKeys,
    }, {
      isBacklogPathKey: sprintIsBacklogPathKey,
      buildCreateSprintCardHtml: sprintBuildCreateSprintCardHtml,
      buildCreateSprintButtonsHtml: sprintBuildCreateSprintButtonsHtml,
      escHtml,
    });
    const leftPanelHtml = buildFocusPanelHtml(items, columnModel, cardsByPath, state, focusPanelHelpers);
    const contentHtml = sprintBuildContentHtml(hasFocusMode, leftPanelHtml, allColumnsHtml);
    const currentSprintFocusPath = state.focusPhase === 'Nu' && state.focusPath
      ? state.focusPath
      : (columnKeys.find(key => (sprintPhaseByColumnKey.get(key) || '') === 'Nu') || '');
    const toolbarHtml = sprintBuildToolbarHtml(teams, goalCount, hasFocusMode, currentSprintFocusPath);

    return `<div style="display:flex;flex-direction:column;height:100%;overflow:hidden;">
      ${toolbarHtml}
      ${contentHtml}
    </div>`;
  }

  function renderColumnEntries(displayColumnKeys, options, helpers) {
    const {
      sprintPhaseByPath,
      inlineCreatePath,
      focusPath,
      focusPhase,
      hasFocusMode,
      showGoalTicketGroups,
      inlineEditItemId,
      cardsByPath,
    } = options;
    const {
      columnMetaForPath,
      columnDateText,
      isBacklogPathKey,
      isGoalDone,
      getLinkedTickets,
      renderHierarchyCell,
      backlogProjectFromKey,
      escHtml,
    } = helpers;

    return displayColumnKeys.map(pathKey => {
      const meta = columnMetaForPath(pathKey);
      const dateText = columnDateText(pathKey);
      const phaseText = sprintPhaseByPath.get(pathKey) || '';
      const isInlineCreate = inlineCreatePath === pathKey;
      const isFocused = focusPath === pathKey || (!!focusPhase && phaseText === focusPhase);
      const isBacklog = isBacklogPathKey(pathKey) || pathKey === '__backlog__';
      const columnProject = String(meta.project || '').trim();

      const cards = (cardsByPath[pathKey] || []).map(item => {
        const fields = item.fields;
        const title = fields['System.Title'] || 'Untitled';
        const isDone = isGoalDone(item);
        const isInlineEdit = inlineEditItemId === item.id;
        const linkedTickets = showGoalTicketGroups ? getLinkedTickets(item.id) : [];
        const linkedTicketsHtml = !showGoalTicketGroups
          ? ''
          : `<div class="sprint-linked-tickets-wrap">
              <div class="sprint-linked-tickets-label">Länkade tickets ${linkedTickets.length ? `(${linkedTickets.length})` : ''}</div>
              ${linkedTickets.length
                ? linkedTickets.map(ticket => {
                    const workItemType = String(ticket.fields['System.WorkItemType'] || '').toLowerCase().trim();
                    const type = workItemType === 'feature' ? 'feature' : (workItemType === 'user story' ? 'story' : 'epic');
                    return renderHierarchyCell(ticket, {
                      type,
                      width: '100%',
                      height: 32,
                      borderRight: 'none',
                      hasChildren: false,
                      rowExtraStyle: 'border-bottom:1px solid color-mix(in srgb, var(--muted) 8%, transparent);font-size:0.84rem;'
                    });
                  }).join('')
                : '<div class="sprint-linked-tickets-empty">Inga länkade tickets</div>'}
            </div>`;
        return `<div class="sprint-goal-card-drop-target sprint-goal-card" data-goal-id="${item.id}" draggable="${isInlineEdit ? 'false' : 'true'}" ${isInlineEdit ? '' : `ondragstart="sprintDragStart(event, ${item.id})" ondragend="sprintDragEnd()" ondrop="sprintDropOnGoalCard(event, ${item.id})" ondragover="sprintGoalCardDragOver(event, ${item.id})" ondragleave="sprintGoalCardDragLeave(event)"`} style="border:1px solid ${isDone ? 'color-mix(in srgb, var(--st-ok-ink) 55%, transparent)' : 'var(--border)'};cursor:${isInlineEdit ? 'text' : 'grab'};${isDone ? 'box-shadow:inset 0 0 0 1px color-mix(in srgb, var(--st-ok-ink) 25%, transparent);' : ''}" onclick="sprintStartInlineEdit(event, ${item.id})">
          <div class="sprint-goal-card-row">
            ${isInlineEdit
              ? `<input id="sprintInlineEditInput-${item.id}" data-item-id="${item.id}" class="col-filter sprint-goal-title-input" value="${escHtml(title)}" onkeydown="sprintInlineEditKeyDown(event)" onblur="sprintInlineEditBlur(event)" onclick="event.stopPropagation()" />`
              : `<div class="sprint-goal-title${isDone ? ' done' : ''}" style="color:${isDone ? 'var(--muted)' : 'var(--text)'};">${title}</div>`}
            <div class="sprint-goal-actions">
              <button class="btn btn-outline btn-sm-icon${isDone ? ' success' : ''}" title="${isDone ? 'Avmarkera klar' : 'Markera klar'}" onclick="sprintToggleGoalDone(event, ${item.id})">${isDone ? '✓' : '○'}</button>
              <button class="btn btn-outline btn-sm-icon text-sm" title="Ta bort" onclick="sprintDeleteGoal(event, ${item.id})">×</button>
            </div>
          </div>
          ${linkedTicketsHtml}
        </div>`;
      }).join('');

      const columnStyle = isFocused && focusPath
        ? 'min-width:400px;max-width:600px;flex:1 1 100%;'
        : 'min-width:280px;max-width:340px;flex:1;';
      const cardsListMaxHeight = showGoalTicketGroups ? 'none' : 'calc(100vh - 320px)';
      const html = `<div class="sprint-col-shell" style="${columnStyle}border:1px solid ${isFocused ? 'var(--accent)' : 'var(--border)'};">
        <div class="sprint-col-header${hasFocusMode ? ' sprint-col-focus-surface' : ''}" ${hasFocusMode ? `data-focus-path="${escHtml(pathKey)}"` : ''}>
          ${columnProject ? `<div class="sprint-col-project">${escHtml(columnProject)}</div>` : ''}
          <div class="sprint-col-title-row">
            ${hasFocusMode
              ? `<button type="button" class="sprint-col-title-wrap sprint-col-focus-target" data-focus-path="${escHtml(pathKey)}" title="Fokusera på denna sprint">
                  <span>${meta.name}</span>
                  ${phaseText ? `<span class="sprint-col-phase-pill ${phaseText === 'Prev' ? 'prev' : (phaseText === 'Nu' ? 'nu' : (phaseText === 'Nästa' ? 'nasta' : ''))}">${phaseText}</span>` : ''}
                </button>`
              : `<span class="sprint-col-title-wrap">
                  <span>${meta.name}</span>
                  ${phaseText ? `<span class="sprint-col-phase-pill ${phaseText === 'Prev' ? 'prev' : (phaseText === 'Nu' ? 'nu' : (phaseText === 'Nästa' ? 'nasta' : ''))}">${phaseText}</span>` : ''}
                </span>`}
            <div class="sprint-col-actions">
              ${(hasFocusMode && isFocused) ? `<button class="btn btn-outline sprint-goal-group-inline-btn btn-sm-icon${showGoalTicketGroups ? ' active' : ''}${showGoalTicketGroups ? ' text-accent2-sm' : ''}" title="Visa eller dölj länkade issues i sprintmål">Visa issues</button>` : ''}
              <span class="sprint-col-count">${(cardsByPath[pathKey] || []).length}</span>
              ${!isBacklog ? `<button class="btn btn-outline sprint-edit-btn btn-sm-icon text-sm" data-edit-path="${escHtml(pathKey)}" title="Redigera sprint" aria-label="Redigera sprint">✎</button>` : ''}
            </div>
          </div>
          ${dateText ? `<div class="sprint-col-date">${dateText}</div>` : ''}
        </div>
        <div class="sprint-col-list" style="max-height:${cardsListMaxHeight};" data-sprint-path="${escHtml(pathKey)}" ondragover="event.preventDefault()" ondrop="sprintDropOnColumn(event)">
          ${cards || '<span class="sprint-empty-issues">Inga issues</span>'}
          ${isInlineCreate
            ? `<input id="sprintInlineCreateInput" data-sprint-path="${escHtml(pathKey)}" class="col-filter sprint-inline-create-input" placeholder="Ny Sprint goal..." onkeydown="sprintInlineCreateKeyDown(event)" onblur="sprintInlineCreateBlur(event)" />`
            : `<button class="btn btn-outline sprint-inline-create-btn" data-sprint-path="${escHtml(pathKey)}" onclick="sprintStartInlineCreate(this.getAttribute('data-sprint-path'))">+ Lägg till</button>`}
        </div>
      </div>`;

      return {
        pathKey,
        project: columnProject || (isBacklog ? backlogProjectFromKey(pathKey) : ''),
        phaseText,
        html,
      };
    });
  }

  function renderColumns(columnEntries, options, helpers) {
    const { focusPath, focusPhase, hasFocusMode, displayColumnKeys } = options;
    const { isBacklogPathKey, buildCreateSprintCardHtml, buildCreateSprintButtonsHtml, escHtml } = helpers;
    const columnsHtml = (focusPath && !focusPhase)
      ? columnEntries.map(column => column.html).join('')
      : (() => {
          const byProject = new Map();
          columnEntries.forEach(column => {
            const project = String(column.project || '').trim() || 'Övrigt';
            if (!byProject.has(project)) byProject.set(project, []);
            byProject.get(project).push(column);
          });

          const laneOrder = [...byProject.keys()].sort((first, second) => first.localeCompare(second, 'sv-SE', { numeric: true, sensitivity: 'base' }));
          const lanes = laneOrder.map(project => {
            const columns = byProject.get(project) || [];
            const createButton = hasFocusMode ? '' : buildCreateSprintCardHtml(project, displayColumnKeys);
            let renderColumns = columns;

            if (!hasFocusMode) {
              const backlog = columns.find(column => isBacklogPathKey(column.pathKey) || column.pathKey === '__backlog__') || null;
              const byPhase = phase => columns.find(column => String(column.phaseText || '').trim() === phase) || null;
              const previous = byPhase('Prev');
              const current = byPhase('Nu');
              const next = byPhase('Nästa');
              const used = new Set([backlog, previous, current, next].filter(Boolean).map(column => column.pathKey));
              const extras = columns.filter(column => !used.has(column.pathKey));
              renderColumns = [backlog, previous, current, next, ...extras].filter(Boolean);
            }

            const placeholder = '<div style="min-width:280px;max-width:340px;flex:1;opacity:0;pointer-events:none;user-select:none;">&nbsp;</div>';
            const columnHtml = !hasFocusMode
              ? (() => {
                  const backlog = renderColumns.find(column => isBacklogPathKey(column.pathKey) || column.pathKey === '__backlog__') || null;
                  const previous = renderColumns.find(column => String(column.phaseText || '').trim() === 'Prev') || null;
                  const current = renderColumns.find(column => String(column.phaseText || '').trim() === 'Nu') || null;
                  const next = renderColumns.find(column => String(column.phaseText || '').trim() === 'Nästa') || null;
                  const used = new Set([backlog, previous, current, next].filter(Boolean).map(column => column.pathKey));
                  const extras = renderColumns.filter(column => !used.has(column.pathKey));
                  return [
                    backlog ? backlog.html : placeholder,
                    previous ? previous.html : placeholder,
                    current ? current.html : placeholder,
                    next ? next.html : placeholder,
                    ...extras.map(column => column.html),
                  ].join('');
                })()
              : renderColumns.map(column => column.html).join('');

            return `<section style="display:flex;flex-direction:column;gap:8px;min-width:0;">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:0 2px;">
                <div style="font-family:var(--font-ui);font-size:0.72rem;letter-spacing:0;color:var(--muted);">${escHtml(project)}</div>
                <span></span>
              </div>
              <div style="display:flex;gap:12px;align-items:flex-start;overflow-x:auto;padding-bottom:4px;">
                ${columnHtml}
                ${createButton}
              </div>
            </section>`;
          }).join('');

          return `<div style="display:flex;flex-direction:column;gap:14px;min-width:0;width:100%;">${lanes}</div>`;
        })();

    const createSprintButtons = hasFocusMode ? buildCreateSprintButtonsHtml(displayColumnKeys, true) : '';
    return columnsHtml + (createSprintButtons
      ? `<div style="display:flex;flex-wrap:wrap;gap:12px;align-items:flex-start;">${createSprintButtons}</div>`
      : '');
  }

  global.DevOpsSprintGoalsView = Object.freeze({ renderFocusRow, renderFocusSections, renderFocusRows, renderFocusPanel, buildFocusPanelHtml, renderBoardHtml, renderColumnEntries, renderColumns });
})(window);
