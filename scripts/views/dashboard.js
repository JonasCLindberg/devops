(function initializeDashboardView(global) {
  const AFFARSOM_OPTIONS = ['Fler än ett','Företagsservice','Företagsservice, Revision','Företagsservice, Revision, Skatt','Företagsservice, Skatt','Gemensam','Revision','Revision, Skatt','Rådgivning','Skatt','Stab'];
  const AFFARSOM_FIELD = 'Custom.bc7657eb-88c5-4322-947f-73e86a65dc14';

  function createState() {
    let effortMode = false;
    let active = false;
    return Object.freeze({
      getEffortMode: () => effortMode,
      setEffortMode: value => { effortMode = !!value; },
      isActive: () => active,
      setActive: value => { active = !!value; },
    });
  }

  function render(options) {
    const {
      allItems = [],
      aoFilter = '',
      effortMode = false,
      priorityField,
      types,
      helpers,
    } = options;
    const {
      isWorkItemType,
      workItemEffort,
      workItemProject,
      workItemStateLower,
      roadmapValue,
      aoClass,
    } = helpers;

    const epics = allItems.filter(item => {
      if (!isWorkItemType(item, types.epic)) return false;
      if (aoFilter === '') return true;
      const ao = (item.fields[AFFARSOM_FIELD] || '').toLowerCase();
      return ao === aoFilter.toLowerCase();
    });
    const epicIds = new Set(epics.map(epic => epic.id));

    const features = allItems.filter(item => {
      if (!isWorkItemType(item, types.feature)) return false;
      if (aoFilter === '') return true;
      return item.fields['System.Parent'] && epicIds.has(item.fields['System.Parent']);
    });
    const featureIds = new Set(features.map(feature => feature.id));

    const stories = allItems.filter(item => {
      if (!isWorkItemType(item, types.story)) return false;
      if (aoFilter === '') return true;
      const parentId = item.fields['System.Parent'];
      return parentId && (featureIds.has(parentId) || epicIds.has(parentId));
    });

    const items = [...epics, ...features, ...stories];
    const sumEffort = selectedItems => selectedItems.reduce((sum, item) => {
      const effort = workItemEffort(item);
      return sum + (effort != null ? Number(effort) : 0);
    }, 0);
    const effortE = sumEffort(epics);
    const effortF = sumEffort(features);
    const effortS = sumEffort(stories);

    const effortByParent = {};
    allItems.forEach(item => {
      const parentId = item.fields['System.Parent'];
      if (!parentId) return;
      const effort = workItemEffort(item);
      if (effort != null) effortByParent[parentId] = (effortByParent[parentId] || 0) + Number(effort);
    });

    const epicBars = epics.map(epic => {
      const ownEffort = workItemEffort(epic);
      const effort = (ownEffort != null && ownEffort !== '') ? Number(ownEffort) : (effortByParent[epic.id] || 0);
      const ao = epic.fields[AFFARSOM_FIELD] || '';
      const app = workItemProject(epic, '');
      return { title: epic.fields['System.Title'] || `#${epic.id}`, effort, ao, app };
    }).filter(epic => epic.effort > 0).sort((a, b) => b.effort - a.effort).slice(0, 20);
    const maxEpicEffort = Math.max(...epicBars.map(epic => epic.effort), 1);

    const epicBarsHtml = epicBars.map(epic => `
      <div class="dash-bar-row">
        <div style="display:flex;align-items:center;gap:5px;min-width:0;width:380px;flex-shrink:0;overflow:hidden;">
          <div style="font-size:0.88rem;color:var(--text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:1;min-width:0;" title="${epic.title}">${epic.title}</div>
          ${epic.app ? `<span style="font-family:'IBM Plex Mono',monospace;font-size:0.6rem;background:var(--surface2);border-radius:3px;padding:1px 4px;color:var(--muted);white-space:nowrap;flex-shrink:0;">${epic.app}</span>` : ''}
          ${epic.ao ? `<span class="ao-badge ${aoClass(epic.ao)}" style="font-size:0.6rem;padding:1px 4px;border-radius:3px;white-space:nowrap;flex-shrink:0;">${epic.ao}</span>` : ''}
        </div>
        <div class="dash-bar-track" style="flex:1;">
          <div class="dash-bar-fill ${epic.ao ? 'ao-badge ' + aoClass(epic.ao) : ''}" style="width:${Math.round(epic.effort/maxEpicEffort*100)}%;background:currentColor;opacity:0.5;"></div>
        </div>
        <div class="dash-bar-num" style="flex-shrink:0;">${epic.effort}</div>
      </div>`).join('');

    const epicItems = items.filter(item => isWorkItemType(item, types.epic));
    const featureItems = items.filter(item => isWorkItemType(item, types.feature));
    const storyItems = items.filter(item => isWorkItemType(item, types.story));

    const makeDistBars = (selectedItems, keyFn, colorFn) => {
      const groups = {};
      selectedItems.forEach(item => {
        const key = keyFn(item);
        if (effortMode) {
          const effort = workItemEffort(item);
          groups[key] = (groups[key] || 0) + (effort != null ? Number(effort) : 0);
        } else {
          groups[key] = (groups[key] || 0) + 1;
        }
      });
      const maxValue = Math.max(...Object.values(groups), 1);
      return Object.entries(groups).sort((a, b) => b[1] - a[1]).map(([label, value]) =>
        `<div class="dash-bar-row">
          <div class="dash-bar-label" style="min-width:120px;max-width:120px">${label}</div>
          <div class="dash-bar-track"><div class="dash-bar-fill" style="width:${Math.round(value/maxValue*100)}%;background:${colorFn(label)};opacity:0.7;"></div></div>
          <div class="dash-bar-num">${value}</div>
        </div>`).join('') || '<span style="color:var(--muted);font-size:0.88rem">–</span>';
    };

    const segmentedEffort = selectedItems => {
      if (!effortMode) return selectedItems.length;
      return sumEffort(selectedItems);
    };
    const statusKey = item => {
      const state = workItemStateLower(item);
      if (['new','to do','proposed'].some(key => state.includes(key))) return 'New';
      if (['active','in progress','in development','in review','committed','open','pending','doing'].some(key => state.includes(key))) return 'In Progress';
      if (['resolved','done','completed','closed','ready for prod','released','deployed','archived'].some(key => state.includes(key))) return 'Done';
      return 'Övrigt';
    };
    const statusColors = { 'New':'#b0bcc8','In Progress':'#79c0ff','Done':'#6bdb78','Övrigt':'#f0c040' };
    const typeKey = item => item.fields['Custom.Typ'] || '–';
    const typeColors = { 'Projekt':'#79c0ff','Underhåll':'#f0c040','Förbättring':'#6bdb78' };
    const aoKey = item => item.fields[AFFARSOM_FIELD] || '–';
    const aoColors = { 'Företagsservice':'#79c0ff','Revision':'#7ee787','Skatt':'#ffc947','Rådgivning':'#d2a8ff','Gemensam':'#76e3f4' };
    const roadmapKey = item => roadmapValue(item, '–');
    const roadmapColors = { 'Now':'#6bdb78','Next':'#79c0ff','Later':'#ff8a80','Finishing':'#f0c040','Continous':'#d2a8ff','Completed':'#b0bcc8' };

    const makeSegmented = (title, keyFn, colorFn) => {
      const segments = [
        { label: 'Epics', items: epicItems },
        { label: 'Features', items: featureItems },
        { label: 'Stories', items: storyItems },
      ];
      const columns = segments.map(segment => {
        const subtitle = effortMode ? `Σ ${segmentedEffort(segment.items)}` : segment.items.length;
        return `<div style="flex:1;min-width:0;">
          <div style="font-size:0.86rem;font-family:'IBM Plex Mono',monospace;text-transform:uppercase;letter-spacing:.06em;color:var(--muted);margin-bottom:8px;">${segment.label} (${subtitle})</div>
          ${makeDistBars(segment.items, keyFn, colorFn)}
        </div>`;
      }).join('');
      return `<div class="dash-section">
        <div class="dash-section-title">${title}</div>
        <div style="display:flex;gap:24px;">${columns}</div>
      </div>`;
    };

    const effortByApp = {};
    const effortByAO = {};
    items.forEach(item => {
      const app = workItemProject(item, '–') || '–';
      const ao = item.fields[AFFARSOM_FIELD] || '–';
      const effort = workItemEffort(item);
      const value = effort != null ? Number(effort) : 0;
      effortByApp[app] = (effortByApp[app] || 0) + value;
      effortByAO[ao] = (effortByAO[ao] || 0) + value;
    });
    const makeEffortList = (map, colorFn) => Object.entries(map)
      .sort((a, b) => b[1] - a[1])
      .map(([label, effort]) => {
        const color = colorFn ? colorFn(label) : 'var(--accent2)';
        return `<div class="dash-bar-row">
          <div class="dash-bar-label" style="min-width:140px;max-width:140px;">${label}</div>
          <div class="dash-bar-track"><div class="dash-bar-fill" style="width:${Math.round(effort/Math.max(...Object.values(map))*100)}%;background:${color};opacity:0.6;"></div></div>
          <div class="dash-bar-num">${effort}</div>
        </div>`;
      }).join('') || '<span style="color:var(--muted);font-size:0.88rem">–</span>';

    const aoOptions = ['', ...AFFARSOM_OPTIONS].map(ao =>
      `<option value="${ao}" ${ao === aoFilter ? 'selected' : ''}>${ao || 'Alla affärsområden'}</option>`
    ).join('');

    return `<div class="dash-wrap">
      <div class="dash-ao-filter">
        <label>Affärsområde</label>
        <select onchange="renderDashboard(this.value)">${aoOptions}</select>
      </div>
      <div class="dash-cards">
        <div class="dash-card"><div class="dash-card-label">Epics</div><div class="dash-card-value">${epics.length}</div><div class="dash-card-sub">Σ Effort ${effortE}</div></div>
        <div class="dash-card"><div class="dash-card-label">Features</div><div class="dash-card-value">${features.length}</div><div class="dash-card-sub">Σ Effort ${effortF}</div></div>
        <div class="dash-card"><div class="dash-card-label">Stories</div><div class="dash-card-value">${stories.length}</div><div class="dash-card-sub">Σ Effort ${effortS}</div></div>
        <div class="dash-card"><div class="dash-card-label">Totalt</div><div class="dash-card-value">${items.length}</div><div class="dash-card-sub">Σ Effort ${effortE + effortF + effortS}</div></div>
      </div>
      <div class="dash-section">
        <div class="dash-section-title">Effort per Epic (top 20)</div>
        ${epicBarsHtml || '<span style="color:var(--muted);font-size:0.8rem">Inga epics med effort</span>'}
      </div>
      <div style="display:flex;align-items:center;gap:10px;padding:4px 0 16px;border-bottom:1px solid var(--border);margin-bottom:4px;">
        <label class="toggle-wrap" style="margin:0;font-size:0.88rem;">
          <input type="checkbox" ${effortMode ? 'checked' : ''} onchange="dashboardViewState.setEffortMode(this.checked);renderDashboard(document.querySelector('.dash-ao-filter select')?.value||'')">
          <span class="toggle-track"></span>
          <span style="color:var(--muted);">Visa Effort istället för antal</span>
        </label>
      </div>
      ${makeSegmented('Fördelning per Priority', item => item.fields[priorityField] || '–', label => ({ 'Must':'#ff8a80', 'Should':'#f0c040', 'Could':'#6bdb78' }[label] || 'var(--muted)'))}
      ${makeSegmented('Status-fördelning', statusKey, label => statusColors[label] || 'var(--muted)')}
      ${makeSegmented('Fördelning per Typ', typeKey, label => typeColors[label] || 'var(--muted)')}
      ${makeSegmented('Fördelning per Affärsområde', aoKey, label => aoColors[label] || 'var(--muted)')}
      ${makeSegmented('Fördelning per App', item => workItemProject(item, '–') || '–', () => 'var(--accent2)')}
      ${makeSegmented('Fördelning per Roadmap', roadmapKey, label => roadmapColors[label] || 'var(--muted)')}
    </div>`;
  }

  global.DevOpsDashboardView = Object.freeze({ createState, render });
})(window);