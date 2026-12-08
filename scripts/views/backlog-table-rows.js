(function initializeDevOpsBacklogTableRows(global) {
  function renderRows(sortedRows, options, helpers) {
    const {
      effortByProject,
      remainingByProject,
      effortSumByParent,
      remainingSumByParent,
      globalEditMode,
      selectedEpicIds,
      bulkSaving,
      isAoMode,
      roadmapMode,
      affarsomOptions,
      roadmapValues,
      featureType,
      storyType,
    } = options;
    const {
      aoClass,
      workItemProject,
      workItemEffort,
      hierarchyRowMeta,
      getChildFeaturesForEpic,
      getChildStoriesForFeature,
      epicExpandBtnHtml,
      featureExpandBtnHtml,
      calcWsjf,
      wsjfBvTcInput,
      wsjfRiskSelect,
      htmlToPlainText,
      typeBadgeClass,
      stateBadgeClass,
      tshirtClass,
      customTypClass,
      roadmapValue,
      roadmapClass,
      normalizeRoadmapValue,
    } = helpers;

    return (sortedRows || []).map(({ item, rowClass, projectName, groupKey, roadmapKey }) => {
      if (rowClass === 'project-row') {
        const lookupKey = groupKey || projectName;
        const projectEffort = effortByProject[lookupKey];
        const projectRemaining = remainingByProject[lookupKey];
        const effortCell = projectEffort != null
          ? `<span style="font-family:'IBM Plex Mono',monospace;font-size:0.8rem;color:var(--accent2);font-weight:700;">${projectEffort} <span style="color:var(--muted);font-size:0.71rem">Σ</span></span>`
          : '';
        const remainingCell = projectRemaining != null
          ? `<span style="font-family:'IBM Plex Mono',monospace;font-size:0.8rem;color:var(--muted);font-weight:700;">${projectRemaining} <span style="color:var(--muted);font-size:0.71rem">Σ</span></span>`
          : '';
        const roadmapColors = { Now: '#6bdb78', Next: '#79c0ff', Later: '#ff8a80', Finishing: '#f0c040', Continous: '#d2a8ff' };
        const color = roadmapMode && roadmapKey && roadmapKey !== '–' ? (roadmapColors[roadmapKey] || 'var(--accent2)') : 'var(--accent2)';
        return `<tr class="project-row">
          <td class="title-cell"><a style="color:${color};text-decoration:none;font-weight:700;" class="ao-badge ${isAoMode ? aoClass(projectName) : ''}">${projectName}</a></td>
          <td data-col="id" class="id-cell">–</td>
          <td data-col="typ"></td>
          <td class="backlog-description-cell"></td>
          <td data-col="effort">${effortCell}</td>
          <td data-col="tshirt"></td>
          <td data-col="remaining">${remainingCell}</td>
          <td data-col="roadmap"></td>
          <td data-col="milestone"></td>
          <td data-col="superepic"></td>
          <td data-col="maconomy"></td>
          <td data-col="targetapps"></td>
          <td data-col="status"></td>
          <td data-col="tags"></td>
          <td data-col="sprint"></td>
          <td data-col="customtyp"></td>
          <td data-col="tshirt"></td>
          <td data-col="valuearea"></td>
          <td data-col="app"></td>
          <td data-col="targetapps"></td>
          <td data-col="andrad"></td>
        </tr>`;
      }

      if (rowClass === 'separator-row') return '<tr class="separator-row"><td colspan="19"></td></tr>';

      const fields = item.fields;
      const type = fields['System.WorkItemType'] || '';
      const state = fields['System.State'] || '';
      const title = fields['System.Title'] || '';
      const tags = (fields['System.Tags'] || '').split(';').map(tag => tag.trim()).filter(Boolean);
      const tagsHtml = tags.map(tag => `<span class="tag-chip">${tag}</span>`).join('');
      const changed = fields['System.ChangedDate'] ? new Date(fields['System.ChangedDate']).toLocaleDateString('sv-SE') : '';
      const iterationPath = fields['System.IterationPath'] || '';
      const sprint = iterationPath.split('\\').filter(Boolean).pop() || iterationPath;
      const affarsomField = 'Custom.bc7657eb-88c5-4322-947f-73e86a65dc14';
      const affarsomValue = fields[affarsomField] || '';
      const valueAreaCell = globalEditMode
        ? `<div style="display:flex;align-items:center;gap:3px;"><select class="prio-select" onchange="saveField(${item.id},'${affarsomField}',this.value)"><option value="" ${!affarsomValue ? 'selected' : ''}>–</option>${affarsomOptions.map(option => `<option value="${option}" ${affarsomValue === option ? 'selected' : ''}>${option}</option>`).join('')}</select>${affarsomValue ? `<button class="prio-trash" onclick="saveField(${item.id},'${affarsomField}','')" title="Rensa">🗑</button>` : ''}</div>`
        : affarsomValue ? `<span class="ao-badge ${aoClass(affarsomValue)}">${affarsomValue}</span>` : '<span style="color:var(--muted)">–</span>';
      const project = workItemProject(item, '');
      const ownEffort = workItemEffort(item);
      let effortDisplay;
      if (globalEditMode) {
        const value = ownEffort != null && ownEffort !== '' ? ownEffort : '';
        effortDisplay = `<div style="display:flex;align-items:center;gap:2px;flex-wrap:nowrap;"><input class="effort-input" type="text" inputmode="numeric" value="${value}" placeholder="–" onblur="saveEffort(${item.id}, this)" onkeydown="effortKeydown(event, ${item.id}, this, '${value}')" style="width:54px;" />${[['XS', 5], ['S', 8], ['M', 13], ['L', 21], ['XL', 34]].map(([label, amount]) => `<button onclick="setEffort(${item.id}, ${amount}, this.closest('td').querySelector('.effort-input'))" style="padding:1px 4px;font-size:0.64rem;font-family:'IBM Plex Mono',monospace;border-radius:3px;cursor:pointer;border:1px solid var(--border);background:${Number(value) === amount ? 'rgba(88,166,255,.2)' : 'var(--surface2)'};color:${Number(value) === amount ? 'var(--accent)' : 'var(--muted)'};transition:all .1s;" onmouseover="this.style.borderColor='var(--accent)';this.style.color='var(--accent)'" onmouseout="this.style.borderColor='var(--border)';this.style.color='${Number(value) === amount ? 'var(--accent)' : 'var(--muted)'}'">${label}</button>`).join('')}</div>`;
      } else if (ownEffort != null && ownEffort !== '') {
        effortDisplay = ownEffort;
      } else if ((type === 'Epic' || type === 'Feature') && effortSumByParent[item.id] != null) {
        effortDisplay = `<span title="Summerat från barn">${effortSumByParent[item.id]} <span style="color:var(--muted);font-size:0.71rem">Σ</span></span>`;
      } else {
        effortDisplay = '–';
      }

      const ownRemaining = fields['Microsoft.VSTS.Scheduling.RemainingWork'];
      const remainingDisplay = ownRemaining != null && ownRemaining !== ''
        ? ownRemaining
        : (type === 'Epic' || type === 'Feature') && remainingSumByParent[item.id] != null
        ? `<span title="Summerat från barn">${remainingSumByParent[item.id]} <span style="color:var(--muted);font-size:0.71rem">Σ</span></span>`
        : '–';
      const hierarchyType = type === featureType ? 'feature' : type === storyType ? 'story' : 'epic';
      const titleMeta = hierarchyRowMeta(hierarchyType);
      const hasFeatureChildren = type === 'Epic' && getChildFeaturesForEpic(item.id).length > 0;
      const hasStoryChildren = type === 'Feature' && getChildStoriesForFeature(item.id).length > 0;
      const expandButton = hasFeatureChildren ? epicExpandBtnHtml(item.id)
        : hasStoryChildren ? featureExpandBtnHtml(item.id)
        : '<span style="width:16px;flex-shrink:0;"></span>';

      const businessValue = fields['Microsoft.VSTS.Common.BusinessValue'] ?? null;
      const timeCriticality = fields['Microsoft.VSTS.Common.TimeCriticality'] ?? null;
      const riskRaw = fields['Custom.RiskreductionOpportunityEnablement'] ?? null;
      const riskText = riskRaw != null ? String(riskRaw) : null;
      const risk = riskRaw != null ? Number(riskRaw) || null : null;
      const wsjfValue = calcWsjf(businessValue, timeCriticality, risk, workItemEffort(item));
      const wsjfClass = wsjfValue == null ? '' : Number(wsjfValue) >= 5 ? 'high' : Number(wsjfValue) >= 2 ? 'med' : 'low';
      let wsjfCell;
      if (globalEditMode) {
        wsjfCell = `<div class="wsjf-cell" style="flex-direction:row;gap:6px;justify-content:center;"><span class="wsjf-score ${wsjfClass}" title="WSJF = (BV+TC+(10-RR×3))/Effort">${wsjfValue != null ? wsjfValue : '–'}</span><div class="wsjf-row"><span class="wsjf-label">BV</span>${wsjfBvTcInput(item.id, 'Microsoft.VSTS.Common.BusinessValue', 10, businessValue)}<span class="wsjf-label">TC</span>${wsjfBvTcInput(item.id, 'Microsoft.VSTS.Common.TimeCriticality', 10, timeCriticality)}<span class="wsjf-label">RR</span>${wsjfRiskSelect(item.id, riskText)}</div></div>`;
      } else {
        const parts = [];
        if (businessValue != null) parts.push(`<span title="Business Value"><span style="color:var(--muted);font-size:0.6rem">BV</span>${businessValue}</span>`);
        if (timeCriticality != null) parts.push(`<span title="Time Criticality"><span style="color:var(--muted);font-size:0.6rem">TC</span>${timeCriticality}</span>`);
        if (risk != null) parts.push(`<span title="Risk: ${riskText}"><span style="color:var(--muted);font-size:0.6rem">RR</span>${risk}</span>`);
        wsjfCell = `<div class="wsjf-display" style="flex-direction:row;gap:5px;align-items:center;justify-content:center;">${wsjfValue != null ? `<span class="wsjf-score ${wsjfClass}" title="WSJF = (BV+TC+(10-RR×3))/Effort">${wsjfValue}</span>` : '<span style="color:var(--muted);font-size:0.7rem">–</span>'}${parts.length ? `<span data-col="wsjf-details" style="display:flex;gap:4px;font-family:'IBM Plex Mono',monospace;font-size:0.86rem;color:var(--text);">${parts.join('')}</span>` : ''}</div>`;
      }

      return `<tr class="${rowClass}">
        <td class="title-cell">${globalEditMode && type === 'Epic' ? `<input type="checkbox" aria-label="Välj epic ${item.id}" ${selectedEpicIds.has(item.id) ? 'checked' : ''} ${bulkSaving ? 'disabled' : ''} onchange="backlogSelectEpic(${item.id},this.checked)">` : ''}${expandButton}<a href="#" onclick="openWorkItemModal(${item.id});return false;" title="${title}" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;min-width:0;color:${titleMeta.titleColor};font-weight:${titleMeta.titleWeight};font-size:${titleMeta.titleSize};">${title}</a></td>
        <td data-col="id" class="id-cell">#${item.id}</td>
        <td data-col="typ"><span class="badge ${typeBadgeClass(type)}">${type}</span></td>
        <td class="backlog-description-cell">${htmlToPlainText(fields['System.Description'] || '') ? '<span title="Description innehåller text" aria-label="Description innehåller text">✓</span>' : ''}</td>
        <td data-col="effort" style="text-align:center; font-family:'IBM Plex Mono',monospace; font-size:0.88rem; color:var(--muted); vertical-align:middle; white-space:nowrap;">${effortDisplay}</td>
        <td data-col="tshirt" style="text-align:center;">${globalEditMode ? `<div style="display:flex;align-items:center;gap:2px;flex-wrap:nowrap;">${['XS', 'S', 'M', 'L', 'XL', 'XXL'].map(size => { const active = fields['Custom.Tshirt'] === size; return `<button onclick="saveField(${item.id},'Custom.Tshirt','${active ? '' : size}')" style="padding:1px 4px;font-size:0.64rem;font-family:'IBM Plex Mono',monospace;border-radius:3px;cursor:pointer;border:1px solid ${active ? 'transparent' : 'var(--border)'};background:${active ? 'rgba(88,166,255,.2)' : 'var(--surface2)'};color:${active ? 'var(--accent)' : 'var(--muted)'};transition:all .1s;flex-shrink:0;" title="${active ? 'Klicka för att rensa' : size}">${size}</button>`; }).join('')}</div>` : fields['Custom.Tshirt'] ? `<span class="tshirt-badge ${tshirtClass(fields['Custom.Tshirt'])}">${fields['Custom.Tshirt']}</span>` : '<span style="color:var(--muted)">–</span>'}</td>
        <td data-col="remaining" style="text-align:center; font-family:'IBM Plex Mono',monospace; font-size:0.88rem; color:var(--muted)">${remainingDisplay}</td>
        <td data-col="roadmap" style="text-align:center;">${globalEditMode ? `<select class="prio-select" onchange="saveField(${item.id},'Custom.Roadmap',this.value)"><option value="" ${!fields['Custom.Roadmap'] ? 'selected' : ''}>–</option>${roadmapValues.map(value => `<option value="${value}" ${normalizeRoadmapValue(fields['Custom.Roadmap'], '') === value ? 'selected' : ''}>${value}</option>`).join('')}</select>` : roadmapValue(item, '') ? `<span class="roadmap-badge ${roadmapClass(roadmapValue(item, ''))}">${roadmapValue(item, '')}</span>` : '<span style="color:var(--muted)">–</span>'}</td>
        <td data-col="milestone" style="font-family:'IBM Plex Mono',monospace;font-size:0.84rem;color:var(--accent2)">${fields['Custom.Milestone'] || '<span style="color:var(--muted)">–</span>'}</td>
        <td data-col="superepic" style="font-family:'IBM Plex Mono',monospace;font-size:0.84rem;color:var(--muted)">${globalEditMode ? `<input type="text" class="prio-select" value="${fields['Custom.SuperEpic'] || ''}" placeholder="–" onchange="saveField(${item.id},'Custom.SuperEpic',this.value)" style="width:110px;font-family:'IBM Plex Mono',monospace;font-size:0.84rem;" />` : fields['Custom.SuperEpic'] || '<span style="color:var(--muted)">–</span>'}</td>
        <td data-col="maconomy" style="font-family:'IBM Plex Mono',monospace;font-size:0.84rem;color:var(--muted)">${globalEditMode ? `<input type="text" class="prio-select" value="${fields['Custom.Maconomy'] || ''}" placeholder="–" onchange="saveField(${item.id},'Custom.Maconomy',this.value)" style="width:90px;font-family:'IBM Plex Mono',monospace;font-size:0.84rem;" />` : fields['Custom.Maconomy'] || '<span style="color:var(--muted)">–</span>'}</td>
        <td data-col="targetapps" style="font-size:0.86rem;color:var(--text)">${globalEditMode ? `<input type="text" class="prio-select" value="${fields['Custom.Targetapps'] || ''}" placeholder="–" onchange="saveField(${item.id},'Custom.Targetapps',this.value)" style="width:110px;font-family:'IBM Plex Mono',monospace;font-size:0.84rem;" />` : fields['Custom.Targetapps'] || '<span style="color:var(--muted)">–</span>'}</td>
        <td data-col="status"><span class="badge ${stateBadgeClass(state)}">${state}</span></td>
        <td data-col="tags" style="max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${tagsHtml}</td>
        <td data-col="sprint"><span class="sprint-label" title="${iterationPath}">${sprint}</span></td>
        <td data-col="customtyp" style="text-align:center;">${globalEditMode ? `<select class="prio-select" onchange="saveField(${item.id},'Custom.Typ',this.value)"><option value="" ${!fields['Custom.Typ'] ? 'selected' : ''}>–</option>${['Underhåll', 'Projekt', 'Förbättring'].map(value => `<option value="${value}" ${fields['Custom.Typ'] === value ? 'selected' : ''}>${value}</option>`).join('')}</select>` : fields['Custom.Typ'] ? `<span class="customtyp-badge ${customTypClass(fields['Custom.Typ'])}">${fields['Custom.Typ']}</span>` : '<span style="color:var(--muted)">–</span>'}</td>
        <td data-col="valuearea" style="text-align:center;">${valueAreaCell}</td>
        <td data-col="app" style="font-family:'IBM Plex Mono',monospace;font-size:0.7rem;color:var(--muted);white-space:nowrap;">${isAoMode ? project : ''}</td>
        <td data-col="andrad" style="font-family:'IBM Plex Mono',monospace; font-size:0.84rem; color:var(--muted)">${changed}</td>
      </tr>`;
    }).join('');
  }

  global.DevOpsBacklogTableRows = Object.freeze({ renderRows });
})(window);
