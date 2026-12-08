(function initializeDevOpsRoadmapView(global) {
  function buildEpicMetrics(items, helpers) {
    const featureToEpic = {};
    (items || []).forEach(item => {
      if (!helpers.isFeature(item)) return;
      const parentId = item.fields['System.Parent'];
      if (parentId) featureToEpic[item.id] = parentId;
    });

    const effortByEpic = {};
    const featuresByEpic = {};
    const storiesByEpic = {};
    (items || []).forEach(item => {
      const parentId = item.fields['System.Parent'];
      if (!parentId) return;
      const type = item.fields['System.WorkItemType'];
      const effort = helpers.getEffort(item);
      if (effort != null) effortByEpic[parentId] = (effortByEpic[parentId] || 0) + Number(effort);
      if (type === 'Feature') featuresByEpic[parentId] = (featuresByEpic[parentId] || 0) + 1;
      if (type === 'Feature') {
        const epicId = featureToEpic[parentId] || (items.find(candidate => candidate.id === parentId && helpers.isEpic(candidate)) ? parentId : null);
        if (epicId) storiesByEpic[epicId] = (storiesByEpic[epicId] || 0) + 1;
      }
    });
    return { effortByEpic, featuresByEpic, storiesByEpic };
  }

  function buildCardMetrics(epic, epicMetrics, helpers) {
    const fields = epic.fields;
    const ownEffort = helpers.getEffort(epic);
    const effort = ownEffort != null && ownEffort !== ''
      ? Number(ownEffort)
      : (epicMetrics.effortByEpic[epic.id] || null);
    const riskRaw = fields['Custom.RiskreductionOpportunityEnablement'];
    const risk = riskRaw != null ? Number(riskRaw) || null : null;
    return {
      effort,
      wsjf: helpers.calcWsjf(
        fields['Microsoft.VSTS.Common.BusinessValue'],
        fields['Microsoft.VSTS.Common.TimeCriticality'],
        risk,
        ownEffort,
      ),
      featureCount: epicMetrics.featuresByEpic[epic.id] || 0,
      storyCount: epicMetrics.storiesByEpic[epic.id] || 0,
    };
  }

  function renderToolbar(state) {
    const swimChecked = state.swimBy === 'ao' ? 'checked' : '';
    const allChecked = state.showAll ? 'checked' : '';
    const detailedChecked = state.simpleMode ? '' : 'checked';
    const superEpicChecked = state.swimBySuperEpic ? 'checked' : '';
    return `<div class="rm--toggle" style="border-top:2px solid var(--border);">
      <span>Sortering:</span>
      <span style="${state.swimBy === 'app' ? 'color:var(--accent2);font-weight:600;' : ''}">Projekt</span>
      <label class="toggle-wrap" style="margin:0"><input type="checkbox" ${swimChecked} onchange="roadmapViewState.swimBy=this.checked?'ao':'app';renderRoadmapView()"><span class="toggle-track"></span><span></span></label>
      <span style="${state.swimBy === 'ao' ? 'color:var(--accent2);font-weight:600;' : ''}">Affärsområde</span>
      <span style="width:1px;background:var(--border);height:16px;margin:0 4px;"></span>
      <label class="toggle-wrap" style="margin:0"><input type="checkbox" ${allChecked} onchange="roadmapViewState.showAll=this.checked;renderRoadmapView()"><span class="toggle-track"></span><span>Visa alla states</span></label>
      <span style="width:1px;background:var(--border);height:16px;margin:0 4px;"></span>
      <label class="toggle-wrap" style="margin:0"><input type="checkbox" ${detailedChecked} onchange="roadmapViewState.simpleMode=!this.checked;renderRoadmapView()"><span class="toggle-track"></span><span>Detaljerad</span></label>
      <span style="width:1px;background:var(--border);height:16px;margin:0 4px;"></span>
      <label class="toggle-wrap" style="margin:0"><input type="checkbox" ${superEpicChecked} onchange="roadmapViewState.swimBySuperEpic=this.checked;renderRoadmapView()"><span class="toggle-track"></span><span>Visa bara Super epics</span></label>
      <label class="toggle-wrap" style="margin:0;margin-left:auto;"></label>
    </div>`;
  }
  function buildRoadmapModel(items, state, helpers) {
    const columns = state.showAll ? helpers.columnsAll : helpers.columnsBase;
    const columnKeys = columns.map(column => column.key);
    const epicRoadmapValue = epic => helpers.stateIsCompleted(epic)
      ? 'Completed'
      : helpers.roadmapValue(epic, '');
    const epicColumnValue = epic => {
      const value = epicRoadmapValue(epic);
      return !state.showAll && ['Continous', 'Finishing'].includes(value) ? 'Now' : value;
    };
    const epicTintClass = epic => ({
      Now: 'rm-col-now',
      Next: 'rm-col-next',
      Later: 'rm-col-later',
      Finishing: 'rm-col-finishing',
      Continous: 'rm-col-continous',
      Completed: 'rm-col-completed',
    }[epicRoadmapValue(epic)] || 'rm-col-ejsatt');
    const epics = helpers.getEpicItems(items).filter(epic => {
      if (helpers.isArchived(epic)) return false;
      const roadmap = epicColumnValue(epic);
      if (!(columnKeys.includes(roadmap) || !roadmap)) return false;
      const superEpic = String(epic?.fields?.['Custom.SuperEpic'] || '').trim();
      return !state.swimBySuperEpic || !!superEpic;
    });
    const getSwimKey = epic => {
      if (state.swimBySuperEpic) return String(epic.fields['Custom.SuperEpic'] || '').trim() || '–';
      if (state.swimBy === 'ao') return epic.fields[helpers.affarsomField] || '–';
      return helpers.workItemProject(epic, 'Okänt');
    };
    const swimKeys = [...new Set(epics.map(getSwimKey))].sort((first, second) => first === '–' ? 1 : second === '–' ? -1 : first.localeCompare(second));
    const stateColumns = [
      ...columns.map(column => ({ key: column.key, cls: column.cls, epics: epics.filter(epic => epicColumnValue(epic) === column.key) })),
      { key: 'Ej satt', cls: 'rm-col-ejsatt', epics: epics.filter(epic => !epicColumnValue(epic)) },
    ];
    return { epics, swimKeys, getSwimKey, epicRoadmapValue, epicColumnValue, epicTintClass, stateColumns };
  }

  function renderSuperEpicSummary(epics, options, helpers) {
    const { roadmapValues, lightMode, affarsomField } = options;
    const { getFte, epicRoadmapValue, workItemProject } = helpers;
    const colors = lightMode
      ? { Now: '#1b5e20', Next: '#0d47a1', Later: '#b71c1c', Finishing: '#825500', Continous: '#6a1b9a', Completed: '#4a3f3a' }
      : { Now: '#6bdb78', Next: '#79c0ff', Later: '#ff8a80', Finishing: '#f0c040', Continous: '#d2a8ff', Completed: '#b0bcc8' };
    const bySuperEpic = {};
    (epics || []).forEach(epic => {
      const key = epic.fields['Custom.SuperEpic'] || '(Ingen Super Epic)';
      if (!bySuperEpic[key]) bySuperEpic[key] = [];
      bySuperEpic[key].push(epic);
    });
    const superEpicKeys = Object.keys(bySuperEpic)
      .filter(key => key !== '(Ingen Super Epic)')
      .sort((first, second) => first.localeCompare(second));
    const roadmapColumns = roadmapValues.filter(value => (epics || []).some(epic => epicRoadmapValue(epic) === value));
    const headerColumns = roadmapColumns.map(value =>
      `<th style="text-align:right;white-space:nowrap;font-family:'IBM Plex Mono',monospace;font-size:0.55rem;color:${colors[value]};padding:2px 5px;">${value}</th>`
    ).join('');
    const rows = superEpicKeys.map(key => {
      const group = bySuperEpic[key];
      const fteByRoadmap = {};
      roadmapValues.forEach(value => {
        const sum = group.filter(epic => epicRoadmapValue(epic) === value)
          .reduce((total, epic) => total + (getFte(epic) || 0), 0);
        if (sum > 0) fteByRoadmap[value] = sum;
      });
      const apps = [...new Set(group.map(epic => workItemProject(epic, '')).filter(Boolean))].sort().join(', ');
      const areas = [...new Set(group.map(epic => epic.fields[affarsomField]).filter(Boolean))].sort().join(', ');
      const cells = roadmapColumns.map(value => fteByRoadmap[value]
        ? `<td style="text-align:right;font-family:'IBM Plex Mono',monospace;color:${colors[value]};font-weight:600;padding:2px 5px;">${fteByRoadmap[value].toFixed(1)}</td>`
        : '<td style="text-align:right;color:var(--muted);opacity:0.2;padding:2px 5px;">–</td>'
      ).join('');
      return `<tr style="border-bottom:1px solid rgba(125,133,144,.07);">
        <td style="font-size:0.84rem;font-weight:600;color:var(--text);padding:2px 16px 2px 0;white-space:nowrap;">${key}</td>
        ${cells}
        <td style="font-size:0.86rem;color:var(--muted);font-family:'IBM Plex Mono',monospace;padding:2px 6px;">${apps || '–'}</td>
        <td style="font-size:0.86rem;padding:2px 6px;color:var(--muted);">${areas || '–'}</td>
      </tr>`;
    }).join('');
    return `<div style="padding:8px 12px 0;flex-shrink:0;overflow-x:auto;">
      <div style="font-size:0.64rem;font-family:'IBM Plex Mono',monospace;text-transform:uppercase;letter-spacing:.07em;color:var(--muted);margin-bottom:5px;">Teman &amp; Projekt</div>
      <table style="border-collapse:collapse;font-size:0.7rem;white-space:nowrap;">
        <thead><tr style="border-bottom:1px solid var(--border);">
          <th style="text-align:left;font-family:'IBM Plex Mono',monospace;font-size:0.55rem;color:var(--muted);padding:2px 16px 2px 0;text-transform:uppercase;min-width:120px;">Tema / Projekt</th>
          ${headerColumns}
          <th style="text-align:left;font-family:'IBM Plex Mono',monospace;font-size:0.55rem;color:var(--muted);padding:2px 6px;text-transform:uppercase;">Apps</th>
          <th style="text-align:left;font-family:'IBM Plex Mono',monospace;font-size:0.55rem;color:var(--muted);padding:2px 6px;text-transform:uppercase;">Affärsområden</th>
        </tr></thead>
        <tbody>${rows}</tbody>
      </table>
      <div style="height:20px;"></div>
    </div>`;
  }

  function renderGrid(stateColumns, swimKeys, options, helpers) {
    const { globalEditMode, simpleMode } = options;
    const { getSwimKey, renderSimpleCard, renderDetailedCard } = helpers;
    const gridTemplate = `repeat(${Math.max(1, stateColumns.length)}, minmax(0, 1fr))`;
    const headHtml = stateColumns.map(column =>
      `<div class="rm-grid-head-cell ${column.cls}"><div class="rm-col-header ${column.cls}">${column.key} <span style="opacity:.5;font-weight:400">(${column.epics.length})</span></div></div>`
    ).join('');

    const lanesHtml = swimKeys.map(swimKey => {
      const cellsHtml = stateColumns.map(column => {
        const cards = column.epics.filter(epic => getSwimKey(epic) === swimKey);
        const renderCard = simpleMode ? renderSimpleCard : renderDetailedCard;
        const content = cards.length
          ? cards.map(renderCard).join('')
          : '<div class="rm-lane-empty">-</div>';
        const dropHandlers = globalEditMode
          ? `ondragover="event.preventDefault();this.classList.add('rm-col-drag-over')" ondragleave="this.classList.remove('rm-col-drag-over')" ondrop="this.classList.remove('rm-col-drag-over');rmDropEpic(event,'${column.key}')"`
          : '';
        return `<div class="rm-grid-cell ${column.cls}" ${dropHandlers}>${content}</div>`;
      }).join('');

      return `<div class="rm-grid-lane">
        <div class="rm-grid-lane-title">${swimKey}</div>
        <div class="rm-grid-lane-cells" style="grid-template-columns:${gridTemplate};">${cellsHtml}</div>
      </div>`;
    }).join('');

    return {
      gridTemplate,
      headHtml,
      lanesHtml: lanesHtml || '<div style="padding:14px;color:var(--muted);font-size:0.88rem;">Inga swimlanes</div>',
    };
  }

  global.DevOpsRoadmapView = Object.freeze({ buildEpicMetrics, renderToolbar, renderSuperEpicSummary, renderGrid });
  global.DevOpsRoadmapView = Object.freeze({ buildEpicMetrics, buildCardMetrics, renderToolbar, buildRoadmapModel, renderSuperEpicSummary, renderGrid });
})(window);
