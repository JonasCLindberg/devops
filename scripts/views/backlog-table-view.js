(function initializeDevOpsBacklogTableView(global) {
  function renderControlBar(options, helpers) {
    const {
      groupMode,
      globalEditMode,
      selectedEpicIds,
      bulkField,
      bulkValue,
      bulkSaving,
      bulkMessage,
      bulkFields,
    } = options;
    const { groupingToolbarHtml, escHtml } = helpers;
    const field = bulkFields[bulkField];
    const disabled = bulkSaving ? 'disabled' : '';
    const valueInput = field.options
      ? `<select class="col-filter" style="width:auto;max-width:100%;" aria-label="Gemensamt värde" ${disabled} onchange="backlogState.bulkValue=this.value;renderBacklogControlBar()"><option value="" disabled ${!bulkValue ? 'selected' : ''}>Välj värde</option>${field.options.map(value => `<option value="${escHtml(value)}" ${bulkValue === value ? 'selected' : ''}>${escHtml(value)}</option>`).join('')}</select>`
      : `<input class="col-filter" style="width:180px;max-width:100%;" aria-label="Gemensamt värde" placeholder="Tags" value="${escHtml(bulkValue)}" ${disabled} oninput="backlogState.bulkValue=this.value;document.getElementById('backlogBulkSave').disabled=backlogState.bulkSaving||!backlogState.selectedEpicIds.size||!this.value.trim()">`;
    const groupingToolbar = groupingToolbarHtml({
      groupMode,
      modeVarName: 'backlogState.groupMode',
      renderFnName: 'renderTable',
      buttonIdPrefix: 'grp-',
      styleExtra: 'padding:0;',
    });
    if (!globalEditMode) return groupingToolbar;

    return groupingToolbar + `<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:8px;">
      <span style="font-size:.76rem;">${selectedEpicIds.size} epics valda</span>
      <select class="col-filter" style="width:auto;max-width:100%;" aria-label="Fält för massredigering" ${disabled} onchange="backlogState.bulkField=this.value;backlogState.bulkValue='';renderBacklogControlBar()">${Object.entries(bulkFields).map(([key, config]) => `<option value="${key}" ${key === bulkField ? 'selected' : ''}>${escHtml(config.label)}</option>`).join('')}</select>
      ${valueInput}
      <button id="backlogBulkSave" class="btn btn-outline" style="width:auto;padding:5px 8px;" ${bulkSaving || !selectedEpicIds.size || !bulkValue.trim() ? 'disabled' : ''} onclick="backlogSaveBulkField()">Spara på valda</button>
      <button class="btn btn-outline" style="width:auto;padding:5px 8px;" ${disabled} onclick="backlogSelectVisibleEpics(false)">Avmarkera</button>
      <span role="status" style="font-size:.76rem;overflow-wrap:anywhere;">${escHtml(bulkMessage)}</span>
    </div>`;
  }

  function buildHeaderModel(items, visibleEpics, options, helpers) {
    const {
      globalEditMode,
      expandedEpicIds,
      selectedEpicIds,
      bulkSaving,
      columnFilters,
      roadmapValues,
      valueAreas,
    } = options;
    const { hierarchyListActionsHtml, hierarchyListMainHeaderHtml, escHtml } = helpers;
    const allExpanded = visibleEpics.length > 0 && visibleEpics.every(epic => expandedEpicIds.has(epic.id));
    const listActions = hierarchyListActionsHtml({
      allExpanded,
      buttonStyle: 'width:auto;padding:3px 8px;font-size:0.72rem;line-height:1.1;',
      wrapStyle: 'padding-right:8px;',
    });
    const label = globalEditMode
      ? `<label style="display:flex;align-items:center;gap:6px;"><input type="checkbox" aria-label="Välj alla synliga epics" ${visibleEpics.length && visibleEpics.every(item => selectedEpicIds.has(item.id)) ? 'checked' : ''} ${bulkSaving || !visibleEpics.length ? 'disabled' : ''} onchange="backlogSelectVisibleEpics(this.checked)">Epic</label>`
      : 'Epic';
    const listHeaderHtml = hierarchyListMainHeaderHtml({
      listActions,
      label,
      labelStyle: "flex:1;font-family:'IBM Plex Mono',monospace;font-size:0.64rem;text-transform:uppercase;color:var(--muted);",
    });
    const sprintOptions = [...new Set((items || [])
      .map(item => String(item?.fields?.['System.IterationPath'] || '').trim())
      .filter(Boolean)
      .map(path => (path.split('\\').filter(Boolean).pop() || path).trim())
      .filter(Boolean))]
      .sort((first, second) => first.localeCompare(second, 'sv-SE', { numeric: true, sensitivity: 'base' }));

    return {
      listHeaderHtml,
      workItemTypes: ['Epic', 'Feature', 'User Story', 'Task', 'Bug'],
      tshirtSizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'],
      roadmapValues,
      superEpics: [...new Set((items || []).map(item => item.fields['Custom.SuperEpic']).filter(Boolean))].sort(),
      targetApps: [...new Set((items || []).map(item => item.fields['Custom.Targetapps']).filter(Boolean))].sort(),
      sprints: sprintOptions,
      customTypes: ['Underhåll', 'Projekt', 'Förbättring'],
      valueAreas,
      columnFilters,
      escHtml,
    };
  }

  function renderShell(options) {
    const {
      listWidth,
      listHeaderHtml,
      rowsHtml,
      emptyHtml,
      workItemTypes,
      tshirtSizes,
      roadmapValues,
      superEpics,
      targetApps,
      sprints,
      customTypes,
      valueAreas,
      columnFilters,
      escHtml,
    } = options;
    return `<table class="backlog-standard-list backlog-with-description" style="--backlog-list-w:${listWidth}px;">
      <thead>
        <tr>
          <th class="backlog-title-header">${listHeaderHtml}</th>
          <th data-col="id">ID</th>
          <th data-col="typ">Typ</th>
          <th class="backlog-description-cell">Desc.</th>
          <th data-col="effort">Effort</th>
          <th data-col="tshirt">T-shirt</th>
          <th data-col="remaining">Remaining</th>
          <th data-col="roadmap">Roadmap</th>
          <th data-col="milestone">Milestone</th>
          <th data-col="superepic">Super Epic</th>
          <th data-col="maconomy">Maconomy</th>
          <th data-col="targetapps">Target Apps</th>
          <th data-col="status">Status</th>
          <th data-col="tags">Tags</th>
          <th data-col="sprint">Sprint</th>
          <th data-col="customtyp">Typ</th>
          <th data-col="valuearea">Affärsområde</th>
          <th data-col="app">App</th>
          <th data-col="andrad">Ändrad</th>
        </tr>
        <tr class="filter-row">
          <th></th>
          <th data-col="id"></th>
          <th data-col="typ"><select class="col-filter" data-fcol="typ" onchange="setColFilter('typ',this.value)">
            <option value="">Alla</option>
            ${workItemTypes.map(type => `<option value="${type.toLowerCase()}">${type}</option>`).join('')}
          </select></th>
          <th class="backlog-description-cell"></th>
          <th data-col="effort"></th>
          <th data-col="tshirt"><select class="col-filter" data-fcol="tshirt" onchange="setColFilter('tshirt',this.value)">
            <option value="">Alla</option>
            ${tshirtSizes.map(size => `<option value="${size.toLowerCase()}">${size}</option>`).join('')}
          </select></th>
          <th data-col="remaining"></th>
          <th data-col="roadmap"><select class="col-filter" data-fcol="roadmap" onchange="setColFilter('roadmap',this.value)">
            <option value="">Alla</option>
            ${roadmapValues.map(value => `<option value="${value.toLowerCase()}">${value}</option>`).join('')}
          </select></th>
          <th data-col="milestone"><input class="col-filter" data-fcol="milestone" placeholder="Milestone…" oninput="setColFilterDebounced('milestone',this.value)"></th>
          <th data-col="superepic"><select class="col-filter" data-fcol="superepic" onchange="setColFilter('superepic',this.value)">
            <option value="">Alla</option>
            ${superEpics.map(value => `<option value="${value.toLowerCase()}">${value}</option>`).join('')}
          </select></th>
          <th data-col="maconomy"><input class="col-filter" data-fcol="maconomy" placeholder="Maconomy…" oninput="setColFilterDebounced('maconomy',this.value)"></th>
          <th data-col="targetapps"><select class="col-filter" data-fcol="targetapps" onchange="setColFilter('targetapps',this.value)">
            <option value="">Target Apps…</option>
            ${targetApps.map(value => `<option value="${value.toLowerCase()}" ${columnFilters.targetapps === value.toLowerCase() ? 'selected' : ''}>${value}</option>`).join('')}
          </select></th>
          <th data-col="status"><select class="col-filter" data-fcol="status" onchange="setColFilter('status',this.value)"><option value="">Alla</option></select></th>
          <th data-col="tags"><select class="col-filter" data-fcol="tags" onchange="setColFilter('tags',this.value)"><option value="">Alla</option></select></th>
          <th data-col="sprint"><select class="col-filter" data-fcol="sprint" onchange="setColFilter('sprint',this.value)">
            <option value="">Alla</option>
            ${sprints.map(sprint => `<option value="${sprint.toLowerCase()}" ${columnFilters.sprint === sprint.toLowerCase() ? 'selected' : ''}>${escHtml(sprint)}</option>`).join('')}
          </select></th>
          <th data-col="customtyp"><select class="col-filter" data-fcol="customtyp" onchange="setColFilter('customtyp',this.value)">
            <option value="">Alla</option>
            ${customTypes.map(type => `<option value="${type.toLowerCase()}">${type}</option>`).join('')}
          </select></th>
          <th data-col="valuearea"><select class="col-filter" data-fcol="valuearea" onchange="setColFilter('valuearea',this.value)">
            <option value="">Alla</option>
            ${valueAreas.map(value => `<option value="${value.toLowerCase()}">${value}</option>`).join('')}
          </select></th>
          <th data-col="app"><input class="col-filter" data-fcol="app" placeholder="App…" oninput="setColFilterDebounced('app',this.value)"></th>
          <th data-col="andrad"></th>
        </tr>
      </thead>
      <tbody>${rowsHtml || emptyHtml}</tbody>
    </table>`;
  }

  function afterRender(document, options, helpers) {
    const { globalEditMode, isolatedCol, columnFilters, tags, allItems } = options;
    const { toggleColIsolate, escHtml } = helpers;
    document.querySelectorAll('thead tr:first-child th[data-col]').forEach(th => {
      const key = th.dataset.col;
      if (!key) return;
      th.style.cursor = globalEditMode ? 'pointer' : '';
      th.title = globalEditMode ? (isolatedCol === key ? 'Klicka för att återställa' : 'Klicka för att isolera kolumnen') : '';
      th.style.color = (isolatedCol && key === isolatedCol) ? 'var(--accent2)' : '';
      th.style.background = (isolatedCol && key === isolatedCol) ? 'rgba(88,166,255,.08)' : '';
      th.onclick = globalEditMode ? (() => { const selectedKey = key; return () => toggleColIsolate(selectedKey); })() : null;
    });

    const tagsSelect = document.querySelector('.col-filter[data-fcol="tags"]');
    if (tagsSelect) {
      const current = columnFilters.tags || '';
      tagsSelect.innerHTML = `<option value="">Alla (${tags.length} taggar)</option>` +
        tags.map(tag => `<option value="${tag.toLowerCase()}"${tag.toLowerCase() === current ? ' selected' : ''}>${tag}</option>`).join('');
    }

    const statusSelect = document.querySelector('.col-filter[data-fcol="status"]');
    if (statusSelect) {
      const states = [...new Set((allItems || [])
        .map(item => String(item?.fields?.['System.State'] || '').trim())
        .filter(Boolean))].sort((first, second) => first.localeCompare(second, 'sv-SE', { sensitivity: 'base' }));
      const current = columnFilters.status || '';
      statusSelect.innerHTML = `<option value="">Alla</option>` + states.map(state => {
        const value = state.toLowerCase();
        return `<option value="${escHtml(value)}"${value === current ? ' selected' : ''}>${escHtml(state)}</option>`;
      }).join('');
    }

    document.querySelectorAll('.col-filter').forEach(element => {
      const column = element.dataset.fcol;
      if (!column || column === 'tags' || column === 'status') return;
      const value = columnFilters[column] || '';
      element.value = value;
      element.classList.toggle('active', !!value);
    });
  }

  global.DevOpsBacklogTableView = Object.freeze({ renderControlBar, buildHeaderModel, renderShell, afterRender });
})(window);