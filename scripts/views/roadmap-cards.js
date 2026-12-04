(function initializeRoadmapCards(global) {
  function renderHeader(epic, options) {
    const fields = epic.fields || {};
    const title = String(fields['System.Title'] || `#${epic.id}`);
    const showProject = options.swimBy === 'ao';
    const contextLabel = showProject ? 'Projekt' : 'Affärsområde';
    const contextValue = showProject ? options.workItemProject(epic, '') : fields[options.affarsomField];
    const metadata = [
      ['Typ', fields['Custom.Typ'], `rm-chip-type customtyp-badge ${options.customTypClass(fields['Custom.Typ'])}`],
      ['T-shirt', fields['Custom.Tshirt'], `rm-chip-size tshirt-badge ${options.tshirtClass(fields['Custom.Tshirt'])}`],
      [contextLabel, contextValue, showProject ? 'rm-chip-project' : 'rm-chip-area'],
    ].map(([label, value, chipClass]) => [label, String(value ?? '').trim(), chipClass])
      .filter(([, value]) => value)
      .map(([label, value, chipClass]) => `<span class="rm-card-chip ${chipClass}" title="${options.escHtml(label)}: ${options.escHtml(value)}">${options.escHtml(value)}</span>`)
      .join('');

    return `<div class="rm-card-header">
      <div class="rm-card-title">${options.escHtml(title)}</div>
      <div class="rm-card-chips">${metadata}</div>
    </div>`;
  }

  function renderSimple(epic, options) {
    return `<div class="rm-card rm-simple-card ${options.tintClass}${options.editMode ? ' rm-draggable' : ''}"
      onclick="openWorkItemModal(${epic.id})"
      ${options.editMode ? `draggable="true" ondragstart="event.dataTransfer.setData('epicId','${epic.id}')"` : ''}>
      ${renderHeader(epic, options)}
    </div>`;
  }

  function renderDetailed(epic, options) {
    const fields = epic.fields || {};
    const chip = (value, className = '') => value
      ? `<span class="rm-meta-chip ${className}" style="min-width:0">${value}</span>`
      : '';
    const effortRow = options.effort != null
      ? `<div style="display:flex;gap:4px;width:100%;">${chip('Effort '+options.effort, 'highlight')}</div>`
      : '';
    const measureChips = [
      chip(options.wsjf != null ? 'WSJF '+options.wsjf : null, 'highlight'),
      chip(options.featureCount ? options.featureCount+' feat' : null),
      chip(options.storyCount ? options.storyCount+' stories' : null),
    ].join('');
    const measureRow = measureChips ? `<div style="display:flex;gap:4px;width:100%;">${measureChips}</div>` : '';
    const superEpic = fields['Custom.SuperEpic'] || '';
    const milestone = fields['Custom.Milestone'] || '';
    const relationRow = (superEpic || milestone) ? `<div style="display:flex;gap:4px;width:100%;flex-wrap:wrap;">
      ${superEpic ? `<span class="rm-meta-chip" style="color:var(--accent2);">⬡ ${superEpic}</span>` : ''}
      ${milestone ? `<span class="rm-meta-chip" style="color:var(--accent2);">🏁 ${milestone}</span>` : ''}
    </div>` : '';
    const meta = `${effortRow}${measureRow}${relationRow}`;

    return `<div class="rm-card ${options.tintClass}${options.editMode ? ' rm-draggable' : ''}"
      onclick="openWorkItemModal(${epic.id})"
      ${options.editMode ? `draggable="true" ondragstart="event.dataTransfer.setData('epicId','${epic.id}')"` : ''}>
      ${renderHeader(epic, options)}
      ${meta ? `<div class="rm-card-meta" style="flex-direction:column;gap:5px;align-items:stretch;">${meta}</div>` : ''}
    </div>`;
  }

  global.DevOpsRoadmapCards = Object.freeze({ renderHeader, renderSimple, renderDetailed });
})(window);