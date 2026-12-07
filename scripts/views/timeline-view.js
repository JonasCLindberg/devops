(function initializeDevOpsTimelineView(global) {
  function renderTargetAppsOptions(items, selectedFilter) {
    const options = [...new Set((items || [])
      .filter(item => item.fields['System.WorkItemType'] === 'Epic'
        && (item.fields['System.TeamProject'] || item.fields['System.AreaPath'] || '').split('\\')[0] === 'Roadmap')
      .flatMap(item => (item.fields['Custom.Targetapps'] || '').split(',').map(value => value.trim()))
      .filter(Boolean))].sort();
    return options.map(value => `<option value="${value.toLowerCase()}" ${selectedFilter === value.toLowerCase() ? 'selected' : ''}>${value}</option>`).join('');
  }

  function renderRoadmapLegend(items, selectedKeys) {
    return (items || []).map(item => {
      const selected = selectedKeys.has(item.key);
      return `<label class="timeline-legend-item">
        <input class="timeline-legend-input" type="checkbox" ${selected ? 'checked' : ''} onchange="toggleTimelineRoadmap('${item.key}')">
        <span class="timeline-legend-swatch" style="background:${selected ? item.color : 'transparent'};border:2px solid ${item.color};"></span>
        ${item.label}
      </label>`;
    }).join('');
  }

  function buildDateScale(epics, startField, targetField, today, columnWidth) {
    const allDates = (epics || []).flatMap(epic => {
      const start = epic.fields[startField];
      const target = epic.fields[targetField];
      return [start, target || (start ? today.toISOString().slice(0, 10) : null)].filter(Boolean);
    }).map(value => new Date(value));
    const minDate = allDates.length ? new Date(Math.min(...allDates)) : new Date();
    const maxDate = allDates.length ? new Date(Math.max(...allDates)) : new Date();
    const rangeStart = new Date(minDate.getFullYear(), minDate.getMonth() - 1, 1);
    const rangeEnd = new Date(maxDate.getFullYear(), maxDate.getMonth() + 2, 1);
    const months = [];
    let month = new Date(rangeStart);
    while (month < rangeEnd) {
      months.push(new Date(month));
      month = new Date(month.getFullYear(), month.getMonth() + 1, 1);
    }
    const totalWidth = months.length * columnWidth;
    const totalMs = rangeEnd - rangeStart;
    const dateToX = value => value ? Math.round((new Date(value) - rangeStart) / totalMs * totalWidth) : null;
    return { rangeStart, rangeEnd, months, columnWidth, totalWidth, totalMs, dateToX };
  }

  function renderDateAxis(months, today, columnWidth, totalWidth, dateToX) {
    const todayX = dateToX(today);
    const todayLine = todayX >= 0 && todayX <= totalWidth
      ? `<div style="position:absolute;left:${todayX}px;top:0;bottom:0;width:2px;background:var(--accent2);opacity:0.45;z-index:3;pointer-events:none;"></div>`
      : '';
    const gridLines = months.map((_, index) => `<div style="position:absolute;left:${index * columnWidth}px;top:0;bottom:0;width:1px;background:var(--border);opacity:0.4;pointer-events:none;"></div>`).join('');
    const monthHeaders = months.map(month => {
      const isCurrent = month.getFullYear() === today.getFullYear() && month.getMonth() === today.getMonth();
      return `<div style="width:${columnWidth}px;flex-shrink:0;border-right:1px solid var(--border);display:flex;align-items:center;justify-content:center;font-family:'IBM Plex Mono',monospace;font-size:0.64rem;${isCurrent ? 'color:var(--accent2);font-weight:700;' : 'color:var(--muted);'}">${month.toLocaleDateString('sv-SE', { month: 'short', year: '2-digit' })}</div>`;
    }).join('');
    return { todayLine, gridLines, monthHeaders };
  }

  function renderLabelRows(rows, options, helpers) {
    const { listWidth, rowHeight, groupHeight, borderBottom, groupBorder, features, stories } = options;
    const { renderGroupLead, rowHasChildren, renderHierarchyCell } = helpers;
    return (rows || []).map(row => {
      if (row.type === 'group') {
        return `<div style="height:${groupHeight}px;display:flex;align-items:center;background:var(--surface);${groupBorder}box-sizing:border-box;">${renderGroupLead(row.label, { width: `${listWidth}px`, height: groupHeight, borderRight: 'none', prefix: '▸ ' })}</div>`;
      }
      const hasChildren = rowHasChildren(row.item, row.type, features, stories);
      return renderHierarchyCell(row.item, {
        type: row.type,
        width: `${listWidth}px`,
        height: rowHeight,
        borderRight: 'none',
        rowExtraStyle: `${borderBottom}overflow:hidden;`,
        hasChildren,
      });
    }).join('');
  }

  function renderDateCells(rows, field, options, helpers) {
    const { rowHeight, groupHeight, globalEditMode, borderBottom, groupBorder } = options;
    const { formatDate } = helpers;
    return (rows || []).map(row => {
      if (row.type === 'group') return `<div style="height:${groupHeight}px;background:var(--surface);${groupBorder}box-sizing:border-box;"></div>`;
      const item = row.item;
      const value = formatDate(item.fields[field]);
      if (globalEditMode) {
        return `<div style="height:${rowHeight}px;${borderBottom}box-sizing:border-box;display:flex;align-items:center;padding:0 4px;gap:2px;">
          <input class="tl-date-input" type="date" value="${value}" style="flex:1;min-width:0;" onchange="allItems.find(i=>i.id===${item.id}).fields['${field}']=this.value;saveField(${item.id},'${field}',this.value)">
          <button onclick="(()=>{const item=allItems.find(i=>i.id===${item.id});if(!item)return;item.fields['${field}']=null;saveField(${item.id},'${field}','');setTimeout(()=>renderTimeline(),400);})()" style="background:none;border:none;cursor:pointer;color:var(--muted);font-size:0.8rem;padding:0 2px;flex-shrink:0;opacity:0.6;" title="Rensa datum">🗑</button>
        </div>`;
      }
      return `<div style="height:${rowHeight}px;${borderBottom}box-sizing:border-box;display:flex;align-items:center;justify-content:center;">
        <span style="font-family:'IBM Plex Mono',monospace;font-size:0.71rem;color:${value ? 'var(--text)' : 'var(--muted)'};">${value || '–'}</span>
      </div>`;
    }).join('');
  }

  function renderScoreRows(rows, options, helpers) {
    const { groupHeight, rowHeight, groupBorder, borderBottom, scoreWidth, priorityField } = options;
    const { calcWsjf, getEffortForItem } = helpers;
    const moscowColors = { Must: '#ff8a80', Should: '#f0c040', Could: '#6bdb78', "Won't": '#b0bcc8' };
    return (rows || []).map(row => {
      if (row.type === 'group') return `<div style="height:${groupHeight}px;background:var(--surface);${groupBorder}box-sizing:border-box;"></div>`;
      const fields = row.item.fields;
      const businessValue = fields['Microsoft.VSTS.Common.BusinessValue'] ?? null;
      const timeCriticality = fields['Microsoft.VSTS.Common.TimeCriticality'] ?? null;
      const riskRaw = fields['Custom.RiskreductionOpportunityEnablement'] ?? null;
      const risk = riskRaw != null ? Number(riskRaw) || null : null;
      const effort = getEffortForItem(row.item);
      const wsjf = calcWsjf(businessValue, timeCriticality, risk, effort);
      const moscow = fields[priorityField] || null;
      const moscowColor = moscow ? (moscowColors[moscow] || 'var(--muted)') : null;
      const reach = fields['Custom.Reach'] != null ? Number(fields['Custom.Reach']) : null;
      const confidence = fields['Custom.Confidence'] != null ? Number(fields['Custom.Confidence']) : null;
      const impact = businessValue != null ? Number(businessValue) : null;
      const rice = (reach != null && impact != null && confidence != null && effort)
        ? +((reach * impact * confidence) / effort).toFixed(1)
        : null;
      return `<div style="height:${rowHeight}px;${borderBottom}box-sizing:border-box;display:flex;align-items:center;">
        <span style="width:${scoreWidth}px;text-align:center;font-family:'IBM Plex Mono',monospace;font-size:0.74rem;font-weight:700;color:${wsjf != null ? 'var(--accent2)' : 'var(--muted)'};flex-shrink:0;" title="WSJF">${wsjf != null ? wsjf : '–'}</span>
        <span style="width:${scoreWidth}px;text-align:center;font-size:0.74rem;flex-shrink:0;border-left:1px solid var(--border);" title="MoSCoW">${moscow ? `<span style="color:${moscowColor};font-weight:700;font-size:0.66rem;">${moscow}</span>` : '–'}</span>
        <span style="width:${scoreWidth}px;text-align:center;font-family:'IBM Plex Mono',monospace;font-size:0.74rem;font-weight:700;color:${rice != null ? 'var(--accent2)' : 'var(--muted)'};flex-shrink:0;border-left:1px solid var(--border);" title="RICE">${rice != null ? rice : '–'}</span>
      </div>`;
    }).join('');
  }

  function renderListRows(rows, options, helpers) {
    const {
      listWidth,
      scoreWidth,
      rowHeight,
      groupHeight,
      borderBottom,
      groupBorder,
      priorityField,
      timeSaveField,
    } = options;
    return (rows || []).map(row => {
      if (row.type === 'group') {
        const label = `<div style="height:${groupHeight}px;display:flex;align-items:center;background:var(--surface);${groupBorder}box-sizing:border-box;flex:1;">${helpers.renderGroupLead(row.label, { width: `${listWidth}px`, height: groupHeight, borderRight: 'none', prefix: '▸ ' })}</div>`;
        const scores = `<div style="height:${groupHeight}px;background:var(--surface);${groupBorder}box-sizing:border-box;display:flex;"><span style="width:${scoreWidth}px;"></span><span style="width:${scoreWidth}px;"></span><span style="width:${scoreWidth}px;"></span><span style="width:${scoreWidth}px;"></span></div>`;
        return `<div style="display:flex;align-items:center;">${label}${scores}</div>`;
      }

      const item = row.item;
      const fields = item.fields;
      const label = helpers.renderHierarchyCell(item, {
        type: row.type,
        width: `calc(${listWidth}px - ${scoreWidth * 4}px)`,
        height: rowHeight,
        borderRight: 'none',
        rowExtraStyle: `${borderBottom}overflow:hidden;`,
        hasChildren: helpers.rowHasChildren(item, row.type, helpers.features, helpers.stories),
      });
      const businessValue = fields['Microsoft.VSTS.Common.BusinessValue'] ?? null;
      const timeCriticality = fields['Microsoft.VSTS.Common.TimeCriticality'] ?? null;
      const riskRaw = fields['Custom.RiskreductionOpportunityEnablement'] ?? null;
      const risk = riskRaw != null ? Number(riskRaw) || null : null;
      const effort = helpers.getEffortForItem(item);
      const wsjf = helpers.calcWsjf(businessValue, timeCriticality, risk, effort);
      const moscow = fields[priorityField] || null;
      const moscowColor = moscow ? (helpers.moscowColors[moscow] || 'var(--muted)') : null;
      const reach = fields['Custom.Reach'] != null ? Number(fields['Custom.Reach']) : null;
      const confidence = fields['Custom.Confidence'] != null ? Number(fields['Custom.Confidence']) : null;
      const impact = businessValue != null ? Number(businessValue) : null;
      const rice = (reach != null && impact != null && confidence != null && effort)
        ? +((reach * impact * confidence) / effort).toFixed(1)
        : null;
      const timeSave = fields[timeSaveField] != null && fields[timeSaveField] !== '' ? Number(fields[timeSaveField]) : null;
      const scores = `<span style="width:${scoreWidth}px;text-align:center;font-family:'IBM Plex Mono',monospace;font-size:0.74rem;font-weight:700;color:${wsjf != null ? 'var(--accent2)' : 'var(--muted)'};flex-shrink:0;" title="WSJF">${wsjf != null ? wsjf : '–'}</span>`
        + `<span style="width:${scoreWidth}px;text-align:center;font-size:0.74rem;flex-shrink:0;border-left:1px solid var(--border);" title="MoSCoW">${moscow ? `<span style="color:${moscowColor};font-weight:700;font-size:0.66rem;">${moscow}</span>` : '–'}</span>`
        + `<span style="width:${scoreWidth}px;text-align:center;font-family:'IBM Plex Mono',monospace;font-size:0.74rem;font-weight:700;color:${rice != null ? 'var(--accent2)' : 'var(--muted)'};flex-shrink:0;border-left:1px solid var(--border);" title="RICE">${rice != null ? rice : '–'}</span>`
        + `<span style="width:${scoreWidth}px;text-align:center;font-family:'IBM Plex Mono',monospace;font-size:0.74rem;font-weight:700;color:${timeSave != null && Number.isFinite(timeSave) ? 'var(--accent2)' : 'var(--muted)'};flex-shrink:0;border-left:1px solid var(--border);" title="Tidsbesparing">${timeSave != null && Number.isFinite(timeSave) ? Math.round(timeSave) : '–'}</span>`;
      return `<div style="display:flex;align-items:center;">${label}${scores}</div>`;
    }).join('');
  }

  function renderChartRows(rows, options, helpers) {
    const {
      startField,
      targetField,
      rowHeight,
      groupHeight,
      globalEditMode,
      today,
    } = options;
    const { dateToX, barColor, formatDate } = helpers;
    const borderBottom = 'border-bottom:1px solid rgba(125,133,144,.08);';
    const groupBorder = 'border-bottom:1px solid var(--border);';

    return (rows || []).map(row => {
      const isGroup = row.type === 'group';
      const height = isGroup ? groupHeight : rowHeight;
      const border = isGroup ? groupBorder : borderBottom;
      const background = isGroup ? 'background:var(--surface);' : '';
      if (isGroup) return `<div style="height:${height}px;${background}${border}box-sizing:border-box;position:relative;"></div>`;

      const item = row.item;
      const start = item.fields[startField];
      const target = item.fields[targetField];
      const startX = dateToX(start);
      const endX = target ? dateToX(target) : (start ? dateToX(today) : null);
      const tshirt = item.fields['Custom.Tshirt'] || '';
      const color = barColor(item);
      let bar = '';

      const noBar = startX === null && endX === null;
      const clickHandler = globalEditMode && noBar ? `onclick="tlCreateBar(${item.id})"` : '';
      const hoverCursor = globalEditMode && noBar ? 'cursor:pointer;' : '';

      if (startX !== null && endX !== null && endX > startX) {
        const width = endX - startX;
        const dimmed = !target ? ';opacity:0.65' : '';
        if (globalEditMode) {
          bar = `<div class="tl-draggable" data-id="${item.id}" data-sf="${startField}" data-tf="${targetField}" style="position:absolute;left:${startX}px;width:${width}px;height:16px;top:${(rowHeight - 16) / 2}px;border-radius:8px;background:${color}${dimmed};display:flex;align-items:center;padding:0 4px;overflow:hidden;font-size:0.86rem;font-family:'IBM Plex Mono',monospace;color:#fff;font-weight:700;white-space:nowrap;cursor:grab;" title="${formatDate(start)} → ${target ? formatDate(target) : 'idag'}${!target ? ' ⚠' : ''}"><div class="tl-drag-left tl-drag-handle"></div><span style="flex:1;overflow:hidden;text-overflow:ellipsis;pointer-events:none;">${tshirt}</span><div class="tl-drag-right tl-drag-handle"></div></div>`;
        } else {
          bar = `<div style="position:absolute;left:${startX}px;width:${width}px;height:16px;top:${(rowHeight - 16) / 2}px;border-radius:8px;background:${color}${dimmed};display:flex;align-items:center;padding:0 6px;overflow:hidden;font-size:0.86rem;font-family:'IBM Plex Mono',monospace;color:#fff;font-weight:700;white-space:nowrap;" title="${formatDate(start)} → ${target ? formatDate(target) : 'idag'}${!target ? ' ⚠' : ''}">${tshirt}</div>`;
        }
      } else if (startX !== null) {
        bar = `<div style="position:absolute;left:${startX}px;width:14px;height:14px;top:${(rowHeight - 14) / 2}px;border-radius:50%;background:${color};opacity:0.7;" title="Start: ${formatDate(start)}"></div>`;
      } else if (endX !== null) {
        bar = `<div style="position:absolute;left:${Math.max(0, endX - 14)}px;width:14px;height:14px;top:${(rowHeight - 14) / 2}px;border-radius:50%;background:${color};opacity:0.35;" title="Target: ${formatDate(target)}"></div>`;
      }

      return `<div style="height:${height}px;${border}box-sizing:border-box;position:relative;${hoverCursor}" ${clickHandler}>${bar}</div>`;
    }).join('');
  }

  global.DevOpsTimelineView = Object.freeze({ renderTargetAppsOptions, renderRoadmapLegend, buildDateScale, renderDateAxis, renderLabelRows, renderDateCells, renderScoreRows, renderListRows, renderChartRows });
})(window);
