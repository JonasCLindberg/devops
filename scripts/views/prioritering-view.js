(function initializeDevOpsPrioriteringView(global) {
  function renderShell(options) {
    const {
      groupingToolbar,
      filterRow,
      listWidth,
      headerHeight,
      listHeaderHtml,
      modelHeaderHtml,
      columnHeaderHtml,
      rowsHtml,
    } = options;
    return `<div class="prio-view">
      ${groupingToolbar}
      ${filterRow}
      <div style="flex:1;overflow:hidden;display:flex;flex-direction:column;">
        <div style="display:flex;height:${headerHeight}px;flex-shrink:0;background:var(--surface2);border-bottom:2px solid var(--border);">
          <div style="width:${listWidth}px;flex-shrink:0;border-right:2px solid var(--border);"></div>
          <div style="flex:1;display:flex;align-items:center;min-width:fit-content;">${modelHeaderHtml}</div>
        </div>
        <div style="display:flex;height:32px;flex-shrink:0;background:var(--surface2);border-bottom:1px solid var(--border);">
          <div style="width:${listWidth}px;flex-shrink:0;border-right:2px solid var(--border);box-sizing:border-box;overflow:hidden;">${listHeaderHtml}</div>
          <div style="flex:1;display:flex;align-items:center;font-family:'IBM Plex Mono',monospace;font-size:0.64rem;text-transform:uppercase;color:var(--muted);min-width:fit-content;">${columnHeaderHtml}</div>
        </div>
        <div style="flex:1;overflow:auto;">${rowsHtml}</div>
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
    return `<div class="prio-model-group"><span class="prio-model-label">Prioriteringsmodell</span>${models.map(([key, label]) =>
      `<button class="group-btn${selectedModel === key ? ' active' : ''}" onclick="setPrioriteringModel('${key}')">${label}</button>`
    ).join('')}</div>`;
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

  function renderRows(rows, options, helpers) {
    const {
      model,
      listWidth,
      rowHeight,
      groupHeight,
      barWidth,
      effortWidth,
      globalEditMode,
      priorityField,
      timeSaveIntField,
      timeSaveTextField,
      riskToNumber,
      features,
      stories,
    } = options;
    const {
      groupRowLeadHtml,
      listCellHtml,
      rowHasChildren,
      getEffortForItem,
      calcWsjf,
      tshirtClass,
      priorityBadgeClass,
      escHtml,
    } = helpers;

    return rows.map(row => {
      if (row.type === 'group') {
        return `<div style="display:flex;height:${groupHeight}px;background:var(--surface);border-bottom:1px solid var(--border);box-sizing:border-box;flex-shrink:0;">
          ${groupRowLeadHtml(row.label, { width: `${listWidth}px`, height: groupHeight })}
          <div style="flex:1;"></div>
        </div>`;
      }
      const item = row.item;
      const type = row.type;
      const fields = item.fields;
      const tshirt = fields['Custom.Tshirt'] || '–';
      const itemType = fields['Custom.Typ'] || '–';
      const superEpic = fields['Custom.SuperEpic'] || '–';
      const hasChildren = rowHasChildren(item, type, features, stories);
      const listSide = listCellHtml(item, {
        type,
        width: `${listWidth}px`,
        height: rowHeight,
        rowExtraStyle: 'overflow:hidden;',
        hasChildren,
        trailingHtml: `<span style="width:38px;flex-shrink:0;text-align:center;">${tshirt !== '–' ? `<span class="tshirt-badge ${tshirtClass(tshirt)}" style="font-size:0.6rem;">${tshirt}</span>` : '<span style="color:var(--muted);font-size:0.86rem;">–</span>'}</span>
        <span style="width:90px;flex-shrink:0;font-size:0.86rem;color:var(--muted);padding-left:8px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${itemType}</span>
        <span style="width:120px;flex-shrink:0;font-size:0.86rem;color:var(--muted);padding-left:8px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${superEpic}">${superEpic}</span>`
      });

      if (model === 'ranking') {
        const rawRank = fields['Microsoft.VSTS.Common.StackRank'];
        const rank = rawRank == null || rawRank === '' ? null : Number(rawRank);
        const value = Number.isFinite(rank) ? String(rank) : '–';
        return `<div data-ranking-item="${Number(item.id)}" style="display:flex;height:${rowHeight}px;border-bottom:1px solid rgba(125,133,144,.08);box-sizing:border-box;flex-shrink:0;align-items:center;">
          ${listSide}
          <div title="Microsoft.VSTS.Common.StackRank" style="width:220px;flex-shrink:0;text-align:center;padding:0 10px;box-sizing:border-box;font-family:'IBM Plex Mono',monospace;font-size:.86rem;color:var(--text);">${value}</div>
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
            <span style="font-family:'IBM Plex Mono',monospace;font-size:0.86rem;color:var(--text);width:18px;flex-shrink:0;text-align:right;">${value != null ? value : '–'}</span>
          </div>`;
        };
        const trashButton = globalEditMode ? `<button onclick="prioResetWsjfFields(${item.id})" style="background:none;border:none;cursor:pointer;color:var(--muted);font-size:0.90rem;flex-shrink:0;padding:0 6px;opacity:0.6;" title="Nollställ BV, TC, RR">🗑</button>` : '';
        return `<div style="display:flex;height:${rowHeight}px;border-bottom:1px solid rgba(125,133,144,.08);box-sizing:border-box;flex-shrink:0;align-items:center;">
          ${listSide}<div style="flex:1;display:flex;align-items:center;height:100%;box-sizing:border-box;min-width:fit-content;">
            <span class="wsjf-score-big" style="color:var(--accent2);min-width:48px;text-align:center;flex-shrink:0;" title="WSJF=(BV+TC+RR)/Effort">${score != null ? score : '–'}</span>
            ${barCell(businessValue, '#79c0ff', 'Microsoft.VSTS.Common.BusinessValue')}
            ${barCell(timeCriticality, '#d2a8ff', 'Microsoft.VSTS.Common.TimeCriticality')}
            ${barCell(risk, '#ff8a80', 'Custom.RiskreductionOpportunityEnablement')}
            <div style="width:${effortWidth}px;flex-shrink:0;display:flex;align-items:center;justify-content:center;border-left:1px solid var(--border);font-family:'IBM Plex Mono',monospace;font-size:0.84rem;color:var(--muted);height:100%;box-sizing:border-box;">${effort != null ? effort : '–'}</div>${trashButton}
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
              return `<button onclick="prioSetReach(${item.id},${value})" style="padding:2px 7px;font-size:0.86rem;font-family:'IBM Plex Mono',monospace;border-radius:4px;cursor:pointer;border:2px solid ${active ? 'var(--accent2)' : 'var(--border)'};background:${active ? 'rgba(88,166,255,.2)' : 'var(--surface2)'};color:${active ? 'var(--accent2)' : 'var(--muted)'};font-weight:${active ? '700' : '400'};">${value}</button>`;
            }).join('')
          : `<span style="font-family:'IBM Plex Mono',monospace;font-size:0.84rem;color:var(--text);">${reach != null ? reach : '–'}</span>`;
        const confidenceButtons = globalEditMode
          ? confidenceOptions.map(option => {
              const active = confidence === option.value;
              return `<button onclick="prioSetConfidence(${item.id},${option.value})" style="padding:2px 8px;font-size:0.86rem;font-family:'IBM Plex Mono',monospace;border-radius:4px;cursor:pointer;border:2px solid ${active ? '#d2a8ff' : 'var(--border)'};background:${active ? 'rgba(167,105,218,.2)' : 'var(--surface2)'};color:${active ? '#d2a8ff' : 'var(--muted)'};font-weight:${active ? '700' : '400'};">${option.label}</button>`;
            }).join('')
          : `<span style="font-family:'IBM Plex Mono',monospace;font-size:0.84rem;color:var(--text);">${confidence != null ? (confidence * 100) + '%' : '–'}</span>`;
        const trashButton = globalEditMode ? `<button onclick="prioResetRiceFields(${item.id})" style="background:none;border:none;cursor:pointer;color:var(--muted);font-size:0.90rem;padding:0 4px;opacity:0.6;" title="Rensa Reach & Confidence">🗑</button>` : '';
        const scoreWidth = 52;
        const reachWidth = barWidth;
        const impactWidth = barWidth;
        const confidenceWidth = 160;
        const reachPercent = reach != null ? Math.round(reach / 5 * 100) : 0;
        const reachCell = globalEditMode
          ? `<div style="width:${reachWidth}px;flex-shrink:0;display:flex;align-items:center;gap:3px;padding:0 8px;border-left:1px solid var(--border);box-sizing:border-box;height:100%;">${[1, 2, 3, 4, 5].map(value => `<button onclick="prioSetReach(${item.id},${value})" style="flex:1;padding:2px 0;font-size:0.86rem;font-family:'IBM Plex Mono',monospace;border-radius:3px;cursor:pointer;border:1px solid ${reach === value ? 'var(--accent2)' : 'var(--border)'};background:${reach === value ? 'rgba(88,166,255,.25)' : 'var(--surface2)'};color:${reach === value ? 'var(--accent2)' : 'var(--muted)'};">${value}</button>`).join('')}</div>`
          : `<div style="width:${reachWidth}px;flex-shrink:0;display:flex;align-items:center;gap:6px;padding:0 10px;border-left:1px solid var(--border);box-sizing:border-box;height:100%;"><div class="wsjf-bar-track" style="flex:1;"><div class="wsjf-bar-fill" style="width:${reachPercent}%;background:#6bdb78;"></div></div><span style="font-family:'IBM Plex Mono',monospace;font-size:0.86rem;color:var(--text);width:12px;text-align:right;">${reach != null ? reach : '–'}</span></div>`;
        const impactPercent = impact != null ? Math.round(impact / 13 * 100) : 0;
        const impactDrag = globalEditMode ? `onmousedown="wsjfBarDrag(event,${item.id},'Microsoft.VSTS.Common.BusinessValue',13)"` : '';
        const impactCell = `<div style="width:${impactWidth}px;flex-shrink:0;display:flex;align-items:center;gap:6px;padding:0 10px;border-left:1px solid var(--border);box-sizing:border-box;height:100%;"><div class="wsjf-bar-track" ${impactDrag} style="flex:1;${globalEditMode ? 'cursor:ew-resize;' : ''}"><div class="wsjf-bar-fill" style="width:${impactPercent}%;background:#79c0ff;"></div></div><span style="font-family:'IBM Plex Mono',monospace;font-size:0.86rem;color:var(--text);width:14px;text-align:right;">${impact != null ? impact : '–'}</span></div>`;
        const confidenceCell = globalEditMode
          ? `<div style="width:${confidenceWidth}px;flex-shrink:0;display:flex;align-items:center;gap:4px;padding:0 8px;border-left:1px solid var(--border);box-sizing:border-box;height:100%;">${confidenceOptions.map(option => `<button onclick="prioSetConfidence(${item.id},${option.value})" style="flex:1;padding:2px 0;font-size:0.86rem;font-family:'IBM Plex Mono',monospace;border-radius:3px;cursor:pointer;border:1px solid ${confidence === option.value ? '#d2a8ff' : 'var(--border)'};background:${confidence === option.value ? 'rgba(167,105,218,.2)' : 'var(--surface2)'};color:${confidence === option.value ? '#d2a8ff' : 'var(--muted)'};">${option.label}</button>`).join('')}</div>`
          : `<div style="width:${confidenceWidth}px;flex-shrink:0;display:flex;align-items:center;justify-content:center;padding:0 10px;border-left:1px solid var(--border);box-sizing:border-box;height:100%;"><span style="font-family:'IBM Plex Mono',monospace;font-size:0.84rem;color:#d2a8ff;">${confidence != null ? (confidence * 100) + '%' : '–'}</span></div>`;
        return `<div style="display:flex;height:${rowHeight}px;border-bottom:1px solid rgba(125,133,144,.08);box-sizing:border-box;flex-shrink:0;align-items:center;">
          ${listSide}<span style="font-family:'IBM Plex Mono',monospace;font-size:0.9rem;font-weight:700;color:var(--accent2);width:${scoreWidth}px;flex-shrink:0;text-align:center;" title="RICE=(Reach×Impact×Confidence)/Effort">${score != null ? score : '–'}</span>
          ${reachCell}${impactCell}${confidenceCell}<div style="width:${effortWidth}px;flex-shrink:0;display:flex;align-items:center;justify-content:center;border-left:1px solid var(--border);font-family:'IBM Plex Mono',monospace;font-size:0.84rem;color:var(--muted);height:100%;box-sizing:border-box;">${effort != null ? effort : '–'}</div>${trashButton}
        </div>`;
      }

      if (model === 'timesave') {
        const timeSaveValue = fields[timeSaveIntField] != null && fields[timeSaveIntField] !== '' ? Number(fields[timeSaveIntField]) : null;
        const timeSaveText = String(fields[timeSaveTextField] || '').trim();
        const integerCell = globalEditMode
          ? `<div style="width:160px;flex-shrink:0;display:flex;align-items:center;justify-content:center;padding:0 10px;border-left:1px solid var(--border);box-sizing:border-box;height:100%;"><input class="wsjf-input" type="text" inputmode="numeric" value="${timeSaveValue != null && Number.isFinite(timeSaveValue) ? timeSaveValue : ''}" style="width:78px;text-align:center;" placeholder="0" onblur="prioSaveTimeSaveInt(${item.id},this)" onclick="event.stopPropagation()" /></div>`
          : `<div style="width:160px;flex-shrink:0;display:flex;align-items:center;justify-content:center;padding:0 10px;border-left:1px solid var(--border);box-sizing:border-box;height:100%;font-family:'IBM Plex Mono',monospace;font-size:0.9rem;color:var(--text);">${timeSaveValue != null && Number.isFinite(timeSaveValue) ? timeSaveValue : '–'}</div>`;
        const textCell = globalEditMode
          ? `<div style="flex:1;min-width:240px;display:flex;align-items:center;padding:0 10px;border-left:1px solid var(--border);box-sizing:border-box;height:100%;"><input class="col-filter" type="text" value="${escHtml(timeSaveText)}" style="width:100%;font-size:0.82rem;padding:4px 8px;" placeholder="" onblur="prioSaveTimeSaveText(${item.id},this)" onclick="event.stopPropagation()" /></div>`
          : `<div style="flex:1;min-width:240px;display:flex;align-items:center;padding:0 10px;border-left:1px solid var(--border);box-sizing:border-box;height:100%;font-size:0.84rem;color:${timeSaveText ? 'var(--text)' : 'var(--muted)'};overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${escHtml(timeSaveText)}">${timeSaveText ? escHtml(timeSaveText) : '–'}</div>`;
        return `<div style="display:flex;height:${rowHeight}px;border-bottom:1px solid rgba(125,133,144,.08);box-sizing:border-box;flex-shrink:0;align-items:center;">${listSide}${integerCell}${textCell}</div>`;
      }

      if (model === 'prio15') {
        const rawPriority = fields['Microsoft.VSTS.Common.Priority'];
        const parsedPriority = rawPriority != null && rawPriority !== '' ? Number(rawPriority) : null;
        const priority = Number.isFinite(parsedPriority) && parsedPriority >= 1 && parsedPriority <= 5 ? parsedPriority : null;
        const priorityPanel = globalEditMode
          ? `<div style="display:flex;align-items:center;gap:5px;padding:0 14px;">${[1, 2, 3, 4, 5].map(value => {
              const active = priority === value;
              const color = value <= 2 ? '#ff8a80' : value === 3 ? '#f0c040' : '#6bdb78';
              return `<button onclick="prioSetMsPriority(${item.id},${value})" style="padding:3px 10px;font-size:0.86rem;font-family:'IBM Plex Mono',monospace;border-radius:4px;cursor:pointer;border:2px solid ${active ? color : 'var(--border)'};background:${active ? color + '22' : 'var(--surface2)'};color:${active ? color : 'var(--muted)'};font-weight:${active ? '700' : '400'};transition:all .1s;">${value}</button>`;
            }).join('')}<button onclick="saveField(${item.id},'Microsoft.VSTS.Common.Priority','')" style="background:none;border:none;cursor:pointer;color:var(--muted);font-size:0.90rem;padding:0 4px;opacity:0.6;" title="Rensa">🗑</button></div>`
          : `<div style="padding:0 14px;">${priority != null ? `<span style="font-family:'IBM Plex Mono',monospace;font-size:0.88rem;font-weight:700;color:${priority <= 2 ? '#ff8a80' : priority === 3 ? '#f0c040' : '#6bdb78'};">Prio ${priority}</span>` : '<span style="color:var(--muted);font-size:0.84rem;">–</span>'}</div>`;
        return `<div style="display:flex;height:${rowHeight}px;border-bottom:1px solid rgba(125,133,144,.08);box-sizing:border-box;flex-shrink:0;align-items:center;">${listSide}${priorityPanel}</div>`;
      }

      const moscowOptions = ['Must', 'Should', 'Could', "Won't"];
      const moscowColors = { Must: '#ff8a80', Should: '#f0c040', Could: '#6bdb78', "Won't": '#b0bcc8' };
      const currentPriority = fields[priorityField] || null;
      const moscowPanel = globalEditMode
        ? `<div style="display:flex;align-items:center;gap:5px;padding:0 14px;">${moscowOptions.map(value => {
            const active = currentPriority === value;
            return `<button onclick="(()=>{const item=allItems.find(i=>i.id===${item.id});if(!item)return;const val=item.fields['${priorityField}']==='${value}' ? '' : '${value}';item.fields['${priorityField}']=val||null;savePriorityLevel(${item.id},val);})()" style="padding:3px 9px;font-size:0.86rem;font-family:'IBM Plex Mono',monospace;border-radius:4px;cursor:pointer;border:2px solid ${active ? moscowColors[value] : 'var(--border)'};background:${active ? moscowColors[value] + '22' : 'var(--surface2)'};color:${active ? moscowColors[value] : 'var(--muted)'};font-weight:${active ? '700' : '400'};transition:all .1s;">${value}</button>`;
          }).join('')}<button onclick="(async()=>{const item=allItems.find(i=>i.id===${item.id});if(!item)return;item.fields['${priorityField}']=null;await savePriorityLevel(${item.id},'');})()" style="background:none;border:none;cursor:pointer;color:var(--muted);font-size:0.90rem;padding:0 4px;opacity:0.6;" title="Rensa">🗑</button></div>`
        : `<div style="padding:0 14px;">${currentPriority ? `<span class="prio-badge ${priorityBadgeClass(currentPriority)}" style="font-size:0.84rem;">${currentPriority}</span>` : '<span style="color:var(--muted);font-size:0.84rem;">–</span>'}</div>`;
      return `<div style="display:flex;height:${rowHeight}px;border-bottom:1px solid rgba(125,133,144,.08);box-sizing:border-box;flex-shrink:0;align-items:center;">${listSide}${moscowPanel}</div>`;
    }).join('');
  }

  function renderModelHeader(model) {
    if (model === 'ranking') return `<span style="padding:0 14px;font-family:'IBM Plex Mono',monospace;font-size:.86rem;color:var(--accent2);font-weight:700;">Ranking</span>`;
    if (model === 'moscow') return `<span style="display:flex;align-items:center;padding:0 14px;font-family:'IBM Plex Mono',monospace;font-size:0.86rem;color:var(--muted);white-space:nowrap;gap:6px;">
      <span style="color:var(--accent2);font-weight:700;">MoSCoW</span><span>·</span><span style="color:#ff8a80;">Must</span><span>·</span><span style="color:#f0c040;">Should</span><span>·</span><span style="color:#6bdb78;">Could</span><span>·</span><span style="color:#b0bcc8;">Won't</span>
    </span>`;
    if (model === 'prio15') return `<span style="display:flex;align-items:center;padding:0 14px;font-family:'IBM Plex Mono',monospace;font-size:0.86rem;color:var(--muted);white-space:nowrap;gap:6px;">
      <span style="color:var(--accent2);font-weight:700;">Prio 1-5</span><span>·</span><span>1 = högst prioritet</span><span>·</span><span>5 = lägst prioritet</span>
    </span>`;
    if (model === 'timesave') return `<span style="display:flex;align-items:center;padding:0 14px;font-family:'IBM Plex Mono',monospace;font-size:0.86rem;color:var(--muted);white-space:nowrap;gap:6px;">
      <span style="color:var(--accent2);font-weight:700;">Tidsbesparing</span><span>·</span><span>Bedömd besparing och motivering</span>
    </span>`;
    if (model === 'rice') return `<span style="display:flex;align-items:center;padding:0 14px;font-family:'IBM Plex Mono',monospace;font-size:0.86rem;color:var(--muted);white-space:nowrap;gap:4px;">
      <span style="color:var(--accent2);font-weight:700;">RICE</span><span>=</span><span style="color:#6bdb78;">(Reach</span><span>×</span><span style="color:#79c0ff;">Impact</span><span>×</span><span style="color:#d2a8ff;">Confidence)</span><span>/</span><span style="color:var(--text);font-weight:600;">Effort</span>
    </span>`;
    return `<div style="display:flex;align-items:center;padding:0 10px;background:var(--surface2);border-bottom:2px solid var(--border);font-family:'IBM Plex Mono',monospace;font-size:0.86rem;color:var(--muted);white-space:nowrap;gap:4px;height:100%;box-sizing:border-box;">
      <span style="color:var(--accent2);font-weight:700;">WSJF</span><span>=</span><span style="color:#79c0ff;">(BV</span><span>+</span><span style="color:#d2a8ff;">TC</span><span>+</span><span style="color:#ff8a80;">RR)</span><span>/</span><span style="color:var(--text);font-weight:600;">Effort</span>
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
      allItems,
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
      escHtml,
    } = helpers;
    const listWidth = hierarchyListWidth;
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
    const modelButtons = renderModelButtons(state.model);
    const groupingToolbar = groupingToolbarHtml({
      groupMode: state.groupMode,
      modeVarName: 'prioState.groupMode',
      renderFnName: 'renderPrioritering',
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
      labelStyle: "flex:1;font-family:'IBM Plex Mono',monospace;font-size:0.6rem;text-transform:uppercase;color:var(--muted);",
      extraHtml:
        `<span style="width:38px;flex-shrink:0;text-align:center;font-family:'IBM Plex Mono',monospace;font-size:0.64rem;text-transform:uppercase;color:var(--muted);">T-shirt</span>` +
        `<span style="width:90px;flex-shrink:0;padding-left:8px;">` +
          `<select class="col-filter inline-muted-select" onchange="setPrioriteringTypFilter(this.value)">` +
            `<option value="">Typ: Alla</option>` +
            typValues.map(value => `<option value="${value.toLowerCase()}" ${state.typFilter === value.toLowerCase() ? 'selected' : ''}>${value}</option>`).join('') +
          `</select>` +
        `</span>` +
        `<span style="width:120px;flex-shrink:0;padding-left:8px;">` +
          `<select class="col-filter inline-muted-select" onchange="setPrioriteringSuperFilter(this.value)">` +
            `<option value="">Super Epic: Alla</option>` +
            superValues.map(value => `<option value="${value.toLowerCase()}" ${state.superFilter === value.toLowerCase() ? 'selected' : ''}>${value}</option>`).join('') +
          `</select>` +
        `</span>`,
    });
    const modelHeaderHtml = renderModelHeader(state.model);
    const columnHeaderHtml = renderColumnHeader(state.model, { barWidth, effortWidth });
    const rowsHtml = renderRows(rows, {
      model: state.model,
      listWidth,
      rowHeight,
      groupHeight,
      barWidth,
      effortWidth,
      globalEditMode,
      priorityField,
      timeSaveIntField,
      timeSaveTextField,
      riskToNumber,
      features,
      stories,
    }, {
      groupRowLeadHtml: hierarchyGroupRowLeadHtml,
      listCellHtml: hierarchyListCellHtml,
      rowHasChildren: hierarchyRowHasChildren,
      getEffortForItem,
      calcWsjf,
      tshirtClass,
      priorityBadgeClass,
      escHtml,
    });

    wrap.innerHTML = renderShell({
      groupingToolbar,
      filterRow,
      listWidth,
      headerHeight: 40,
      listHeaderHtml,
      modelHeaderHtml,
      columnHeaderHtml,
      rowsHtml,
    });
  }

  global.DevOpsPrioriteringView = Object.freeze({ renderShell, renderRows, renderModelButtons, renderTargetAppsFilter, renderModelHeader, renderColumnHeader, renderTab });
})(window);
