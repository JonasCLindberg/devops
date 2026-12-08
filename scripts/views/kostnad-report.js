(function initializeKostnadReportView(global) {
  const AFFARSOM_FIELD = 'Custom.bc7657eb-88c5-4322-947f-73e86a65dc14';
  const START_FIELD = 'Microsoft.VSTS.Scheduling.StartDate';
  const TARGET_FIELD = 'Microsoft.VSTS.Scheduling.TargetDate';
  const TSHIRT_CLASSES = {
    XS: 'tshirt-xs', S: 'tshirt-s', M: 'tshirt-m', L: 'tshirt-l', XL: 'tshirt-xl', XXL: 'tshirt-xxl',
  };
  const ROADMAP_COLORS = {
    Now: '#6bdb78', Next: '#79c0ff', Later: '#ff8a80',
    Finishing: '#f0c040', Continous: '#d2a8ff', Completed: '#b0bcc8',
  };

  function createState() {
    return { selectedMonth: '__summa__' };
  }

  function isEpicActiveInMonth(epic, month) {
    const start = epic.fields[START_FIELD] ? new Date(epic.fields[START_FIELD]) : null;
    const target = epic.fields[TARGET_FIELD] ? new Date(epic.fields[TARGET_FIELD]) : null;
    if (!start && !target) return true;
    const [year, monthNumber] = month.split('-').map(Number);
    const monthStart = new Date(year, monthNumber - 1, 1);
    const monthEnd = new Date(year, monthNumber, 0);
    if (start && target) return start <= monthEnd && target >= monthStart;
    if (start) return start <= monthEnd;
    if (target) return target >= monthStart;
    return true;
  }

  function render(options) {
    const { db, selectedMonth = '__summa__', epics = [], helpers } = options;
    if (!db) return '';
    const { getMaconomyName, normalizeRoadmapValue } = helpers;
    const months = Array.isArray(db.months) ? db.months : [];
    const rows = Array.isArray(db.rows) ? db.rows : [];
    const valueForRow = row => selectedMonth === '__summa__' ? row.summa : (row.monthData?.[selectedMonth] || 0);
    const formatValue = value => value === 0 ? '–' : value.toLocaleString('sv-SE');
    const total = rows.reduce((sum, row) => sum + valueForRow(row), 0);
    const monthButtons = [...months, '__summa__'].map(month => {
      const label = month === '__summa__' ? 'Totalsumma' : month;
      return `<button class="kost-month-btn${month === selectedMonth ? ' active' : ''}" onclick="kostnadReportState.selectedMonth='${month}';renderKostnader()">${label}</button>`;
    }).join('');

    const mappedEpics = epics.filter(epic => epic.fields['Custom.Maconomy']);
    const epicsByMaconomy = {};
    mappedEpics.forEach(epic => {
      const code = String(epic.fields['Custom.Maconomy'] || '').trim();
      if (!epicsByMaconomy[code]) epicsByMaconomy[code] = [];
      epicsByMaconomy[code].push(epic);
    });
    const allCodes = new Set([...rows.map(row => row.code), ...Object.keys(epicsByMaconomy)]);
    const columnLabel = selectedMonth === '__summa__' ? 'Totalsumma' : selectedMonth;

    const groupRows = [...allCodes].sort().map(code => {
      const costRow = rows.find(row => row.code === code);
      const value = costRow ? valueForRow(costRow) : 0;
      if (value === 0) return '';
      const name = costRow ? costRow.namn : (getMaconomyName(code) || code);
      const codeEpics = (epicsByMaconomy[code] || []).filter(epic => selectedMonth === '__summa__'
        ? months.some(month => isEpicActiveInMonth(epic, month))
        : isEpicActiveInMonth(epic, selectedMonth));
      const epicRows = codeEpics.length === 0
        ? '<td style="color:var(--muted);font-size:0.84rem;padding:8px 8px;">–</td><td></td><td></td><td></td><td></td>'
        : codeEpics.map((epic, index) => {
          const fields = epic.fields || {};
          const roadmap = normalizeRoadmapValue(fields['Custom.Roadmap'], '–');
          const tshirt = fields['Custom.Tshirt'] || '–';
          const area = fields[AFFARSOM_FIELD] || '–';
          const state = fields['System.State'] || '–';
          const roadmapColor = ROADMAP_COLORS[roadmap] || 'var(--muted)';
          const tshirtClass = TSHIRT_CLASSES[tshirt] || '';
          const cells = `<td style="font-size:0.86rem;color:var(--text);padding:5px 12px 5px 8px;border-left:2px solid var(--border);">${fields['System.Title'] || '#'+epic.id}</td>
            <td style="padding:5px 8px;"><span style="font-size:0.86rem;padding:1px 6px;border-radius:3px;border:1px solid ${roadmapColor};color:${roadmapColor};white-space:nowrap;">${roadmap}</span></td>
            <td style="font-size:0.84rem;color:var(--muted);padding:5px 8px;white-space:nowrap;">${state}</td>
            <td style="padding:5px 8px;">${tshirt !== '–' ? `<span class="tshirt-badge ${tshirtClass}" style="font-size:0.6rem;">${tshirt}</span>` : '–'}</td>
            <td style="font-size:0.84rem;color:var(--muted);padding:5px 8px;">${area}</td>`;
          return index === 0 ? cells : `</tr><tr style="background:rgba(88,166,255,.04);">${cells}`;
        }).join('');
      const rowSpan = codeEpics.length > 1 ? ` rowspan="${codeEpics.length}"` : '';
      const spacerRow = '<tr style="background:rgba(0,0,0,0);"><td colspan="8" style="height:16px;border:none;background:rgba(125,133,144,.08);"></td></tr>';
      return `<tr style="background:rgba(88,166,255,.07);border-top:3px solid var(--border);">
        <td${rowSpan} style="font-family:'IBM Plex Mono',monospace;font-weight:700;color:var(--accent2);vertical-align:top;padding:8px 10px 8px 0;white-space:nowrap;font-size:0.84rem;">${code}</td>
        <td${rowSpan} style="font-weight:700;color:var(--accent2);font-size:0.84rem;vertical-align:top;padding:8px 12px 8px 0;max-width:240px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${name}</td>
        <td${rowSpan} class="num" style="font-family:'IBM Plex Mono',monospace;font-weight:700;color:var(--accent2);vertical-align:top;padding:8px 16px 8px 0;white-space:nowrap;">${value > 0 ? formatValue(value) : ''}</td>
        ${epicRows}
      </tr>${spacerRow}`;
    }).join('');

    const hasEpics = epics.some(epic => epic.fields['Custom.Maconomy']);
    const epicTable = !hasEpics
      ? '<span style="color:var(--muted);font-size:0.84rem;">Inga epics med Maconomy-fält inlästa. Hämta data i Backlog-tabben först.</span>'
      : `<table class="kost-table" style="width:100%;table-layout:auto;">
        <thead><tr style="border-bottom:2px solid var(--border);">
          <th style="padding:4px 10px 4px 0;white-space:nowrap;">Kod</th><th style="padding:4px 12px 4px 0;">Namn</th>
          <th class="num" style="padding:4px 16px 4px 0;white-space:nowrap;">${columnLabel}</th><th style="padding:4px 12px 4px 0;">Epic</th>
          <th style="padding:4px 8px 4px 0;">Roadmap</th><th style="padding:4px 8px 4px 0;white-space:nowrap;">State</th>
          <th style="padding:4px 8px 4px 0;">Tshirt</th><th style="padding:4px 0;">Affärsområde</th>
        </tr></thead><tbody>${groupRows}</tbody>
      </table>`;

    return `<div><div class="kost-month-bar" style="margin-bottom:14px;">${monthButtons}</div></div>
      <div style="font-size:0.8rem;font-family:'Manrope',sans-serif;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:var(--accent2);margin-bottom:10px;padding-bottom:8px;border-bottom:2px solid var(--border);">Epics per Maconomy</div>
      ${epicTable}`;
  }

  global.DevOpsKostnadReport = Object.freeze({ createState, render });
})(window);