(function initializeKostnadMappingView(global) {
  const AFFARSOM_FIELD = 'Custom.bc7657eb-88c5-4322-947f-73e86a65dc14';
  const ROADMAP_COLORS = {
    Now: '#6bdb78',
    Next: '#79c0ff',
    Later: '#ff8a80',
    Finishing: '#f0c040',
    Continous: '#d2a8ff',
    Completed: '#b0bcc8',
  };

  function createState() {
    return { mappingMode: false, grouping: 'projekt' };
  }

  function render(options) {
    const { epics = [], maconomy = {}, grouping = 'projekt', helpers } = options;
    const { workItemProject, getWorkItemUrl, normalizeRoadmapValue, getMaconomyName, renderEpicRow } = helpers;
    const unmapped = epics.filter(epic => !String(epic.fields['Custom.Maconomy'] || '').trim());
    const mapped = epics.filter(epic => String(epic.fields['Custom.Maconomy'] || '').trim());
    const epicCountByCode = {};
    mapped.forEach(epic => {
      const code = String(epic.fields['Custom.Maconomy']).trim();
      epicCountByCode[code] = (epicCountByCode[code] || 0) + 1;
    });
    const allCodes = [...new Set([
      ...Object.keys(maconomy),
      ...mapped.map(epic => String(epic.fields['Custom.Maconomy']).trim()),
    ])].sort((a, b) => {
      const aHasEpics = (epicCountByCode[a] || 0) > 0;
      const bHasEpics = (epicCountByCode[b] || 0) > 0;
      if (aHasEpics !== bHasEpics) return aHasEpics ? -1 : 1;
      return a.localeCompare(b);
    });

    const colHeaderLeft = `<div style="display:flex;align-items:center;padding:3px 8px;background:var(--surface2);border-bottom:2px solid var(--border);font-family:'IBM Plex Mono',monospace;font-size:0.6rem;text-transform:uppercase;letter-spacing:.06em;color:var(--muted);flex-shrink:0;"><div style="flex:1;min-width:0;padding-right:8px;">Epic</div><div style="width:90px;flex-shrink:0;padding-right:6px;">Projekt</div><div style="width:86px;flex-shrink:0;padding-right:6px;">AO</div><div style="width:68px;flex-shrink:0;padding-right:6px;">Roadmap</div><div style="width:74px;flex-shrink:0;">State</div></div>`;
    const colHeader = `<div style="display:flex;align-items:center;padding:3px 8px;background:var(--surface2);border-bottom:2px solid var(--border);font-family:'IBM Plex Mono',monospace;font-size:0.6rem;text-transform:uppercase;letter-spacing:.06em;color:var(--muted);flex-shrink:0;"><div style="flex:1;min-width:0;padding-right:8px;">Epic</div><div style="width:96px;flex-shrink:0;padding-right:6px;">AO</div><div style="width:74px;flex-shrink:0;padding-right:6px;">Roadmap</div><div style="width:82px;flex-shrink:0;">State</div></div>`;
    const epicRow = epic => renderEpicRow(epic, { affarsomField: AFFARSOM_FIELD, helpers });
    const leftEpicRow = epic => renderEpicRow(epic, { includeProject: true, affarsomField: AFFARSOM_FIELD, helpers });

    const groupingButtons = ['projekt', 'ao', 'roadmap'].map(mode =>
      `<button class="group-btn${grouping === mode ? ' active' : ''}" onclick="setKostnadMappGrouping('${mode}')">${{ projekt:'Projekt', ao:'Affärsområde', roadmap:'Roadmap' }[mode]}</button>`
    ).join('');
    const getGroup = epic => {
      const fields = epic.fields || {};
      if (grouping === 'ao') return fields[AFFARSOM_FIELD] || '–';
      if (grouping === 'roadmap') return normalizeRoadmapValue(fields['Custom.Roadmap'], '–');
      if (grouping === 'maconomy') {
        const code = fields['Custom.Maconomy'] || '–';
        const name = getMaconomyName(code);
        return code === '–' ? '–' : (name ? `${code} – ${name}` : code);
      }
      return workItemProject(epic, '–') || '–';
    };
    const groups = {};
    unmapped.forEach(epic => {
      const group = getGroup(epic);
      if (!groups[group]) groups[group] = [];
      groups[group].push(epic);
    });
    const groupKeys = Object.keys(groups).sort((a, b) => a === '–' ? 1 : b === '–' ? -1 : a.localeCompare(b));
    const leftContent = unmapped.length === 0
      ? '<div style="color:var(--muted);font-size:0.88rem;padding:16px;">Alla epics är mappade. 🎉</div>'
      : groupKeys.map(group => `<div><div style="font-size:0.7rem;font-family:'IBM Plex Mono',monospace;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:var(--accent2);padding:5px 8px;background:var(--surface);border-bottom:1px solid var(--border);border-top:1px solid var(--border);position:sticky;top:0;z-index:1;">${group} <span style="color:var(--muted);font-weight:400;">(${groups[group].length})</span></div>${groups[group].map(leftEpicRow).join('')}</div>`).join('');
    const rightContent = allCodes.length === 0
      ? '<div style="color:var(--muted);font-size:0.88rem;padding:16px;">Ingen Maconomy-lista importerad.<br>Importera i <strong>Inställningar</strong> först.</div>'
      : allCodes.map(code => {
        const name = maconomy[code] || '';
        const codeEpics = mapped.filter(epic => String(epic.fields['Custom.Maconomy']).trim() === code);
        const escapedCode = code.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
        const rows = codeEpics.map(epicRow).join('');
        const epicCount = codeEpics.length ? codeEpics.length + ' epic' + (codeEpics.length > 1 ? 's' : '') : 'Tom';
        return `<div class="kost-mac-drop-zone" ondragover="event.preventDefault();this.classList.add('kost-mac-block-over')" ondragleave="if(!this.contains(event.relatedTarget))this.classList.remove('kost-mac-block-over')" ondrop="this.classList.remove('kost-mac-block-over');kostMappDrop(event,'${escapedCode}')"><div style="padding:5px 10px;background:var(--surface2);border-bottom:1px solid var(--border);border-top:2px solid var(--border);display:flex;align-items:baseline;gap:8px;position:sticky;top:0;z-index:1;"><span style="font-family:'IBM Plex Mono',monospace;font-weight:700;color:var(--accent2);font-size:0.84rem;flex-shrink:0;">${code}</span>${name ? `<span style="font-size:0.84rem;color:var(--text);flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${name}">${name}</span>` : ''}<span style="font-size:0.7rem;color:var(--muted);font-family:'IBM Plex Mono',monospace;flex-shrink:0;">${epicCount}</span></div><div class="kost-mac-drop" style="min-height:32px;position:relative;">${rows}<div class="kost-mac-drop-hint" style="display:none;"></div></div></div>`;
      }).join('');

    return `<div style="display:flex;align-items:center;gap:6px;padding:6px 0 10px;flex-wrap:wrap;"><span style="font-family:'IBM Plex Mono',monospace;font-size:0.71rem;text-transform:uppercase;letter-spacing:.05em;color:var(--muted);margin-right:4px;">Gruppering:</span>${groupingButtons}</div>
      <div style="display:flex;gap:14px;height:calc(100vh - 320px);min-height:400px;">
        <div style="flex:1;min-width:0;display:flex;flex-direction:column;border:1px solid var(--border);border-radius:8px;overflow:hidden;">
          <div style="display:flex;align-items:center;justify-content:space-between;padding:6px 10px;background:var(--surface2);border-bottom:2px solid var(--border);flex-shrink:0;"><span style="font-size:0.7rem;font-family:'IBM Plex Mono',monospace;text-transform:uppercase;letter-spacing:.08em;color:var(--muted);">Ej mappade epics</span><span style="font-size:0.7rem;font-family:'IBM Plex Mono',monospace;color:var(--accent2);">${unmapped.length}</span></div>
          ${colHeaderLeft}
          <div id="kost-mapp-left" style="flex:1;overflow-y:auto;" ondragover="event.preventDefault();document.getElementById('kost-mapp-left').style.outline='2px dashed var(--accent2)';document.getElementById('kost-mapp-left').style.outlineOffset='-2px'" ondragleave="document.getElementById('kost-mapp-left').style.outline=''" ondrop="document.getElementById('kost-mapp-left').style.outline='';kostMappDrop(event,null)">${leftContent}</div>
        </div>
        <div style="flex:1;min-width:0;display:flex;flex-direction:column;border:1px solid var(--border);border-radius:8px;overflow:hidden;">
          <div style="display:flex;align-items:center;justify-content:space-between;padding:6px 10px;background:var(--surface2);border-bottom:2px solid var(--border);flex-shrink:0;"><span style="font-size:0.7rem;font-family:'IBM Plex Mono',monospace;text-transform:uppercase;letter-spacing:.08em;color:var(--muted);">Maconomy-koder</span><span style="font-size:0.7rem;font-family:'IBM Plex Mono',monospace;color:var(--accent2);">${allCodes.length}</span></div>
          ${colHeader}
          <div id="kost-mapp-right" style="flex:1;overflow-y:auto;">${rightContent}</div>
        </div>
      </div>`;
  }

  global.DevOpsKostnadMappingView = Object.freeze({ createState, render });
})(window);