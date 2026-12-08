(function initializeKalkylView(global) {
  const AFFARSOM_FIELD = 'Custom.bc7657eb-88c5-4322-947f-73e86a65dc14';
  const ROADMAP_VALUES = ['Finishing', 'Continous', 'Now', 'Next', 'Later'];

  function createState() {
    let swimBy = 'ao';
    let active = false;
    return Object.freeze({
      getSwimBy: () => swimBy,
      setSwimBy: value => { swimBy = value === 'app' ? 'app' : 'ao'; },
      isActive: () => active,
      setActive: value => { active = !!value; },
    });
  }

  function render(options) {
    const {
      epics = [],
      tshirtData = [],
      qaPadding = 20,
      monthsPerYear = 11,
      swimBy = 'ao',
      isLight = false,
      helpers,
    } = options;
    const { workItemEffort, workItemProject, roadmapValue, tshirtClass, roadmapClass } = helpers;

    const fteLookup = {};
    tshirtData.forEach(row => { fteLookup[row.size] = row.fte; });
    const qaMultiplier = 1 + Number(qaPadding) / 100;
    const getFTE = epic => {
      const tshirt = epic.fields['Custom.Tshirt'];
      let base = null;
      if (tshirt && fteLookup[tshirt] != null) base = fteLookup[tshirt];
      else {
        const effort = workItemEffort(epic);
        if (effort != null) base = +(Number(effort) / 4.1).toFixed(1);
      }
      return base != null ? +(base * qaMultiplier).toFixed(1) : null;
    };

    const segmentKey = epic => swimBy === 'ao'
      ? (epic.fields[AFFARSOM_FIELD] || '–')
      : (workItemProject(epic, '–') || '–');
    const segments = {};
    epics.forEach(epic => {
      const key = segmentKey(epic);
      if (!segments[key]) segments[key] = [];
      segments[key].push(epic);
    });

    const segmentKeys = Object.keys(segments)
      .sort((a, b) => a === '–' ? 1 : b === '–' ? -1 : a.localeCompare(b));
    const roadmapColors = isLight
      ? { Now:'#1b5e20', Next:'#0d47a1', Later:'#b71c1c', Finishing:'#825500', Continous:'#6a1b9a', Completed:'#4a3f3a' }
      : { Now:'#6bdb78', Next:'#79c0ff', Later:'#ff8a80', Finishing:'#f0c040', Continous:'#d2a8ff', Completed:'#b0bcc8' };
    const roadmapHeaders = ROADMAP_VALUES.map(value =>
      `<th style="text-align:right;width:65px;color:${roadmapColors[value]};font-family:'IBM Plex Mono',monospace;font-size:0.86rem;padding-right:12px;">${value}</th>`
    ).join('');

    const rows = segmentKeys.map(segment => {
      const segmentEpics = segments[segment];
      const grandTotal = segmentEpics.reduce((sum, epic) => sum + (getFTE(epic) || 0), 0);
      const dataRows = segmentEpics.map(epic => {
        const fte = getFTE(epic);
        const roadmap = roadmapValue(epic, '');
        const tshirt = epic.fields['Custom.Tshirt'] || '–';
        const superEpic = epic.fields['Custom.SuperEpic'] || '';
        const roadmapCells = ROADMAP_VALUES.map(value => value === roadmap && fte != null
          ? `<td style="text-align:right;font-family:'IBM Plex Mono',monospace;color:${roadmapColors[value]};padding-right:12px;">${fte}</td>`
          : '<td style="text-align:right;color:var(--muted);opacity:0.2;padding-right:12px;">–</td>'
        ).join('');
        return `<tr>
          <td style="font-size:0.84rem;color:var(--text);">${epic.fields['System.Title'] || '#'+epic.id}</td>
          <td style="font-size:0.84rem;font-family:'IBM Plex Mono',monospace;color:var(--muted);max-width:120px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${superEpic || '<span style="opacity:0.3">–</span>'}</td>
          <td style="text-align:center;">${tshirt !== '–' ? `<span class="tshirt-badge ${tshirtClass(tshirt)}">${tshirt}</span>` : '<span style="color:var(--muted)">–</span>'}</td>
          ${roadmapCells}
        </tr>`;
      }).join('');

      const columnTotals = ROADMAP_VALUES.map(value => {
        const sum = segmentEpics.reduce((total, epic) => {
          if (roadmapValue(epic, '') !== value) return total;
          return total + (getFTE(epic) || 0);
        }, 0);
        return sum > 0
          ? `<td style="text-align:right;font-family:'IBM Plex Mono',monospace;font-weight:700;color:${roadmapColors[value]};padding-right:12px;">${sum.toFixed(1)}</td>`
          : '<td></td>';
      }).join('');

      return `<tr style="background:rgba(0,0,0,0);">
        <td colspan="${3 + ROADMAP_VALUES.length}" style="padding:14px 10px 6px;border-bottom:2px solid var(--border);">
          <span style="font-size:0.88rem;font-family:'IBM Plex Mono',monospace;font-weight:700;color:var(--accent2);">${segment}</span>
          <span style="font-size:0.84rem;color:var(--muted);margin-left:8px;">Σ ${grandTotal.toFixed(1)} Manmånader</span>
        </td>
      </tr>
      ${dataRows}
      <tr style="border-top:1px solid var(--border);background:rgba(88,166,255,.04);">
        <td style="font-family:'IBM Plex Mono',monospace;font-size:0.86rem;font-weight:700;color:var(--accent2);padding:4px 10px;">Σ Manmånader</td>
        <td></td><td></td>
        ${columnTotals}
      </tr>
      <tr><td colspan="${3 + ROADMAP_VALUES.length}" style="height:12px;border:none;"></td></tr>`;
    }).join('');

    const segmentedTable = `<table class="kalkyl-table" style="width:auto;table-layout:auto;">
      <thead><tr style="position:sticky;top:0;background:var(--surface2);z-index:1;">
        <th style="min-width:160px;">Epic</th>
        <th style="min-width:100px;max-width:120px;">Super Epic</th>
        <th style="text-align:center;width:65px;">T-shirt</th>
        ${roadmapHeaders}
      </tr></thead>
      <tbody>${rows}</tbody>
    </table>`;

    const totalFTE = epics.reduce((sum, epic) => sum + (getFTE(epic) || 0), 0);
    const byRoadmap = {};
    const byType = {};
    epics.forEach(epic => {
      const fte = getFTE(epic) || 0;
      const roadmap = roadmapValue(epic, '–');
      const type = epic.fields['Custom.Typ'] || '–';
      byRoadmap[roadmap] = (byRoadmap[roadmap] || 0) + fte;
      byType[type] = (byType[type] || 0) + fte;
    });

    const fteSubLabel = value => `<div style="font-size:0.86rem;color:var(--muted);font-family:'IBM Plex Mono',monospace;margin-top:2px;">Årspers: ${(value / monthsPerYear).toFixed(1)}</div>`;
    const roadmapCards = ROADMAP_VALUES.filter(value => byRoadmap[value]).map(value =>
      `<div class="kalkyl-sum-card">
        <div class="kalkyl-sum-label"><span class="roadmap-badge ${roadmapClass(value)}" style="font-size:0.6rem;">${value}</span></div>
        <div class="kalkyl-sum-val">${byRoadmap[value].toFixed(1)}</div>
        ${fteSubLabel(byRoadmap[value])}
      </div>`
    ).join('');
    const typeColors = { Projekt:'#79c0ff', Underhåll:'#f0c040', Förbättring:'#6bdb78' };
    const typeCards = Object.entries(byType).sort((a, b) => b[1] - a[1]).map(([type, fte]) =>
      `<div class="kalkyl-sum-card">
        <div class="kalkyl-sum-label" style="color:${typeColors[type] || 'var(--muted)'};">${type}</div>
        <div class="kalkyl-sum-val">${fte.toFixed(1)}</div>
        ${fteSubLabel(fte)}
      </div>`
    ).join('');
    const managementFTE = (byType['Förbättring'] || 0) + (byType['Underhåll'] || 0);
    const totalTypeFTE = managementFTE + (byType['Projekt'] || 0);
    const managementPercent = totalTypeFTE > 0 ? Math.round(managementFTE / totalTypeFTE * 100) : 0;
    const managementCard = `<div class="kalkyl-sum-card" style="border-left:2px solid var(--border);padding-left:16px;margin-left:4px;">
      <div class="kalkyl-sum-label" style="color:var(--muted);">Förvaltningsandel</div>
      <div class="kalkyl-sum-val">${managementPercent}%</div>
    </div>`;

    const buildMetricRows = getKey => {
      const keys = [...new Set(epics.map(getKey))].sort((a, b) => a === '–' ? 1 : b === '–' ? -1 : a.localeCompare(b));
      return keys.map(key => {
        const selectedEpics = epics.filter(epic => getKey(epic) === key);
        const byTypeForKey = {};
        selectedEpics.forEach(epic => {
          const type = epic.fields['Custom.Typ'] || '–';
          byTypeForKey[type] = (byTypeForKey[type] || 0) + (getFTE(epic) || 0);
        });
        const management = (byTypeForKey['Förbättring'] || 0) + (byTypeForKey['Underhåll'] || 0);
        const total = management + (byTypeForKey['Projekt'] || 0);
        const managementPercent = total > 0 ? Math.round(management / total * 100) : null;
        const manMonths = selectedEpics.reduce((sum, epic) => sum + (getFTE(epic) || 0), 0);
        const annualPeople = (manMonths / monthsPerYear).toFixed(1);
        const share = totalFTE > 0 ? Math.round(manMonths / totalFTE * 100) : 0;
        const percentColor = managementPercent == null ? 'var(--muted)'
          : managementPercent > 60 ? (isLight ? '#b71c1c' : '#ff8a80')
            : managementPercent > 40 ? (isLight ? '#825500' : '#f0c040')
              : (isLight ? '#1b5e20' : '#6bdb78');
        return `<tr style="border-bottom:1px solid rgba(125,133,144,.07);">
          <td style="font-size:0.76rem;color:var(--text);padding:3px 12px 3px 0;white-space:nowrap;">${key}</td>
          <td style="text-align:right;font-family:'IBM Plex Mono',monospace;color:var(--accent2);padding:3px 8px;">${manMonths.toFixed(1)}</td>
          <td style="text-align:right;font-family:'IBM Plex Mono',monospace;color:var(--muted);padding:3px 8px;">${annualPeople}</td>
          <td style="text-align:right;font-family:'IBM Plex Mono',monospace;color:var(--muted);padding:3px 8px;">${share}%</td>
          <td style="text-align:right;font-family:'IBM Plex Mono',monospace;color:${percentColor};font-weight:700;padding:3px 8px;">${managementPercent != null ? managementPercent+'%' : '–'}</td>
        </tr>`;
      }).join('');
    };
    const tableHeader = label => `<thead><tr style="border-bottom:1px solid var(--border);">
      <th style="text-align:left;font-family:'IBM Plex Mono',monospace;font-size:0.64rem;color:var(--muted);padding:2px 12px 2px 0;text-transform:uppercase;min-width:100px;">${label}</th>
      <th style="text-align:right;font-family:'IBM Plex Mono',monospace;font-size:0.64rem;color:var(--muted);padding:2px 8px;text-transform:uppercase;">Manmån</th>
      <th style="text-align:right;font-family:'IBM Plex Mono',monospace;font-size:0.64rem;color:var(--muted);padding:2px 8px;text-transform:uppercase;">Årspers</th>
      <th style="text-align:right;font-family:'IBM Plex Mono',monospace;font-size:0.64rem;color:var(--muted);padding:2px 8px;text-transform:uppercase;">Andel</th>
      <th style="text-align:right;font-family:'IBM Plex Mono',monospace;font-size:0.64rem;color:var(--muted);padding:2px 8px;text-transform:uppercase;">Förvaltn.</th>
    </tr></thead>`;
    const appRows = buildMetricRows(epic => workItemProject(epic, '–') || '–');
    const aoRows = buildMetricRows(epic => epic.fields[AFFARSOM_FIELD] || '–');
    const metricsHtml = `<div style="margin-bottom:20px;">
      <div style="font-size:0.86rem;font-family:'IBM Plex Mono',monospace;text-transform:uppercase;letter-spacing:.07em;color:var(--muted);margin-bottom:10px;padding-bottom:5px;border-bottom:1px solid var(--border);">Nyckeltal</div>
      <div style="display:flex;gap:32px;flex-wrap:wrap;">
        <div><table style="border-collapse:collapse;font-size:0.76rem;white-space:nowrap;">${tableHeader('App')}<tbody>${appRows}</tbody></table></div>
        <div><table style="border-collapse:collapse;font-size:0.76rem;white-space:nowrap;">${tableHeader('Affärsområde')}<tbody>${aoRows}</tbody></table></div>
      </div>
    </div>`;

    const segmentToggle = `<div style="display:flex;align-items:center;gap:12px;margin-bottom:12px;font-size:0.88rem;color:var(--muted);">
      <span>Segment:</span>
      <span style="${swimBy === 'ao' ? 'color:var(--accent2);font-weight:600;' : ''}">Affärsområde</span>
      <label class="toggle-wrap" style="margin:0">
        <input type="checkbox" ${swimBy === 'app' ? 'checked' : ''} onchange="kalkylViewState.setSwimBy(this.checked?'app':'ao');renderKalkyl()">
        <span class="toggle-track"></span>
        <span></span>
      </label>
      <span style="${swimBy === 'app' ? 'color:var(--accent2);font-weight:600;' : ''}">App</span>
    </div>`;

    return `<div class="kalkyl-wrap">
      <div class="kalkyl-summary">
        <div class="kalkyl-summary-title">Summering Manmånader</div>
        <div class="kalkyl-summary-grid">
          <div class="kalkyl-sum-card"><div class="kalkyl-sum-label">Totalt</div><div class="kalkyl-sum-val">${totalFTE.toFixed(1)}</div>${fteSubLabel(totalFTE)}</div>
          ${roadmapCards}
        </div>
        <div class="kalkyl-summary-grid" style="margin-top:10px;padding-top:10px;border-top:1px solid var(--border);">${typeCards}${managementCard}</div>
      </div>
      ${metricsHtml}
      ${segmentToggle}
      ${segmentedTable || '<span style="color:var(--muted)">Inga epics med Roadmap-värde hittades.</span>'}
    </div>`;
  }

  global.DevOpsKalkylView = Object.freeze({ createState, render });
})(window);