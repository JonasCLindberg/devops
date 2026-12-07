(function initializeDevOpsActivityTabView(global) {
  function renderShell(options) {
    const {
      groupingToolbar,
      fromDate,
      toDate,
      ticketMode,
      hideInactive,
      featureHeatColor,
      epicHeatColor,
      listWidth,
      titleWidth,
      stateWidth,
      roadmapWidth,
      sprintWidth,
      chartWidth,
      rowHeight,
      groupHeight,
      listActions,
      listHeaderHtml,
      listRowsHtml,
      rows,
      escHtml,
    } = options;
    const initialChartRows = (rows || []).map(row => `<div style="height:${row.type === 'group' ? groupHeight : rowHeight}px;${row.type === 'group' ? 'background:var(--surface);border-bottom:1px solid var(--border);' : 'border-bottom:1px solid rgba(125,133,144,.08);'}box-sizing:border-box;"></div>`).join('');
    const viewTabs = `<div class="status-right-tabs" role="group" aria-label="Aktivitetsvy" style="padding:0;"><button type="button" class="status-right-tab-btn active" id="activityViewTabTickets" aria-pressed="true" onclick="activitySetView('tickets')">Tickets</button></div>`;
    const legend = `<span style="display:inline-flex;align-items:center;gap:5px;color:var(--muted);font-size:.72rem;">Statusbyten per vecka:
      <i style="width:12px;height:12px;border-radius:3px;background:color-mix(in srgb,${featureHeatColor} 28%,var(--surface));"></i>1–2
      <i style="width:12px;height:12px;border-radius:3px;background:color-mix(in srgb,${featureHeatColor} 55%,var(--surface));"></i>3–5
      <i style="width:12px;height:12px;border-radius:3px;background:color-mix(in srgb,${featureHeatColor} 82%,var(--surface));"></i>6+
    </span><span style="display:inline-flex;align-items:center;gap:6px;color:var(--muted);font-size:.72rem;"><i style="width:12px;height:12px;border-radius:3px;background:${epicHeatColor};"></i>Epic<i style="width:12px;height:12px;border-radius:3px;background:${featureHeatColor};margin-left:4px;"></i>Feature</span>`;
    const dateToolbar = `<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:8px 16px;border-bottom:1px solid var(--border);background:var(--surface);flex-shrink:0;">
      <label style="display:flex;align-items:center;gap:6px;color:var(--muted);font-size:.78rem;font-family:'IBM Plex Mono',monospace;"><span>Från</span><input type="date" class="col-filter" value="${escHtml(fromDate)}" onchange="activitySetDate('from',this.value)"></label>
      <label style="display:flex;align-items:center;gap:6px;color:var(--muted);font-size:.78rem;font-family:'IBM Plex Mono',monospace;"><span>Till</span><input type="date" class="col-filter" value="${escHtml(toDate)}" onchange="activitySetDate('to',this.value)"></label>
      <span aria-hidden="true" style="color:var(--border);font-size:1.1rem;line-height:1;padding:0 2px;">|</span>${viewTabs}
      <button type="button" class="activity-mode-switch" role="switch" aria-label="Visa aktivitet som sparkline" aria-checked="${ticketMode === 'sparkline'}" onclick="activitySetTicketMode(activityTicketMode === 'heatmap' ? 'sparkline' : 'heatmap')"><span>Heatmap</span><span class="toggle-track" aria-hidden="true"></span><span>Sparkline</span></button>
      <label style="display:flex;align-items:center;gap:5px;color:var(--muted);font-size:.76rem;white-space:nowrap;"><input type="checkbox" ${hideInactive ? 'checked' : ''} onchange="activityHideInactive=this.checked;renderActivityTab()"><span>Dölj inaktiva</span></label>
      <div style="display:inline-flex;align-items:center;gap:14px;max-width:100%;"><button class="btn btn-outline" style="width:auto;padding:5px 8px;font-size:.72rem;line-height:1.1;white-space:nowrap;" onclick="activityDownloadActiveCsv()" title="Exportera aktiva tickets i valt datumintervall">Aktiva -&gt; .csv</button><span aria-hidden="true" style="padding:0 6px;color:var(--border);">|</span><div class="status-right-tabs"><button type="button" class="status-right-tab-btn" id="activityViewTabCommits" aria-pressed="false" onclick="activitySetView('commits')">GIT</button></div></div>
      <div style="display:flex;align-items:center;gap:12px;margin-left:auto;flex-wrap:wrap;">${ticketMode === 'heatmap' ? legend : ''}</div>
    </div>`;
    const listHeader = `<div style="height:42px;flex-shrink:0;display:flex;align-items:center;background:var(--surface2);border-bottom:2px solid var(--border);font-family:'IBM Plex Mono',monospace;font-size:.64rem;text-transform:uppercase;color:var(--muted);"><div style="width:${titleWidth}px;flex-shrink:0;">${listHeaderHtml}</div><span style="width:${stateWidth}px;text-align:center;flex-shrink:0;">State</span><span style="width:${roadmapWidth}px;text-align:center;flex-shrink:0;">Roadmap</span><span style="width:${sprintWidth}px;text-align:center;flex-shrink:0;">Sprint</span></div>`;

    return `<div class="tl-wrap"><style>@media(max-width:600px){.activity-ticket-list{position:static!important;}}</style>
      ${groupingToolbar}${dateToolbar}<div class="tl-body" style="min-width:0;">
        <div class="activity-ticket-list" style="position:sticky;left:0;z-index:3;flex-shrink:0;width:${listWidth}px;background:var(--surface);border-right:1px solid var(--border);">${listHeader}<div id="activityListRows">${listRowsHtml}</div></div>
        <div style="position:relative;flex-shrink:0;width:${chartWidth}px;"><div style="height:42px;position:sticky;top:0;z-index:2;" id="activityTicketsHeader"></div><div id="activityChartRows" style="position:relative;width:${chartWidth}px;">${initialChartRows}</div></div>
      </div>
    </div>`;
  }

  global.DevOpsActivityTabView = Object.freeze({ renderShell });
})(window);