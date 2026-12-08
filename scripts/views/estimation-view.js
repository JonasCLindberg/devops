(function initializeDevOpsEstimationView(global) {
  function renderTargetAppsFilter(options, roadmapSelected, selectedFilter) {
    if (!roadmapSelected) return '';
    return `<div style="display:flex;align-items:center;gap:8px;padding:5px 16px;border-bottom:1px solid var(--border);background:var(--surface);flex-shrink:0;">
      <select class="prio-select" style="font-size:0.84rem;width:200px;" onchange="estimationState.targetappsFilter=this.value.toLowerCase();renderEstimering()">
        <option value="" ${!selectedFilter ? 'selected' : ''}>Target Apps: Alla</option>
        ${(options || []).map(value => `<option value="${value.toLowerCase()}" ${selectedFilter === value.toLowerCase() ? 'selected' : ''}>${value}</option>`).join('')}
      </select>
    </div>`;
  }

  function renderShell(options) {
    const { groupingToolbar, filterRow, listWidth, listHeaderHtml, rowsHtml, sizingGuidePanel } = options;
    return `<div class="prio-view" style="position:relative;">${groupingToolbar}${filterRow}
      <div style="flex:1;overflow:hidden;display:flex;flex-direction:column;">
        <div style="display:flex;height:32px;flex-shrink:0;background:var(--surface2);border-bottom:2px solid var(--border);align-items:center;">
          <div style="width:${listWidth}px;flex-shrink:0;border-right:2px solid var(--border);box-sizing:border-box;">${listHeaderHtml}</div>
          <div class="est-col-effort" style="flex-shrink:0;padding:0 10px;font-family:'IBM Plex Mono',monospace;font-size:0.64rem;text-transform:uppercase;color:var(--muted);border-left:2px solid var(--border);box-sizing:border-box;"><button class="btn btn-outline" style="width:auto;padding:2px 8px;font-size:0.64rem;line-height:1.1;" onclick="toggleEstSizingGuide('effort')">Effort</button></div>
          <div class="est-col-tshirt" style="flex-shrink:0;padding:0 10px;font-family:'IBM Plex Mono',monospace;font-size:0.64rem;text-transform:uppercase;color:var(--muted);border-left:1px solid var(--border);box-sizing:border-box;"><button class="btn btn-outline" style="width:auto;padding:2px 8px;font-size:0.64rem;line-height:1.1;" onclick="toggleEstSizingGuide('tshirt')">T-shirt</button></div>
          <div class="est-col-bar" style="flex-shrink:0;padding:0 10px;font-family:'IBM Plex Mono',monospace;font-size:0.64rem;text-transform:uppercase;color:var(--muted);border-left:1px solid var(--border);box-sizing:border-box;">Storlek</div>
        </div>
        <div style="flex:1;overflow-y:auto;" id="est-scroll">${rowsHtml}</div>
      </div>${sizingGuidePanel}
    </div>`;
  }

  function renderLegends(ticketSizes, epicSizes, tshirtClass) {
    const header = text => `<th style="padding:2px 8px 2px 4px;color:var(--muted);font-weight:600;border-bottom:1px solid var(--border);white-space:nowrap;">${text}</th>`;
    const badgeCell = size => `<td style="padding:1px 8px 1px 4px;"><span class="tshirt-badge ${tshirtClass(size)}">${size}</span></td>`;
    const textCell = text => `<td style="padding:1px 4px;color:var(--text);white-space:nowrap;">${text}</td>`;
    const legend = rows => `<div style="display:flex;flex-direction:column;gap:3px;"><table style="border-collapse:collapse;font-family:'IBM Plex Mono',monospace;font-size:0.68rem;"><tbody>${rows}</tbody></table></div>`;
    const effort = legend((ticketSizes || []).map(row => `<tr>${badgeCell(row.size)}${textCell(row.ticketSize)}</tr>`).join(''));
    const tshirt = legend((epicSizes || []).map(row => `<tr>${badgeCell(row.size)}${textCell(row.kommentar)}</tr>`).join(''));
    return {
      effort,
      tshirt,
      separator: '<div style="width:1px;background:var(--border);flex-shrink:0;align-self:stretch;margin:0 8px;"></div>',
    };
  }

  function renderSizingGuidePanel(openMode, effortLegend, tshirtLegend) {
    if (!openMode) return '';
    const title = openMode === 'effort' ? 'T-shirt - Ticket Effort' : 'T-shirt - Epic guesstimate';
    const body = openMode === 'effort' ? effortLegend : tshirtLegend;
    return `<div style="position:absolute;top:108px;right:14px;z-index:12;max-width:360px;background:var(--surface);border:1px solid var(--border);border-radius:10px;box-shadow:0 16px 28px rgba(0,0,0,.35);padding:10px 12px;">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:6px;">
        <span style="font-family:'IBM Plex Mono',monospace;font-size:0.68rem;text-transform:uppercase;color:var(--muted);">${title}</span>
        <button class="btn btn-outline btn-xs-icon" onclick="toggleEstSizingGuide('${openMode}')" title="Stang">x</button>
      </div>
      ${body}
    </div>`;
  }

  function renderRows(rows, options, helpers) {
    const {
      rowHeight,
      storyHeight,
      groupHeight,
      listWidth,
      tshirt2Data,
      globalEditMode,
      groupBorder,
      borderBottom,
    } = options;
    const { features, stories } = helpers;

    const renderItemRow = (item, type) => {
      const fields = item.fields;
      const height = type === 'feature' || type === 'story' ? storyHeight : rowHeight;
      const hasChildren = helpers.hasChildren(item, type, features, stories);
      const effort = helpers.getEffort(item);
      const value = effort != null && effort !== '' ? effort : '';
      const tShirt = fields['Custom.Tshirt'] || '';
      const tShirtFte = tshirt2Data.find(row => row.size === tShirt)?.fte ?? null;
      const maxFte = Math.max(...tshirt2Data.map(row => row.fte), 1);
      const barPercent = tShirtFte != null ? Math.round(tShirtFte / maxFte * 100) : 0;
      const barColor = { XS: '#c9d1d9', S: '#6bdb78', M: '#79c0ff', L: '#f0c040', XL: '#ff8a80', XXL: '#d2a8ff' }[tShirt] || 'var(--muted)';
      const barCell = tShirtFte != null
        ? `<div style="display:flex;align-items:center;width:100%;"><div style="flex:1;height:8px;background:rgba(125,133,144,.15);border-radius:4px;overflow:hidden;"><div style="width:${barPercent}%;height:100%;background:${barColor};border-radius:4px;transition:width .2s;"></div></div></div>`
        : '<span style="color:var(--muted)">–</span>';
      const effortButtons = [['XS', 5], ['S', 8], ['M', 13], ['L', 21], ['XL', 34]].map(([label, amount]) => {
        const active = Number(value) === amount;
        return `<button onclick="setEffort(${item.id}, ${amount}, this.parentElement.querySelector('.effort-input'))" style="padding:1px 4px;font-size:0.64rem;font-family:'IBM Plex Mono',monospace;border-radius:3px;cursor:pointer;border:1px solid ${active ? 'transparent' : 'var(--border)'};background:${active ? 'rgba(88,166,255,.2)' : 'var(--surface2)'};color:${active ? 'var(--accent)' : 'var(--muted)'};transition:all .1s;flex-shrink:0;">${label}</button>`;
      }).join('');
      const effortCell = globalEditMode
        ? `<div style="display:flex;align-items:center;gap:2px;flex-wrap:nowrap;"><input class="effort-input" type="text" inputmode="numeric" value="${value}" placeholder="\u2013" onblur="saveEffort(${item.id}, this)" onkeydown="effortKeydown(event,${item.id},this,'${value}')" style="width:54px;"/>${effortButtons}</div>`
        : `<span style="font-family:'IBM Plex Mono',monospace;font-size:0.88rem;color:var(--muted);">${value || '\u2013'}</span>`;
      const tShirtButtons = ['XS', 'S', 'M', 'L', 'XL', 'XXL'].map(size => {
        const active = tShirt === size;
        return `<button onclick="saveField(${item.id},'Custom.Tshirt','${active ? '' : size}')" style="padding:1px 4px;font-size:0.64rem;font-family:'IBM Plex Mono',monospace;border-radius:3px;cursor:pointer;border:1px solid ${active ? 'transparent' : 'var(--border)'};background:${active ? 'rgba(88,166,255,.2)' : 'var(--surface2)'};color:${active ? 'var(--accent)' : 'var(--muted)'};transition:all .1s;flex-shrink:0;" title="${active ? 'Klicka för att rensa' : size}">${size}</button>`;
      }).join('');
      const tShirtCell = globalEditMode
        ? `<div style="display:flex;align-items:center;gap:2px;flex-wrap:nowrap;">${tShirtButtons}</div>`
        : (tShirt ? `<span class="tshirt-badge ${helpers.tshirtClass(tShirt)}">${tShirt}</span>` : '<span style="color:var(--muted)">\u2013</span>');

      return `<div style="display:flex;height:${height}px;${borderBottom}box-sizing:border-box;flex-shrink:0;">`
        + helpers.renderHierarchyCell(item, { type, width: `${listWidth}px`, height, hasChildren })
        + `<div class="est-col-effort" style="flex-shrink:0;display:flex;align-items:center;padding:0 10px;border-left:2px solid var(--border);height:100%;box-sizing:border-box;">${effortCell}</div>`
        + `<div class="est-col-tshirt" style="flex-shrink:0;display:flex;align-items:center;padding:0 10px;border-left:1px solid var(--border);height:100%;box-sizing:border-box;">${tShirtCell}</div>`
        + `<div class="est-col-bar" style="flex-shrink:0;display:flex;align-items:center;padding:0 10px;border-left:1px solid var(--border);height:100%;box-sizing:border-box;">${barCell}</div>`
        + '</div>';
    };

    return (rows || []).map(row => {
      if (row.type !== 'group') return renderItemRow(row.item, row.type);
      return `<div style="display:flex;height:${groupHeight}px;background:var(--surface);${groupBorder}box-sizing:border-box;flex-shrink:0;">`
        + helpers.renderGroupLead(row.label, { width: `${listWidth}px`, height: groupHeight, prefix: '\u25b8 ' })
        + '<div class="est-col-effort" style="flex-shrink:0;border-left:2px solid var(--border);"></div>'
        + '<div class="est-col-tshirt" style="flex-shrink:0;border-left:1px solid var(--border);"></div>'
        + '<div class="est-col-bar" style="flex-shrink:0;border-left:1px solid var(--border);"></div>'
        + '</div>';
    }).join('');
  }

  global.DevOpsEstimationView = Object.freeze({ renderTargetAppsFilter, renderShell, renderLegends, renderSizingGuidePanel, renderRows });
})(window);