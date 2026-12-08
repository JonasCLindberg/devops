(function initializeDevOpsAnalysisView(global) {
  function createState() {
    return { missingFieldKey: '' };
  }

  function toggleMissingField(state, fieldKey) {
    state.missingFieldKey = state.missingFieldKey === fieldKey ? '' : fieldKey;
    return state.missingFieldKey;
  }

  function renderCompleteness(epics, fields, selectedMissingFieldKey, helpers) {
    const isMissing = value => !value || String(value).trim() === '' || String(value).trim() === '<div></div>';
    const scores = (epics || []).map(epic => {
      const hits = fields.filter(field => !isMissing(epic.fields[field.key])).length;
      return { epic, score: Math.round(hits / fields.length * 100) };
    });
    const averageScore = scores.length ? Math.round(scores.reduce((sum, row) => sum + row.score, 0) / scores.length) : 0;
    const scoreColor = score => score >= 80 ? '#6bdb78' : score >= 50 ? '#f0c040' : '#ff8a80';
    const missingCounts = new Map(fields.map(field => [field.key, 0]));
    (epics || []).forEach(epic => fields.forEach(field => {
      if (isMissing(epic.fields[field.key])) missingCounts.set(field.key, missingCounts.get(field.key) + 1);
    }));

    const topRows = [...scores].sort((first, second) => first.score - second.score).slice(0, 10).map(({ epic, score }) =>
      `<tr><td style="padding:3px 10px 3px 0;vertical-align:middle;"><a href="#" onclick="openWorkItemModal(${Number(epic.id)});return false;">${helpers.escHtml(epic.fields['System.Title'] || '#' + epic.id)}</a></td>
      <td style="padding:3px 10px 3px 0;text-align:right;vertical-align:middle;color:${scoreColor(score)};font-weight:700;">${score}%</td>
      <td style="min-width:120px;padding:3px 10px 3px 0;vertical-align:middle;"><div class="analys-score-bar"><div class="analys-score-fill" style="width:${score}%;background:${scoreColor(score)};"></div></div></td></tr>`
    ).join('');
    const missingRows = [...fields].sort((first, second) => missingCounts.get(second.key) - missingCounts.get(first.key)).map(field => {
      const count = missingCounts.get(field.key);
      const selected = selectedMissingFieldKey === field.key;
      const percent = epics.length ? Math.round(count / epics.length * 100) : 0;
      return `<button type="button" aria-expanded="${selected}" onclick="analysShowMissingField('${helpers.escHtml(field.key)}')" style="width:100%;display:flex;align-items:center;gap:8px;margin:0 0 5px;padding:2px 4px;border:0;border-radius:4px;background:${selected ? 'var(--surface2)' : 'transparent'};text-align:left;cursor:pointer;color:var(--text);">
        <span style="font-size:0.84rem;min-width:100px;">${helpers.escHtml(field.label)}</span>
        <span class="analys-score-bar" style="width:100px;"><span class="analys-score-fill" style="display:block;width:${percent}%;background:#ff8a80;"></span></span>
        <span style="font-size:0.7rem;font-family:'IBM Plex Mono',monospace;color:var(--muted);">${count} saknas</span>
      </button>`;
    }).join('');
    const selectedField = fields.find(field => field.key === selectedMissingFieldKey);
    const missingEpicTable = selectedField ? `<div class="analys-missing-epics" style="flex-basis:100%;margin-top:16px;">
      <div style="font-size:.76rem;color:var(--muted);margin-bottom:6px;">${helpers.escHtml(selectedField.label)} saknas · ${missingCounts.get(selectedField.key)} epics</div>
      <table class="analys-table analys-quality-table"><thead><tr><th>ID</th><th>Epic</th><th>Projekt</th></tr></thead><tbody>${epics.filter(epic => isMissing(epic.fields?.[selectedField.key])).map(epic => `<tr data-missing-field-epic-id="${Number(epic.id)}"><td>#${Number(epic.id)}</td><td><a href="#" onclick="openWorkItemModal(${Number(epic.id)});return false;">${helpers.escHtml(epic.fields?.['System.Title'] || `#${epic.id}`)}</a></td><td>${helpers.escHtml(helpers.workItemProject(epic, ''))}</td></tr>`).join('') || '<tr><td colspan="3">Inga epics saknar fältet.</td></tr>'}</tbody></table>
    </div>` : '';

    return `<div class="analys-section">
      <div class="analys-section-title">Backlog Completeness</div>
      <div class="analys-grid" style="margin-bottom:16px;">
        <div class="analys-card"><div class="analys-card-label">Genomsnittlig completeness</div><div class="analys-card-val" style="color:${scoreColor(averageScore)};">${averageScore}%</div></div>
        <div class="analys-card"><div class="analys-card-label">Epics ≥ 80%</div><div class="analys-card-val" style="color:#6bdb78;">${scores.filter(row => row.score >= 80).length}</div></div>
        <div class="analys-card"><div class="analys-card-label">Epics &lt; 50%</div><div class="analys-card-val" style="color:#ff8a80;">${scores.filter(row => row.score < 50).length}</div></div>
      </div>
      <div style="display:flex;gap:32px;flex-wrap:wrap;">
        <div><div style="font-size:0.6rem;color:var(--muted);font-family:'IBM Plex Mono',monospace;text-transform:uppercase;margin-bottom:8px;">Saknade fält (av ${epics.length} epics)</div>${missingRows}</div>
        <div><div style="font-size:0.6rem;color:var(--muted);font-family:'IBM Plex Mono',monospace;text-transform:uppercase;margin-bottom:8px;">Lägst score (top 10)</div><table class="analys-table analys-quality-table"><tbody>${topRows}</tbody></table></div>
        ${missingEpicTable}
      </div>
    </div>`;
  }

  function renderConcentrationRows(items, getKey, getFte) {
    const valuesByKey = {};
    (items || []).forEach(item => {
      const key = getKey(item) || '–';
      const effort = getFte(item) || 0;
      valuesByKey[key] = (valuesByKey[key] || 0) + effort;
    });
    const total = Object.values(valuesByKey).reduce((sum, value) => sum + value, 0) || 1;
    return Object.entries(valuesByKey).sort((first, second) => second[1] - first[1]).map(([key, effort]) => {
      const percent = Math.round(effort / total * 100);
      const risky = percent >= 40;
      return `<tr>
        <td style="padding-right:12px;">${key}</td>
        <td style="text-align:right;font-family:'IBM Plex Mono',monospace;color:var(--accent2);padding-right:12px;">${effort.toFixed(1)}</td>
        <td style="text-align:right;font-family:'IBM Plex Mono',monospace;color:${risky ? '#ff8a80' : 'var(--muted)'};font-weight:${risky ? 700 : 400};padding-right:12px;">${percent}%${risky ? ' ⚠' : ''}</td>
        <td style="min-width:100px;"><div class="analys-score-bar" style="width:100px;"><div class="analys-score-fill" style="width:${percent}%;background:${risky ? '#ff8a80' : '#79c0ff'};opacity:0.7;"></div></div></td>
      </tr>`;
    }).join('');
  }

  function renderCapacitySection(nowNextEffort, capacityTarget) {
    const percent = Math.round(nowNextEffort / capacityTarget * 100);
    const color = percent > 110 ? '#ff8a80' : percent > 90 ? '#f0c040' : '#6bdb78';
    const status = percent > 100
      ? `⚠ Övertecknat med ${percent - 100}%`
      : percent > 90 ? '⚡ Nära full kapacitet' : '✓ Kapacitet finns';
    return `<div class="analys-section">
      <div class="analys-section-title">Kapacitetsbehov — Now + Next</div>
      <div class="analys-grid" style="margin-bottom:12px;">
        <div class="analys-card">
          <div class="analys-card-label">Behov (Now+Next)</div>
          <div class="analys-card-val" style="color:var(--accent2);">${nowNextEffort.toFixed(1)}</div>
          <div style="font-size:0.86rem;color:var(--muted);">Manmånader</div>
        </div>
        <div class="analys-card">
          <div class="analys-card-label">Tillgänglig kapacitet</div>
          <div class="analys-card-val" style="color:var(--muted);">${capacityTarget}</div>
          <div style="font-size:0.86rem;color:var(--muted);">
            <input type="number" min="1" step="1" value="${capacityTarget}"
              style="width:55px;background:var(--surface2);border:1px solid var(--border);border-radius:3px;color:var(--accent2);font-family:'IBM Plex Mono',monospace;font-size:0.88rem;padding:2px 5px;outline:none;text-align:right;"
              onchange="localStorage.setItem('devops_analys_capacity',this.value);renderAnalys()"> Manmån
          </div>
        </div>
        <div class="analys-card">
          <div class="analys-card-label">Beläggning</div>
          <div class="analys-card-val" style="color:${color};">${percent}%</div>
        </div>
      </div>
      <div style="max-width:400px;">
        <div class="analys-score-bar" style="height:14px;"><div class="analys-score-fill" style="width:${Math.min(percent, 100)}%;background:${color};"></div></div>
        <div style="font-size:0.86rem;color:var(--muted);margin-top:4px;font-family:'IBM Plex Mono',monospace;">${status}</div>
      </div>
    </div>`;
  }

  function renderRgtSection(actual, target) {
    const categories = ['run', 'grow', 'transform'];
    const labels = ['Run (Underhåll)', 'Grow (Förbättring)', 'Transform (Projekt)'];
    const shortLabels = ['Run', 'Grow', 'Transform'];
    const colors = ['#b0bcc8', '#79c0ff', '#6bdb78'];
    const renderBar = (values, label) => `<div style="margin-bottom:8px;">
      <div style="font-size:0.6rem;color:var(--muted);font-family:'IBM Plex Mono',monospace;margin-bottom:4px;">${label}</div>
      <div class="analys-rgt-bar">
        <div class="analys-rgt-seg" style="width:${values.run}%;background:#b0bcc8;">${values.run > 8 ? values.run + '%' : ''}</div>
        <div class="analys-rgt-seg" style="width:${values.grow}%;background:#79c0ff;">${values.grow > 8 ? values.grow + '%' : ''}</div>
        <div class="analys-rgt-seg" style="width:${values.transform}%;background:#6bdb78;">${values.transform > 8 ? values.transform + '%' : ''}</div>
      </div>
    </div>`;
    const cards = categories.map((key, index) => {
      const difference = actual[key] - target[key];
      const differenceColor = difference > 5 ? '#ff8a80' : difference < -5 ? '#f0c040' : '#6bdb78';
      return `<div class="analys-card">
        <div class="analys-card-label" style="color:${colors[index]};">${labels[index]}</div>
        <div class="analys-card-val" style="color:${colors[index]};">${actual[key]}%</div>
        <div style="font-size:0.71rem;font-family:'IBM Plex Mono',monospace;color:${differenceColor};">mål ${target[key]}% (${difference > 0 ? '+' : ''}${difference}pp)</div>
      </div>`;
    }).join('');
    const targetInputs = categories.map((key, index) => `<label style="display:flex;align-items:center;gap:4px;">${shortLabels[index]}<input type="number" min="0" max="100" step="5" value="${target[key]}"
      style="width:48px;background:var(--surface2);border:1px solid var(--border);border-radius:3px;color:var(--accent2);font-family:'IBM Plex Mono',monospace;font-size:0.88rem;padding:2px 5px;outline:none;text-align:right;"
      onchange="saveAnalysRgtTarget('${key}',this.value)">%</label>`).join('');

    return `<div class="analys-section">
      <div class="analys-section-title">RGT — Run / Grow / Transform (Gartner)</div>
      <div style="margin-bottom:12px;">${renderBar(actual, 'Faktisk fördelning (Manmånader)')}${renderBar(target, 'Målbild')}</div>
      <div class="analys-grid" style="margin-bottom:12px;">${cards}</div>
      <div style="display:flex;gap:8px;align-items:center;font-size:0.84rem;color:var(--muted);"><span>Redigera mål:</span>${targetInputs}</div>
    </div>`;
  }

  function buildRgtDistribution(epics, getType, getFte) {
    const effortByType = { run: 0, grow: 0, transform: 0 };
    (epics || []).forEach(epic => {
      const type = getType(epic) || '';
      const effort = getFte(epic) || 0;
      if (type === 'Underhåll') effortByType.run += effort;
      else if (type === 'Förbättring') effortByType.grow += effort;
      else if (type === 'Projekt') effortByType.transform += effort;
    });
    const total = effortByType.run + effortByType.grow + effortByType.transform || 1;
    return {
      run: Math.round(effortByType.run / total * 100),
      grow: Math.round(effortByType.grow / total * 100),
      transform: Math.round(effortByType.transform / total * 100),
    };
  }

  global.DevOpsAnalysisView = Object.freeze({ createState, toggleMissingField, renderCompleteness, renderConcentrationRows, renderCapacitySection, renderRgtSection, buildRgtDistribution });
})(window);