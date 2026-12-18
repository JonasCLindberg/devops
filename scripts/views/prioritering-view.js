(function initializeDevOpsPrioriteringView(global) {
  function renderShell(options) {
    const {
      groupingToolbar,
      filterRow,
      allView,
      listWidth,
      listHeaderHtml,
      columnHeaderHtml,
      rowsHtml,
    } = options;
    if (allView) return `<div class="prio-view prio-all-view">
      ${groupingToolbar}
      ${filterRow}
      <div class="prio-all-scroll">
        <div class="prio-all-header">${listHeaderHtml}</div>
        <div class="prio-all-rows">${rowsHtml}</div>
      </div>
    </div>`;
    return `<div class="prio-view${allView ? ' prio-all-view' : ''}">
      ${groupingToolbar}
      ${filterRow}
      <div class="prio-shell-body">
        <div class="prio-column-header-row">
          <div class="prio-column-list-header" style="width:${listWidth}px;">${listHeaderHtml}</div>
          ${allView ? '' : `<div class="prio-column-header-content">${columnHeaderHtml}</div>`}
        </div>
        <div class="prio-shell-rows">${rowsHtml}</div>
      </div>
    </div>`;
  }

  function renderModelButtons(selectedModel) {
    const models = [
      ['ranking', 'Ranking'],
      ['wsjf', 'WSJF'],
      ['moscow', 'MoSCoW'],
      ['prio15', 'Prio 1-5'],
      ['rice', 'RICE'],
      ['timesave', 'Tidsbesparing'],
    ];
    return `<div class="prio-model-group"><span class="prio-model-label">Prioriteringsmodell</span><div class="prio-model-buttons" role="group" aria-label="Prioriteringsmodell">${models.map(([key, label]) => `<button type="button" class="group-btn${selectedModel === key ? ' active' : ''}" onclick="setPrioriteringModel('${key}')">${label}</button>`).join('')}</div><div class="prio-model-description">${renderModelHeader(selectedModel)}</div></div>`;
  }

  function renderTargetAppsFilter(items, roadmapSelected, selectedFilter) {
    if (!roadmapSelected) return '';
    const options = [...new Set((items || [])
      .filter(item => item.fields['System.WorkItemType'] === 'Epic'
        && (item.fields['System.TeamProject'] || item.fields['System.AreaPath'] || '').split('\\')[0] === 'Roadmap')
      .flatMap(item => (item.fields['Custom.Targetapps'] || '').split(',').map(value => value.trim()))
      .filter(Boolean))].sort();
    return `<div class="prio-filter-row"><select class="prio-select prio-targetapps-select" onchange="setPrioriteringTargetappsFilter(this.value)">
      <option value="" ${!selectedFilter ? 'selected' : ''}>Target Apps: Alla</option>
      ${options.map(value => `<option value="${value.toLowerCase()}" ${selectedFilter === value.toLowerCase() ? 'selected' : ''}>${value}</option>`).join('')}
    </select></div>`;
  }

  function renderAllColumnHeader(columns, typValues, superValues, state, escHtml, attribute = 'data-col', handlers = {}) {
    return columns.map(column => {
      let content = escHtml(column.label);
      if (handlers.filterable !== false && (column.key === 'customtyp' || column.key === 'superepic')) {
        const isType = column.key === 'customtyp';
        const values = isType ? typValues : superValues;
        const selected = isType ? state.typFilter : state.superFilter;
        const handler = isType ? (handlers.typ || 'setPrioriteringTypFilter') : (handlers.superEpic || 'setPrioriteringSuperFilter');
        content = `<select class="col-filter inline-muted-select" aria-label="${escHtml(column.label)}" onchange="${handler}(this.value)"><option value="">${isType ? 'Typ' : 'Super Epic'}: Alla</option>${values.map(value => `<option value="${escHtml(value.toLowerCase())}" ${selected === value.toLowerCase() ? 'selected' : ''}>${escHtml(value)}</option>`).join('')}</select>`;
      }
      return `<span class="prio-all-field prio-all-field-${column.key}" ${attribute}="${column.key}">${content}</span>`;
    }).join('');
  }

  function renderAllColumnValues(item, columns, tshirtClass, escHtml, htmlToPlainText, attribute = 'data-col', roadmapClass = () => '', editOptions = {}) {
    const {
      globalEditMode = false,
      roadmapValues = [],
      valueAreas = [],
      typeBadgeClass = () => 'badge-type-default',
      stateBadgeClass = () => 'badge-state',
      customTypClass = () => 'customtyp-default',
    } = editOptions;
    const fields = item.fields;
    const itemId = Number(item.id);
    const sprint = String(fields['System.IterationPath'] || '').split('\\').filter(Boolean).pop();
    const date = fields['System.ChangedDate'] ? new Date(fields['System.ChangedDate']) : null;
    const values = {
      id: `#${item.id}`,
      typ: fields['System.WorkItemType'],
      effort: fields['Microsoft.VSTS.Scheduling.Effort'],
      tshirt: fields['Custom.Tshirt'],
      remaining: fields['Microsoft.VSTS.Scheduling.RemainingWork'],
      roadmap: fields['Custom.Roadmap'],
      milestone: fields['Custom.Milestone'],
      superepic: fields['Custom.SuperEpic'],
      maconomy: fields['Custom.Maconomy'],
      targetapps: fields['Custom.Targetapps'],
      status: fields['System.State'],
      tags: fields['System.Tags'],
      sprint,
      customtyp: fields['Custom.Typ'],
      valuearea: fields['Custom.bc7657eb-88c5-4322-947f-73e86a65dc14'],
      andrad: date && !isNaN(date.getTime()) ? date.toLocaleDateString('sv-SE') : '',
    };
    const renderInput = (fieldPath, value, numeric = false) => {
      const inputValue = value == null ? '' : String(value);
      const saveValue = numeric ? "this.value===''?'':Number(this.value)" : 'this.value';
      return `<input type="${numeric ? 'number' : 'text'}" class="prio-select" value="${escHtml(inputValue)}" placeholder="–" ${numeric ? 'min="0" step="any"' : ''} onchange="saveField(${itemId},'${fieldPath}',${saveValue})" style="width:100%;min-width:0;box-sizing:border-box;">`;
    };
    const renderSelect = (fieldPath, value, choices, label) => {
      const selected = value == null ? '' : String(value);
      const options = [...new Set([...(choices || []).map(String), selected].filter(Boolean))];
      return `<select class="prio-select" aria-label="${escHtml(label)}" onchange="saveField(${itemId},'${fieldPath}',this.value)"><option value="" ${!selected ? 'selected' : ''}>–</option>${options.map(option => `<option value="${escHtml(option)}" ${selected === option ? 'selected' : ''}>${escHtml(option)}</option>`).join('')}</select>`;
    };
    return columns.map(column => {
      if (column.key === 'desc') {
        const indicator = htmlToPlainText(fields['System.Description'] || '') ? '<span title="Description innehåller text" aria-label="Description innehåller text">✓</span>' : '';
        return `<span class="prio-all-field prio-all-field-desc" ${attribute}="desc">${indicator}</span>`;
      }
      const value = values[column.key];
      const text = value == null || value === '' ? '–' : String(value);
      let editor = '';
      if (globalEditMode) {
        if (column.key === 'effort') {
          editor = `<input type="text" inputmode="numeric" class="effort-input" value="${escHtml(text === '–' ? '' : text)}" placeholder="–" onblur="saveEffort(${itemId},this)" onkeydown="effortKeydown(event,${itemId},this,'${escHtml(text === '–' ? '' : text)}')" style="width:100%;box-sizing:border-box;">`;
        } else if (column.key === 'remaining') {
          editor = renderInput('Microsoft.VSTS.Scheduling.RemainingWork', value, true);
        } else if (column.key === 'tshirt') {
          editor = renderSelect('Custom.Tshirt', value, ['XS', 'S', 'M', 'L', 'XL', 'XXL'], 'T-shirt');
        } else if (column.key === 'roadmap') {
          editor = renderSelect('Custom.Roadmap', value, roadmapValues, 'Roadmap');
        } else if (column.key === 'milestone') {
          editor = renderInput('Custom.Milestone', value);
        } else if (column.key === 'superepic') {
          editor = renderInput('Custom.SuperEpic', value);
        } else if (column.key === 'maconomy') {
          editor = renderInput('Custom.Maconomy', value);
        } else if (column.key === 'targetapps') {
          editor = renderInput('Custom.Targetapps', value);
        } else if (column.key === 'tags') {
          editor = renderInput('System.Tags', value);
        } else if (column.key === 'customtyp') {
          editor = renderSelect('Custom.Typ', value, ['Underhåll', 'Projekt', 'Förbättring'], 'Typ');
        } else if (column.key === 'valuearea') {
          editor = renderSelect('Custom.bc7657eb-88c5-4322-947f-73e86a65dc14', value, valueAreas, 'Affärsområde');
        }
      }
      const content = editor || (column.key === 'typ' && text !== '–'
        ? `<span class="badge ${escHtml(typeBadgeClass(text))}">${escHtml(text)}</span>`
        : column.key === 'status' && text !== '–'
        ? `<span class="badge ${escHtml(stateBadgeClass(text))}">${escHtml(text)}</span>`
        : column.key === 'customtyp' && text !== '–'
        ? `<span class="customtyp-badge ${escHtml(customTypClass(text))}">${escHtml(text)}</span>`
        : column.key === 'tshirt' && text !== '–'
        ? `<span class="tshirt-badge ${escHtml(tshirtClass(text))}">${escHtml(text)}</span>`
        : column.key === 'roadmap' && text !== '–'
        ? `<span class="roadmap-badge ${escHtml(roadmapClass(text))}">${escHtml(text)}</span>`
        : escHtml(text));
      return `<span class="prio-all-field prio-all-field-${column.key}" ${attribute}="${column.key}" title="${escHtml(text)}">${content}</span>`;
    }).join('');
  }

  function listWidthForColumns(columns, minimumWidth) {
    const fieldWidths = { tshirt: 60, id: 75, desc: 60, typ: 90, effort: 90, remaining: 90, customtyp: 120, superepic: 160, targetapps: 160, tags: 160, valuearea: 160 };
    return Math.max(minimumWidth, 352 + columns.reduce((sum, column) => sum + (fieldWidths[column.key] || 120), 0));
  }

  function renderRows(rows, options, helpers) {
    const {
      model,
      listWidth,
      rowHeight,
      groupHeight,
      barWidth,
      effortWidth,
      globalEditMode,
      roadmapValues = [],
      valueAreas = [],
      priorityField,
      timeSaveIntField,
      timeSaveTextField,
      riskToNumber,
      features,
      stories,
      allColumns,
      prioriteringColumns = [],
    } = options;
    const {
      groupRowLeadHtml,
      listCellHtml,
      rowHasChildren,
      getEffortForItem,
      calcWsjf,
      tshirtClass,
      priorityBadgeClass,
      typeBadgeClass = () => 'badge-type-default',
      stateBadgeClass = () => 'badge-state',
      customTypClass = () => 'customtyp-default',
      escHtml,
      htmlToPlainText,
      roadmapClass,
    } = helpers;

    return rows.map(row => {
      if (row.type === 'group') {
        return `<div class="${model === 'all' ? 'prio-all-group' : ''}" style="display:flex;height:${groupHeight}px;background:var(--surface);border-bottom:1px solid var(--border);box-sizing:border-box;flex-shrink:0;">
          ${groupRowLeadHtml(row.label, { width: `${listWidth}px`, height: groupHeight })}
          <div style="flex:1;"></div>
        </div>`;
      }
      const item = row.item;
      const type = row.type;
      const fields = item.fields;
      const hasChildren = rowHasChildren(item, type, features, stories);
      if (model === 'all') {
        const listSide = listCellHtml(item, { type, width: `${listWidth}px`, height: rowHeight, hasChildren });
        const columnValues = renderAllColumnValues(item, allColumns, tshirtClass, escHtml, htmlToPlainText, 'data-col', roadmapClass, {
          globalEditMode,
          roadmapValues,
          valueAreas,
          typeBadgeClass,
          stateBadgeClass,
          customTypClass,
        });
        return `<div class="prio-all-row">${listSide}${columnValues}</div>`;
      }
      const listSide = listCellHtml(item, {
        type,
        width: `${listWidth}px`,
        height: rowHeight,
        rowExtraStyle: 'overflow:hidden;',
        hasChildren,
        trailingHtml: renderAllColumnValues(item, prioriteringColumns, tshirtClass, escHtml, htmlToPlainText, 'data-prio-col', roadmapClass),
      });

      if (model === 'ranking') {
        const rawRank = fields['Microsoft.VSTS.Common.StackRank'];
        const rank = rawRank == null || rawRank === '' ? null : Number(rawRank);
        const value = Number.isFinite(rank) ? String(rank) : '–';
        return `<div data-ranking-item="${Number(item.id)}" style="display:flex;height:${rowHeight}px;border-bottom:1px solid var(--border);box-sizing:border-box;flex-shrink:0;align-items:center;">
          ${listSide}
          <div title="Microsoft.VSTS.Common.StackRank" style="width:220px;flex-shrink:0;text-align:center;padding:0 10px;box-sizing:border-box;font-family:var(--font-mono);font-size:.86rem;color:var(--text);">${value}</div>
        </div>`;
      }

      if (model === 'wsjf') {
        const businessValue = fields['Microsoft.VSTS.Common.BusinessValue'] ?? null;
        const timeCriticality = fields['Microsoft.VSTS.Common.TimeCriticality'] ?? null;
        const riskRaw = fields['Custom.RiskreductionOpportunityEnablement'] ?? null;
        const risk = riskRaw != null ? (typeof riskRaw === 'number' ? riskRaw : (riskToNumber[riskRaw] != null ? riskToNumber[riskRaw] : (Number(riskRaw) || null))) : null;
        const effort = getEffortForItem(item);
        const score = calcWsjf(businessValue, timeCriticality, risk, effort);
        const fibMax = 13;
        const barCell = (value, color, field) => {
          const percent = value != null ? Math.round(value / fibMax * 100) : 0;
          const drag = globalEditMode ? `onmousedown="wsjfBarDrag(event,${item.id},'${field}',${fibMax})"` : '';
          return `<div style="width:${barWidth}px;flex-shrink:0;display:flex;align-items:center;gap:6px;padding:0 10px;border-left:1px solid var(--border);box-sizing:border-box;height:100%;">
            <div class="wsjf-bar-track" ${drag} style="flex:1;${globalEditMode ? 'cursor:ew-resize;' : ''}"><div class="wsjf-bar-fill" style="width:${percent}%;background:${color};"></div></div>
            <span style="font-family:var(--font-mono);font-size:0.86rem;color:var(--text);width:18px;flex-shrink:0;text-align:right;">${value != null ? value : '–'}</span>
          </div>`;
        };
        const trashButton = globalEditMode ? `<button onclick="prioResetWsjfFields(${item.id})" style="background:none;border:none;cursor:pointer;color:var(--muted);font-size:0.90rem;flex-shrink:0;padding:0 6px;opacity:0.6;" title="Nollställ BV, TC, RR" aria-label="Nollställ BV, TC, RR">🗑</button>` : '';
        return `<div style="display:flex;height:${rowHeight}px;border-bottom:1px solid var(--border);box-sizing:border-box;flex-shrink:0;align-items:center;">
          ${listSide}<div style="flex:1;display:flex;align-items:center;height:100%;box-sizing:border-box;min-width:fit-content;">
            <span class="wsjf-score-big" style="color:var(--accent);min-width:48px;text-align:center;flex-shrink:0;" title="WSJF=(BV+TC+RR)/Effort">${score != null ? score : '–'}</span>
            ${barCell(businessValue, 'var(--accent-ink)', 'Microsoft.VSTS.Common.BusinessValue')}
            ${barCell(timeCriticality, 'var(--ph-cont-ink)', 'Microsoft.VSTS.Common.TimeCriticality')}
            ${barCell(risk, 'var(--st-warn-ink)', 'Custom.RiskreductionOpportunityEnablement')}
            <div style="width:${effortWidth}px;flex-shrink:0;display:flex;align-items:center;justify-content:center;border-left:1px solid var(--border);font-family:var(--font-mono);font-size:0.84rem;color:var(--muted);height:100%;box-sizing:border-box;">${effort != null ? effort : '–'}</div>${trashButton}
          </div>
        </div>`;
      }

      if (model === 'rice') {
        const reach = fields['Custom.Reach'] != null ? Number(fields['Custom.Reach']) : null;
        const impact = fields['Microsoft.VSTS.Common.BusinessValue'] != null ? Number(fields['Microsoft.VSTS.Common.BusinessValue']) : null;
        const confidenceRaw = fields['Custom.Confidence'];
        const confidence = confidenceRaw != null ? Number(confidenceRaw) : null;
        const effort = getEffortForItem(item);
        const score = (reach != null && impact != null && confidence != null && effort) ? +((reach * impact * confidence) / effort).toFixed(1) : null;
        const confidenceOptions = [{ label: 'Låg', value: 0.5 }, { label: 'Medium', value: 0.8 }, { label: 'Hög', value: 1.0 }];
        const reachButtons = globalEditMode
          ? [1, 2, 3, 4, 5].map(value => {
              const active = reach === value;
              return `<button onclick="prioSetReach(${item.id},${value})" style="padding:2px 7px;font-size:0.86rem;font-family:var(--font-mono);border-radius:4px;cursor:pointer;border:2px solid ${active ? 'var(--accent)' : 'var(--border)'};background:${active ? 'var(--accent-soft)' : 'var(--surface2)'};color:${active ? 'var(--accent)' : 'var(--muted)'};font-weight:${active ? '700' : '400'};">${value}</button>`;
            }).join('')
          : `<span style="font-family:var(--font-mono);font-size:0.84rem;color:var(--text);">${reach != null ? reach : '–'}</span>`;
        const confidenceButtons = globalEditMode
          ? confidenceOptions.map(option => {
              const active = confidence === option.value;
              return `<button onclick="prioSetConfidence(${item.id},${option.value})" style="padding:2px 8px;font-size:0.86rem;font-family:var(--font-mono);border-radius:4px;cursor:pointer;border:2px solid ${active ? 'var(--accent-ink)' : 'var(--border)'};background:${active ? 'var(--accent-soft)' : 'var(--surface2)'};color:${active ? 'var(--accent-ink)' : 'var(--muted)'};font-weight:${active ? '700' : '400'};">${option.label}</button>`;
            }).join('')
          : `<span style="font-family:var(--font-mono);font-size:0.84rem;color:var(--text);">${confidence != null ? (confidence * 100) + '%' : '–'}</span>`;
        const trashButton = globalEditMode ? `<button onclick="prioResetRiceFields(${item.id})" style="background:none;border:none;cursor:pointer;color:var(--muted);font-size:0.90rem;padding:0 4px;opacity:0.6;" title="Rensa Reach & Confidence" aria-label="Rensa Reach & Confidence">🗑</button>` : '';
        const scoreWidth = 52;
        const reachWidth = barWidth;
        const impactWidth = barWidth;
        const confidenceWidth = 160;
        const reachPercent = reach != null ? Math.round(reach / 5 * 100) : 0;
        const reachCell = globalEditMode
          ? `<div style="width:${reachWidth}px;flex-shrink:0;display:flex;align-items:center;gap:3px;padding:0 8px;border-left:1px solid var(--border);box-sizing:border-box;height:100%;">${[1, 2, 3, 4, 5].map(value => `<button onclick="prioSetReach(${item.id},${value})" style="flex:1;padding:2px 0;font-size:0.86rem;font-family:var(--font-mono);border-radius:3px;cursor:pointer;border:1px solid ${reach === value ? 'var(--accent)' : 'var(--border)'};background:${reach === value ? 'var(--accent-soft)' : 'var(--surface2)'};color:${reach === value ? 'var(--accent)' : 'var(--muted)'};">${value}</button>`).join('')}</div>`
          : `<div style="width:${reachWidth}px;flex-shrink:0;display:flex;align-items:center;gap:6px;padding:0 10px;border-left:1px solid var(--border);box-sizing:border-box;height:100%;"><div class="wsjf-bar-track" style="flex:1;"><div class="wsjf-bar-fill" style="width:${reachPercent}%;background:var(--st-ok-ink);"></div></div><span style="font-family:var(--font-mono);font-size:0.86rem;color:var(--text);width:12px;text-align:right;">${reach != null ? reach : '–'}</span></div>`;
        const impactPercent = impact != null ? Math.round(impact / 13 * 100) : 0;
        const impactDrag = globalEditMode ? `onmousedown="wsjfBarDrag(event,${item.id},'Microsoft.VSTS.Common.BusinessValue',13)"` : '';
        const impactCell = `<div style="width:${impactWidth}px;flex-shrink:0;display:flex;align-items:center;gap:6px;padding:0 10px;border-left:1px solid var(--border);box-sizing:border-box;height:100%;"><div class="wsjf-bar-track" ${impactDrag} style="flex:1;${globalEditMode ? 'cursor:ew-resize;' : ''}"><div class="wsjf-bar-fill" style="width:${impactPercent}%;background:var(--accent-ink);"></div></div><span style="font-family:var(--font-mono);font-size:0.86rem;color:var(--text);width:14px;text-align:right;">${impact != null ? impact : '–'}</span></div>`;
        const confidenceCell = globalEditMode
          ? `<div style="width:${confidenceWidth}px;flex-shrink:0;display:flex;align-items:center;gap:4px;padding:0 8px;border-left:1px solid var(--border);box-sizing:border-box;height:100%;">${confidenceOptions.map(option => `<button onclick="prioSetConfidence(${item.id},${option.value})" style="flex:1;padding:2px 0;font-size:0.86rem;font-family:var(--font-mono);border-radius:3px;cursor:pointer;border:1px solid ${confidence === option.value ? 'var(--accent-ink)' : 'var(--border)'};background:${confidence === option.value ? 'var(--accent-soft)' : 'var(--surface2)'};color:${confidence === option.value ? 'var(--accent-ink)' : 'var(--muted)'};">${option.label}</button>`).join('')}</div>`
          : `<div style="width:${confidenceWidth}px;flex-shrink:0;display:flex;align-items:center;justify-content:center;padding:0 10px;border-left:1px solid var(--border);box-sizing:border-box;height:100%;"><span style="font-family:var(--font-mono);font-size:0.84rem;color:var(--ph-cont-ink);">${confidence != null ? (confidence * 100) + '%' : '–'}</span></div>`;
        return `<div style="display:flex;height:${rowHeight}px;border-bottom:1px solid var(--border);box-sizing:border-box;flex-shrink:0;align-items:center;">
          ${listSide}<span style="font-family:var(--font-mono);font-size:0.9rem;font-weight:700;color:var(--accent);width:${scoreWidth}px;flex-shrink:0;text-align:center;" title="RICE=(Reach×Impact×Confidence)/Effort">${score != null ? score : '–'}</span>
          ${reachCell}${impactCell}${confidenceCell}<div style="width:${effortWidth}px;flex-shrink:0;display:flex;align-items:center;justify-content:center;border-left:1px solid var(--border);font-family:var(--font-mono);font-size:0.84rem;color:var(--muted);height:100%;box-sizing:border-box;">${effort != null ? effort : '–'}</div>${trashButton}
        </div>`;
      }

      if (model === 'timesave') {
        const timeSaveValue = fields[timeSaveIntField] != null && fields[timeSaveIntField] !== '' ? Number(fields[timeSaveIntField]) : null;
        const timeSaveText = String(fields[timeSaveTextField] || '').trim();
        const integerCell = globalEditMode
          ? `<div style="width:160px;flex-shrink:0;display:flex;align-items:center;justify-content:center;padding:0 10px;border-left:1px solid var(--border);box-sizing:border-box;height:100%;"><input class="wsjf-input" type="text" inputmode="numeric" value="${timeSaveValue != null && Number.isFinite(timeSaveValue) ? timeSaveValue : ''}" style="width:78px;text-align:center;" placeholder="0" onblur="prioSaveTimeSaveInt(${item.id},this)" onclick="event.stopPropagation()" /></div>`
          : `<div style="width:160px;flex-shrink:0;display:flex;align-items:center;justify-content:center;padding:0 10px;border-left:1px solid var(--border);box-sizing:border-box;height:100%;font-family:var(--font-mono);font-size:0.9rem;color:var(--text);">${timeSaveValue != null && Number.isFinite(timeSaveValue) ? timeSaveValue : '–'}</div>`;
        const textCell = globalEditMode
          ? `<div style="flex:1;min-width:240px;display:flex;align-items:center;padding:0 10px;border-left:1px solid var(--border);box-sizing:border-box;height:100%;"><input class="col-filter" type="text" value="${escHtml(timeSaveText)}" style="width:100%;font-size:0.82rem;padding:4px 8px;" placeholder="" onblur="prioSaveTimeSaveText(${item.id},this)" onclick="event.stopPropagation()" /></div>`
          : `<div style="flex:1;min-width:240px;display:flex;align-items:center;padding:0 10px;border-left:1px solid var(--border);box-sizing:border-box;height:100%;font-size:0.84rem;color:${timeSaveText ? 'var(--text)' : 'var(--muted)'};overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${escHtml(timeSaveText)}">${timeSaveText ? escHtml(timeSaveText) : '–'}</div>`;
        return `<div style="display:flex;height:${rowHeight}px;border-bottom:1px solid var(--border);box-sizing:border-box;flex-shrink:0;align-items:center;">${listSide}${integerCell}${textCell}</div>`;
      }

      if (model === 'prio15') {
        const rawPriority = fields['Microsoft.VSTS.Common.Priority'];
        const parsedPriority = rawPriority != null && rawPriority !== '' ? Number(rawPriority) : null;
        const priority = Number.isFinite(parsedPriority) && parsedPriority >= 1 && parsedPriority <= 5 ? parsedPriority : null;
        const priorityPanel = globalEditMode
          ? `<div style="display:flex;align-items:center;gap:5px;padding:0 14px;">${[1, 2, 3, 4, 5].map(value => {
              const active = priority === value;
              const color = value <= 2 ? 'var(--accent-ink)' : value === 3 ? 'var(--st-warn-ink)' : 'var(--st-ok-ink)';
              return `<button onclick="prioSetMsPriority(${item.id},${value})" style="padding:3px 10px;font-size:0.86rem;font-family:var(--font-mono);border-radius:4px;cursor:pointer;border:2px solid ${active ? color : 'var(--border)'};background:${active ? `color-mix(in srgb, ${color} 15%, var(--surface))` : 'var(--surface2)'};color:${active ? color : 'var(--muted)'};font-weight:${active ? '700' : '400'};transition:all .1s;">${value}</button>`;
            }).join('')}<button onclick="saveField(${item.id},'Microsoft.VSTS.Common.Priority','')" style="background:none;border:none;cursor:pointer;color:var(--muted);font-size:0.90rem;padding:0 4px;opacity:0.6;" title="Rensa" aria-label="Rensa">🗑</button></div>`
          : `<div style="padding:0 14px;">${priority != null ? `<span style="font-family:var(--font-mono);font-size:0.88rem;font-weight:700;color:${priority <= 2 ? 'var(--accent-ink)' : priority === 3 ? 'var(--st-warn-ink)' : 'var(--st-ok-ink)'};">Prio ${priority}</span>` : '<span style="color:var(--muted);font-size:0.84rem;">–</span>'}</div>`;
        return `<div style="display:flex;height:${rowHeight}px;border-bottom:1px solid var(--border);box-sizing:border-box;flex-shrink:0;align-items:center;">${listSide}${priorityPanel}</div>`;
      }

      const moscowOptions = ['Must', 'Should', 'Could', "Won't"];
      const moscowColors = { Must: 'var(--accent-ink)', Should: 'var(--st-warn-ink)', Could: 'var(--st-ok-ink)', "Won't": 'var(--st-new-ink)' };
      const currentPriority = fields[priorityField] || null;
      const moscowPanel = globalEditMode
        ? `<div style="display:flex;align-items:center;gap:5px;padding:0 14px;">${moscowOptions.map(value => {
            const active = currentPriority === value;
            return `<button onclick="(()=>{const item=allItems.find(i=>i.id===${item.id});if(!item)return;const val=item.fields['${priorityField}']==='${value}' ? '' : '${value}';item.fields['${priorityField}']=val||null;savePriorityLevel(${item.id},val);})()" style="padding:3px 9px;font-size:0.86rem;font-family:var(--font-mono);border-radius:4px;cursor:pointer;border:2px solid ${active ? moscowColors[value] : 'var(--border)'};background:${active ? `color-mix(in srgb, ${moscowColors[value]} 15%, var(--surface))` : 'var(--surface2)'};color:${active ? moscowColors[value] : 'var(--muted)'};font-weight:${active ? '700' : '400'};transition:all .1s;">${value}</button>`;
          }).join('')}<button onclick="(async()=>{const item=allItems.find(i=>i.id===${item.id});if(!item)return;item.fields['${priorityField}']=null;await savePriorityLevel(${item.id},'');})()" style="background:none;border:none;cursor:pointer;color:var(--muted);font-size:0.90rem;padding:0 4px;opacity:0.6;" title="Rensa" aria-label="Rensa">🗑</button></div>`
        : `<div style="padding:0 14px;">${currentPriority ? `<span class="prio-badge ${priorityBadgeClass(currentPriority)}" style="font-size:0.84rem;">${currentPriority}</span>` : '<span style="color:var(--muted);font-size:0.84rem;">–</span>'}</div>`;
      return `<div style="display:flex;height:${rowHeight}px;border-bottom:1px solid var(--border);box-sizing:border-box;flex-shrink:0;align-items:center;">${listSide}${moscowPanel}</div>`;
    }).join('');
  }

  function renderModelHeader(model) {
    if (model === 'ranking') return `<span style="padding:0 14px;font-family:var(--font-ui);font-size:.86rem;color:var(--accent);font-weight:700;">Ranking</span>`;
    if (model === 'moscow') return `<span style="display:flex;align-items:center;padding:0 14px;font-family:var(--font-ui);font-size:0.86rem;color:var(--muted);white-space:nowrap;gap:6px;">
      <span style="color:var(--accent);font-weight:700;">MoSCoW</span><span>·</span><span style="color:var(--st-warn-ink);">Must</span><span>·</span><span style="color:var(--st-warn-ink);">Should</span><span>·</span><span style="color:var(--st-ok-ink);">Could</span><span>·</span><span style="color:var(--st-new-ink);">Won't</span>
    </span>`;
    if (model === 'prio15') return `<span style="display:flex;align-items:center;padding:0 14px;font-family:var(--font-ui);font-size:0.86rem;color:var(--muted);white-space:nowrap;gap:6px;">
      <span style="color:var(--accent);font-weight:700;">Prio 1-5</span><span>·</span><span>1 = högst prioritet</span><span>·</span><span>5 = lägst prioritet</span>
    </span>`;
    if (model === 'timesave') return `<span style="display:flex;align-items:center;padding:0 14px;font-family:var(--font-ui);font-size:0.86rem;color:var(--muted);white-space:nowrap;gap:6px;">
      <span style="color:var(--accent);font-weight:700;">Tidsbesparing</span><span>·</span><span>Bedömd besparing och motivering</span>
    </span>`;
    if (model === 'rice') return `<span style="display:flex;align-items:center;padding:0 14px;font-family:var(--font-ui);font-size:0.86rem;color:var(--muted);white-space:nowrap;gap:4px;">
      <span style="color:var(--accent);font-weight:700;">RICE</span><span>=</span><span style="color:var(--st-ok-ink);">(Reach</span><span>×</span><span style="color:var(--accent-ink);">Impact</span><span>×</span><span style="color:var(--ph-cont-ink);">Confidence)</span><span>/</span><span style="color:var(--text);font-weight:600;">Effort</span>
    </span>`;
    return `<div style="display:flex;align-items:center;padding:0 14px;font-family:var(--font-ui);font-size:0.86rem;color:var(--muted);white-space:nowrap;gap:4px;">
      <span style="color:var(--accent);font-weight:700;">WSJF</span><span>=</span><span style="color:var(--accent-ink);">(BV</span><span>+</span><span style="color:var(--ph-cont-ink);">TC</span><span>+</span><span style="color:var(--st-warn-ink);">RR)</span><span>/</span><span style="color:var(--text);font-weight:600;">Effort</span>
    </div>`;
  }

  function renderColumnHeader(model, options) {
    const { barWidth, effortWidth } = options;
    if (model === 'ranking') return `<span title="Microsoft.VSTS.Common.StackRank · Lägre värde innebär högre prioritet" style="width:220px;flex-shrink:0;text-align:center;">Global ranking</span>`;
    if (model === 'prio15') return `<span style="width:220px;flex-shrink:0;text-align:center;border-left:1px solid var(--border);">Microsoft Priority</span>`;
    if (model === 'rice') return `<span style="min-width:52px;text-align:center;flex-shrink:0;">RICE</span><span style="width:${barWidth}px;flex-shrink:0;text-align:center;border-left:1px solid var(--border);">Reach</span><span style="width:${barWidth}px;flex-shrink:0;text-align:center;border-left:1px solid var(--border);">Impact (BV)</span><span style="width:160px;flex-shrink:0;text-align:center;border-left:1px solid var(--border);">Confidence</span><span style="width:${effortWidth}px;flex-shrink:0;text-align:center;border-left:1px solid var(--border);">Effort</span>`;
    if (model === 'timesave') return `<span style="width:160px;flex-shrink:0;text-align:center;border-left:1px solid var(--border);">h/år</span><span style="flex:1;min-width:240px;text-align:left;padding-left:12px;border-left:1px solid var(--border);">Beskrivning</span>`;
    if (model === 'moscow') return '';
    return `<span style="min-width:48px;text-align:center;flex-shrink:0;">WSJF</span><span style="width:${barWidth}px;flex-shrink:0;text-align:center;border-left:1px solid var(--border);">Business Value</span><span style="width:${barWidth}px;flex-shrink:0;text-align:center;border-left:1px solid var(--border);">Time Criticality</span><span style="width:${barWidth}px;flex-shrink:0;text-align:center;border-left:1px solid var(--border);">Risk Reduction</span><span style="width:${effortWidth}px;flex-shrink:0;text-align:center;border-left:1px solid var(--border);">Effort</span>`;
  }

  function renderTab(state, options, helpers) {
    const {
      wrap,
      allView = false,
      allColumns = [],
      prioriteringSettings = {},
      allItems,
      roadmapValues = [],
      valueAreas = [],
      showCompletedEpics,
      excludedStates,
      roadmapSelected,
      globalEditMode,
      priorityField,
      timeSaveIntField,
      timeSaveTextField,
      riskToNumber,
    } = options;
    const {
      dataModule,
      isWorkItemType,
      epicType,
      getFeatureItems,
      getStoryItems,
      getStateLower,
      getWorkItemProject,
      buildGroupedRows,
      groupingToolbarHtml,
      tshirtSettingsData,
      loadTshirt2Data,
      loadQaPadding,
      expandedEpicIds,
      hierarchyListWidth,
      hierarchyListActionsHtml,
      hierarchyListMainHeaderHtml,
      hierarchyGroupRowLeadHtml,
      hierarchyListCellHtml,
      hierarchyRowHasChildren,
      calcWsjf,
      tshirtClass,
      priorityBadgeClass,
      typeBadgeClass,
      stateBadgeClass,
      customTypClass,
      escHtml,
      htmlToPlainText,
      roadmapClass,
    } = helpers;
    const prioriteringColumns = allColumns.filter(column => prioriteringSettings[column.key]);
    const listWidth = allView ? 352 : listWidthForColumns(prioriteringColumns, hierarchyListWidth);
    const priorityModel = dataModule.buildModel(allItems, {
      showCompletedEpics,
      excludedStates,
      nowMs: Date.now(),
      typFilter: state.typFilter,
      superFilter: state.superFilter,
      targetAppsFilter: state.targetappsFilter,
      roadmapSelected,
      groupMode: state.groupMode,
    }, {
      getEpicItems: items => items.filter(item => isWorkItemType(item, epicType)),
      getFeatureItems,
      getStoryItems,
      getStateLower,
      getWorkItemProject,
      buildGroupedRows,
    });
    const { features, stories, filtered, rows, typValues, superValues } = priorityModel;
    const modelButtons = allView ? '' : renderModelButtons(state.model);
    const groupingToolbar = groupingToolbarHtml({
      dropdown: true,
      groupMode: state.groupMode,
      modeVarName: 'prioState.groupMode',
      renderFnName: allView ? 'renderAllBacklogView' : 'renderPrioritering',
      className: 'prio-toolbar',
      extraHtml: modelButtons,
    });
    const filterRow = renderTargetAppsFilter(allItems, roadmapSelected, state.targetappsFilter);
    const rowHeight = 38;
    const groupHeight = 30;
    const fteLookup = tshirtSettingsData.fteLookup(loadTshirt2Data());
    const qaMultiplier = tshirtSettingsData.qaMultiplier(loadQaPadding());
    const getEffortForItem = item => {
      const tshirtFte = tshirtSettingsData.tshirtManMonths(item, fteLookup);
      if (tshirtFte != null) return +(tshirtFte * qaMultiplier).toFixed(1);
      const effort = helpers.workItemEffort(item);
      return effort != null ? +Number(effort).toFixed(1) : null;
    };
    const barWidth = 130;
    const effortWidth = 56;
    const allExpanded = filtered.length > 0 && filtered.every(epic => expandedEpicIds.has(epic.id));
    const listActions = hierarchyListActionsHtml({ allExpanded });
    const listHeaderHtml = hierarchyListMainHeaderHtml({
      listActions,
      label: 'Epic',
      labelStyle: "flex:1;font-family:var(--font-ui);font-size:0.6rem;color:var(--muted);",
      extraHtml: allView ? '' : `<span class="prio-list-fields">${renderAllColumnHeader(prioriteringColumns, typValues, superValues, state, escHtml, 'data-prio-col')}</span>`,
    });
    const columnHeaderHtml = renderColumnHeader(state.model, { barWidth, effortWidth });
    const rowsHtml = renderRows(rows, {
      model: allView ? 'all' : state.model,
      listWidth,
      rowHeight,
      groupHeight,
      barWidth,
      effortWidth,
      globalEditMode,
      roadmapValues,
      valueAreas,
      typeBadgeClass,
      stateBadgeClass,
      customTypClass,
      priorityField,
      timeSaveIntField,
      timeSaveTextField,
      riskToNumber,
      features,
      stories,
      allColumns,
      prioriteringColumns,
    }, {
      groupRowLeadHtml: hierarchyGroupRowLeadHtml,
      listCellHtml: hierarchyListCellHtml,
      rowHasChildren: hierarchyRowHasChildren,
      getEffortForItem,
      calcWsjf,
      tshirtClass,
      priorityBadgeClass,
      typeBadgeClass,
      stateBadgeClass,
      customTypClass,
      escHtml,
      htmlToPlainText,
      roadmapClass,
    });

    wrap.innerHTML = renderShell({
      groupingToolbar,
      filterRow,
      allView,
      listWidth,
      listHeaderHtml: allView ? `<div class="prio-all-title-header">${listHeaderHtml}</div>${renderAllColumnHeader(allColumns, typValues, superValues, state, escHtml, 'data-col', { filterable: false })}` : listHeaderHtml,
      columnHeaderHtml,
      rowsHtml,
    });
  }

  global.DevOpsPrioriteringView = Object.freeze({ renderShell, renderRows, renderModelButtons, renderTargetAppsFilter, renderModelHeader, renderColumnHeader, renderAllColumnHeader, renderAllColumnValues, listWidthForColumns, renderTab });
})(window);
