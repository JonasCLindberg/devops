(function initializeDevOpsWorkItemModal(global) {
  // Edit dialog for a work item: model, HTML and the change set that is saved to DevOps.
  const AO_FIELD = 'Custom.bc7657eb-88c5-4322-947f-73e86a65dc14';
  const EFFORT_FIELD = 'Microsoft.VSTS.Scheduling.Effort';
  const ASSIGNEE_FIELD = 'System.AssignedTo';
  const PARENT_FIELD = 'System.Parent';
  const AFFARSOMRADE_OPTIONS = Object.freeze([
    'Fler än ett',
    'Företagsservice',
    'Företagsservice, Revision',
    'Företagsservice, Revision, Skatt',
    'Företagsservice, Skatt',
    'Gemensam',
    'Revision',
    'Revision, Skatt',
    'Rådgivning',
    'Skatt',
    'Stab',
  ]);
  const TSHIRT_OPTIONS = Object.freeze(['XS', 'S', 'M', 'L', 'XL', 'XXL']);
  const CUSTOM_TYP_OPTIONS = Object.freeze(['Underhåll', 'Projekt', 'Förbättring']);
  const svCompare = (a, b) => a.localeCompare(b, 'sv-SE', { numeric: true, sensitivity: 'base' });

  function assigneeText(value) {
    if (value == null) return '';
    if (typeof value === 'object') return String(value.displayName || value.uniqueName || value.name || '').trim();
    return String(value).trim();
  }

  // Values and option lists for the dialog.
  // helpers: { iterationCatalog, roadmapOptions, normalizeRoadmap(value, fallback), effort(item),
  //            htmlToText(html), workItemUrl(item), isEpic(item) }
  function buildModel(item, items, helpers) {
    const f = item.fields || {};
    const type = f['System.WorkItemType'] || '–';
    const state = String(f['System.State'] || '').trim();
    const stateOptions = [...new Set(items
      .filter(i => String(i.fields?.['System.WorkItemType'] || '').trim() === type)
      .map(i => String(i.fields?.['System.State'] || '').trim())
      .filter(Boolean))].sort((a, b) => a.localeCompare(b, 'sv-SE', { sensitivity: 'base' }));
    if (state && !stateOptions.includes(state)) stateOptions.push(state);
    if (!stateOptions.length) stateOptions.push('New');

    const parent = f['System.Parent'] == null ? '' : String(f['System.Parent']).trim();
    const parentItem = items.find(i => Number(i?.id || 0) === Number(parent || 0));
    const parentTitle = String(parentItem?.fields?.['System.Title'] || '').trim();
    const description = f['System.Description'] || '';

    return {
      item,
      title: f['System.Title'] || `#${item.id}`,
      type,
      isUserStory: String(type || '').trim().toLowerCase() === 'user story',
      isEpic: helpers.isEpic(item),
      assignee: assigneeText(f['System.AssignedTo']),
      customType: f['Custom.Typ'] || '',
      ao: f[AO_FIELD] || '',
      superEpic: f['Custom.SuperEpic'] || '',
      state,
      stateOptions,
      sprintPath: f['System.IterationPath'] || '',
      effort: helpers.effort(item) ?? '',
      roadmap: helpers.normalizeRoadmap(f['Custom.Roadmap'], ''),
      roadmapOptions: helpers.roadmapOptions,
      tshirt: f['Custom.Tshirt'] || '',
      milestone: f['Custom.Milestone'] || '',
      targetApps: f['Custom.Targetapps'] || '',
      maconomy: f['Custom.Maconomy'] || '',
      wikiPage: f['Custom.wikipage'] || '',
      loopPage: f['Custom.Looppage'] || '',
      descriptionText: helpers.htmlToText(description),
      devopsUrl: helpers.workItemUrl(item),
      sprintOptions: [...new Set([
        ...helpers.iterationCatalog.map(s => String(s.path || '').trim()),
        ...items.map(i => String(i.fields?.['System.IterationPath'] || '').trim()),
      ].filter(Boolean))].sort(svCompare),
      parentDisplay: parent && parentTitle ? `${parent} - ${parentTitle}` : parent,
      parentOptions: items
        .filter(i => Number(i?.id || 0) !== Number(item.id))
        .map(i => `${i.id} - ${String(i?.fields?.['System.Title'] || '').trim() || `#${i.id}`}`)
        .sort(svCompare),
    };
  }

  // { titleHtml, bodyHtml } for #wiTitle and #wiBody.
  function render(model, escHtml) {
      const m = model;
      const { item, title, type, isUserStory, assignee, customType, ao, superEpic, state, stateOptions, sprintPath,
        effort, roadmap, tshirt, milestone, targetApps, maconomy, wikiPage, loopPage, descriptionText, devopsUrl,
        sprintOptions, parentDisplay, parentOptions } = m;
      const mergeOptions = (base, current) => {
        const vals = [...base];
        if (current && !vals.includes(current)) vals.push(current);
        return vals;
      };
    const selectRow = (label, id, value, options, allowEmpty = true) =>
      `<div class="wi-modal-row">
        <div class="wi-modal-label">${label}</div>
        <select class="wi-modal-input" id="${id}">
          ${allowEmpty ? `<option value="" ${!value ? 'selected' : ''}>–</option>` : ''}
          ${options.map(v => `<option value="${escHtml(v)}" ${value===v?'selected':''}>${escHtml(v)}</option>`).join('')}
        </select>
      </div>`;
    const inputRow = (label, id, value, placeholder='') =>
      `<div class="wi-modal-row">
        <div class="wi-modal-label">${label}</div>
        <input class="wi-modal-input" id="${id}" value="${escHtml(value || '')}" placeholder="${escHtml(placeholder)}" />
      </div>`;
    const linkInputRow = (label, id, value, placeholder='', buttonId='wiOpenLinkBtn', openFn='openWikiPageFromInput') =>
      `<div class="wi-modal-row">
        <div class="wi-modal-label">${label}</div>
        <div style="display:flex;align-items:center;gap:8px;">
          <input class="wi-modal-input" id="${id}" value="${escHtml(value || '')}" placeholder="${escHtml(placeholder)}" oninput="toggleWikiOpenButton('${id}','${buttonId}')" />
          <button class="wi-modal-save-btn" id="${buttonId}" type="button" onclick="${openFn}('${id}')" title="Öppna ${escHtml(label)} i ny flik" style="padding:5px 8px;${String(value || '').trim() ? '' : 'display:none;'}">↗</button>
        </div>
      </div>`;
    const sprintInputRow = (label, id, value) =>
      `<div class="wi-modal-row">
        <div class="wi-modal-label">${label}</div>
        <input class="wi-modal-input" id="${id}" list="wiSprintOptions" value="${escHtml(value || '')}" placeholder="Projekt\\Sprint X" />
        <datalist id="wiSprintOptions">${sprintOptions.map(v => `<option value="${escHtml(v)}"></option>`).join('')}</datalist>
      </div>`;
    const parentInputRow = (label, id, value, options) =>
      `<div class="wi-modal-row">
        <div class="wi-modal-label">${label}</div>
        <input class="wi-modal-input" id="${id}" list="wiParentOptions" value="${escHtml(value || '')}" placeholder="ID eller namn" />
        <datalist id="wiParentOptions">${(options || []).map(v => `<option value="${escHtml(v)}"></option>`).join('')}</datalist>
      </div>`;
    const classificationStandardHtml =
      selectRow('Typ', 'wiEditCustomTyp', customType, mergeOptions(CUSTOM_TYP_OPTIONS, customType)) +
      selectRow('Affärsområde', 'wiEditAo', ao, mergeOptions(AFFARSOMRADE_OPTIONS, ao)) +
      selectRow('T-shirt', 'wiEditTshirt', tshirt, mergeOptions(TSHIRT_OPTIONS, tshirt));
    const classificationUserStoryHtml =
      inputRow('Assignee', 'wiEditAssignee', assignee, 'Assignee') +
      selectRow('T-shirt', 'wiEditTshirt', tshirt, mergeOptions(TSHIRT_OPTIONS, tshirt));
    const classificationHtml = isUserStory ? classificationUserStoryHtml : classificationStandardHtml;
    const planningStandardHtml =
      sprintInputRow('Sprint', 'wiEditSprintPath', sprintPath) +
      selectRow('Roadmap', 'wiEditRoadmap', roadmap, mergeOptions(m.roadmapOptions, roadmap)) +
      inputRow('Effort', 'wiEditEffort', effort, 'Effort');
    const planningUserStoryHtml =
      sprintInputRow('Sprint', 'wiEditSprintPath', sprintPath) +
      inputRow('Effort', 'wiEditEffort', effort, 'Effort');
    const planningHtml = isUserStory ? planningUserStoryHtml : planningStandardHtml;
    const relationStandardHtml =
      inputRow('Super epic', 'wiEditSuperEpic', superEpic, 'Super epic') +
      inputRow('Milestone', 'wiEditMilestone', milestone, 'Milestone') +
      inputRow('Maconomy', 'wiEditMaconomy', maconomy, 'Maconomy');
    const relationUserStoryHtml =
      parentInputRow('Parent', 'wiEditParent', parentDisplay, parentOptions);
    const relationHtml = isUserStory ? relationUserStoryHtml : relationStandardHtml;

    const titleHtml =
      `<div class="wi-modal-title-block">` +
        `<div class="wi-modal-title-kicker">${escHtml(type)} #${item.id}</div>` +
        `<input class="wi-modal-title-input" id="wiEditTitle" value="${escHtml(title)}" placeholder="Titel" />` +
      `</div>` +
      `<div class="wi-modal-head-controls">` +
        `<select class="wi-modal-header-state" id="wiEditState">${stateOptions.map(v => `<option value="${escHtml(v)}" ${state===v?'selected':''}>${escHtml(v)}</option>`).join('')}</select>` +
        `<button onclick="closeWorkItemModal()" title="Stäng" aria-label="Stäng">✕</button>` +
      `</div>`;
    const bodyHtml =
      `<div class="wi-modal-layout">` +
        `<div class="wi-modal-section">` +
          `<h4 class="wi-modal-section-title">Klassificering</h4>` +
          `<div class="wi-modal-meta">` +
            classificationHtml +
          `</div>` +
        `</div>` +
        `<div class="wi-modal-section">` +
          `<h4 class="wi-modal-section-title">Planering</h4>` +
          `<div class="wi-modal-meta">` +
            planningHtml +
          `</div>` +
        `</div>` +
        `<div class="wi-modal-section">` +
          `<h4 class="wi-modal-section-title">Relationer</h4>` +
          `<div class="wi-modal-meta">` +
            relationHtml +
          `</div>` +
        `</div>` +
        `<div class="wi-modal-section wi-modal-desc">` +
          `<h4 class="wi-modal-section-title">Beskrivning</h4>` +
        `<button class="wi-modal-description-trigger" id="wiDescriptionPreview" type="button" onclick="openWorkItemDescriptionModal(${item.id})" aria-label="Öppna beskrivningen för redigering">${descriptionText ? escHtml(descriptionText) : 'Ingen beskrivning. Klicka för att lägga till.'}</button>` +
        `<textarea id="wiEditDescription" hidden>${escHtml(descriptionText)}</textarea>` +
        `</div>` +
        `<div class="wi-modal-section">` +
          `<h4 class="wi-modal-section-title">Mer info</h4>` +
          `<div class="wi-modal-meta">` +
            linkInputRow('Wikipage', 'wiEditWikiPage', wikiPage, 'Wikipage', 'wiOpenWikiBtn', 'openWikiPageFromInput') +
            linkInputRow('Loop page', 'wiEditLoopPage', loopPage, 'Loop page', 'wiOpenLoopBtn', 'openLoopPageFromInput') +
            inputRow('Target apps', 'wiEditTargetApps', targetApps, 'Target apps') +
          `</div>` +
        `</div>` +
        `<div class="wi-modal-actions">` +
          `<span class="wi-modal-save-status" id="wiSaveStatus"></span>` +
          `<div class="wi-modal-action-buttons">` +
            `<button class="wi-modal-save-btn wi-btn-danger" id="wiDeleteBtn" onclick="deleteWorkItemModal(${item.id})">Ta bort</button>` +
            `<button class="wi-modal-save-btn" onclick="openCreateChildModal(${item.id})">Skapa child</button>` +
            (m.isEpic ? `<button class="wi-modal-save-btn wi-btn-hybrid" onclick="openEpicHybridAnalysis(${item.id})" title="Lokal analys av epicens hierarki">Hybrid analys</button><button class="wi-modal-save-btn" onclick="exportEpicToPDF(${item.id})" title="Exportera Epic med hierarki till PDF">Export PDF</button><button class="wi-modal-save-btn" onclick="exportEpicToExcel(${item.id})" title="Exportera Epic med hierarki till Excel">Export Excel</button>` : '') +
            `<button class="wi-modal-save-btn wi-btn-primary" id="wiSaveBtn" onclick="saveWorkItemModal(${item.id})">Spara ändringar</button>` +
          `</div>` +
        `</div>` +
        `<a class="wi-modal-link" href="${devopsUrl}" target="_blank" rel="noopener noreferrer">Öppna i DevOps ↗</a>` +
      `</div>`;

      return { titleHtml, bodyHtml };
  }

  // ── Saving ──
  // Form editors and the field each one writes. Editors missing from the form are not saved
  // (user stories show a different set than other types).
  const EDITORS = Object.freeze([
    ['wiEditTitle', 'System.Title'],
    ['wiEditState', 'System.State'],
    ['wiEditAssignee', ASSIGNEE_FIELD],
    ['wiEditSprintPath', 'System.IterationPath'],
    ['wiEditEffort', EFFORT_FIELD],
    ['wiEditCustomTyp', 'Custom.Typ'],
    ['wiEditAo', AO_FIELD],
    ['wiEditSuperEpic', 'Custom.SuperEpic'],
    ['wiEditRoadmap', 'Custom.Roadmap'],
    ['wiEditTshirt', 'Custom.Tshirt'],
    ['wiEditMilestone', 'Custom.Milestone'],
    ['wiEditTargetApps', 'Custom.Targetapps'],
    ['wiEditMaconomy', 'Custom.Maconomy'],
    ['wiEditWikiPage', 'Custom.wikipage'],
    ['wiEditLoopPage', 'Custom.Looppage'],
    ['wiEditParent', PARENT_FIELD],
    ['wiEditDescription', 'System.Description'],
  ].map(Object.freeze));

  // Effort as a normalized number string ('' = empty); null when not numeric. Accepts "2,5".
  function parseEffort(raw) {
    const text = String(raw || '').replace(',', '.');
    if (text === '') return '';
    if (isNaN(Number(text))) return null;
    return String(Number(text));
  }

  // Parent as an id string from "123", "#123", "123 - Titel" or an exact title ('' = no parent);
  // null when it cannot be resolved.
  function parseParent(raw, items) {
    const text = String(raw || '').trim();
    if (!text) return '';
    if (/^\d+$/.test(text)) return String(Number(text));
    const idMatch = text.match(/^#?\s*(\d+)\b/);
    if (idMatch) return String(Number(idMatch[1]));
    const byTitle = items.find(i => String(i?.fields?.['System.Title'] || '').trim().toLowerCase() === text.toLowerCase());
    return byTitle ? String(Number(byTitle.id)) : null;
  }

  // Edits from the form. read(editorId) returns the trimmed value, or undefined when the editor is
  // not in the form. Returns { edits } or { error } (status text) when effort/parent are invalid.
  function collectEdits(item, read, helpers) {
    const effort = parseEffort(read('wiEditEffort') ?? '');
    if (effort === null) return { error: 'Effort måste vara ett numeriskt värde' };
    const parent = parseParent(read('wiEditParent') ?? '', helpers.items);
    if (parent === null) return { error: 'Parent måste vara ett giltigt ID eller ett val ur listan' };

    const valueFor = (editorId, raw) => {
      if (editorId === 'wiEditState') return raw || String(item.fields?.['System.State'] || '').trim();
      if (editorId === 'wiEditEffort') return effort;
      if (editorId === 'wiEditParent') return parent;
      if (editorId === 'wiEditDescription') return raw ? helpers.textToHtml(raw) : '';
      return raw;
    };
    const edits = [];
    EDITORS.forEach(([editorId, field]) => {
      const raw = read(editorId);
      if (raw === undefined) return;
      edits.push({ field, value: valueFor(editorId, raw) });
    });
    return { edits };
  }

  function currentValue(item, field) {
    const raw = item.fields[field];
    if (field === EFFORT_FIELD) return raw == null ? '' : String(Number(raw));
    if (field === ASSIGNEE_FIELD) return assigneeText(raw);
    return raw == null ? '' : String(raw);
  }

  // Patch ops for the changed fields: empty values are removed, effort/parent are sent as numbers.
  function patchOps(item, edits) {
    const ops = [];
    edits.forEach(({ field, value }) => {
      if (currentValue(item, field) === value) return;
      if (!value) ops.push({ op: 'remove', path: `/fields/${field}` });
      else ops.push({ op: 'add', path: `/fields/${field}`, value: field === EFFORT_FIELD || field === PARENT_FIELD ? Number(value) : value });
    });
    return ops;
  }

  // Updates the local copy after a successful save (empty values become null).
  function applyEdits(item, edits) {
    edits.forEach(({ field, value }) => {
      if (field === EFFORT_FIELD || field === PARENT_FIELD) item.fields[field] = value ? Number(value) : null;
      else item.fields[field] = value || null;
    });
  }

  // ── Creating work items ──
  // Child type created under a parent: Epic -> Feature, Feature -> User Story, anything else -> Task.
  function childTypeFor(parentType) {
    if (parentType === 'Epic') return 'Feature';
    if (parentType === 'Feature') return 'User Story';
    return 'Task';
  }

  // Projects without the Feature type reject it; an Epic's child is then created as a User Story.
  function shouldRetryChildAsStory(parentType, childType, errorBody) {
    return parentType === 'Epic' && childType === 'Feature' && String(errorBody || '').includes('Feature does not exist');
  }

  function createChildPatch(title, parentUrl) {
    return [
      { op: 'add', path: '/fields/System.Title', value: title },
      { op: 'add', path: '/relations/-', value: { rel: 'System.LinkTypes.Hierarchy-Reverse', url: parentUrl } },
    ];
  }

  function renderCreateChildForm(parentItemId, parentType, escHtml) {
    return `
    <div class="wi-modal-meta" style="margin-bottom:16px;">
      <div class="wi-modal-row" style="display:block;">
        <div class="wi-modal-label" style="margin-bottom:4px;">Namn på child issue</div>
        <input class="wi-modal-input" id="childNameInput" placeholder="Ange titel..." style="width:100%;" />
      </div>
      <div class="wi-modal-row" style="margin-top:12px;display:block;">
        <div style="font-size:0.78rem;color:var(--muted);">Parent: ${escHtml(parentType)} → Child: ${childTypeFor(parentType)}</div>
      </div>
    </div>
    <div class="wi-modal-actions">
      <span class="wi-modal-save-status" id="childSaveStatus"></span>
      <button class="wi-modal-save-btn" onclick="saveCreateChild(${parentItemId})">Skapa</button>
    </div>
  `;
  }

  // Projects offered when creating an epic: the hint, the selected projects ("Project::Team" ->
  // "Project"), then projects of loaded items. The default is the first of those.
  function epicProjectChoices(hint, selectedProjects, items, getProject) {
    const cleanHint = String(hint || '').trim();
    const selected = [...new Set([...(selectedProjects || new Set())]
      .map(entry => String(entry || '').trim())
      .filter(Boolean)
      .map(entry => (entry.includes('::') ? entry.split('::')[0] : entry).trim())
      .filter(Boolean))];
    const fromItems = [...new Set((items || []).map(item => String(getProject(item, '') || '').trim()).filter(Boolean))];
    return {
      candidates: [...new Set([...(cleanHint ? [cleanHint] : []), ...selected, ...fromItems])],
      current: cleanHint || selected[0] || fromItems[0] || '',
    };
  }

  function createEpicPatch(title, project) {
    return [
      { op: 'add', path: '/fields/System.Title', value: title },
      { op: 'add', path: '/fields/System.AreaPath', value: project },
    ];
  }

  global.DevOpsWorkItemModal = Object.freeze({
    childTypeFor,
    shouldRetryChildAsStory,
    createChildPatch,
    renderCreateChildForm,
    epicProjectChoices,
    createEpicPatch,
    AFFARSOMRADE_OPTIONS,
    TSHIRT_OPTIONS,
    CUSTOM_TYP_OPTIONS,
    EDITORS,
    buildModel,
    render,
    parseEffort,
    parseParent,
    collectEdits,
    patchOps,
    applyEdits,
  });
})(window);
