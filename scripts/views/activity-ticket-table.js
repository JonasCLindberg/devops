(function initializeDevOpsActivityTicketTable(global) {
  function render(rows, eventsByItemId, storyCompletionByItemId, weeks, nowTs, completionByItemId, helpers) {
    const GROUP_H = 30;
    const ROW_H = 38;
    const ACTIVITY_W = weeks.length * 86;
    const LATEST_W = 160;
    const STORIES_W = 210;
    const STATUS_W = 150;
    const PEOPLE_W = 360;
    const EXCLUDE_W = 150;
    const showPeople = helpers.showPeople === true;
    const detailWidth = showPeople ? PEOPLE_W : LATEST_W + STORIES_W + STATUS_W;
    const totalWidth = ACTIVITY_W + detailWidth + EXCLUDE_W;
    const detailHeader = showPeople
      ? `<span style="width:${PEOPLE_W}px;padding-left:10px;box-sizing:border-box;">Personer</span>`
      : `<span style="width:${LATEST_W}px;padding-left:10px;box-sizing:border-box;">Senast aktiv</span>
        <span style="width:${STORIES_W}px;padding-left:10px;box-sizing:border-box;">Klara stories</span>
        <span style="width:${STATUS_W}px;padding-left:10px;box-sizing:border-box;">Status</span>`;
    const header = `<div style="height:42px;width:${totalWidth}px;display:flex;align-items:center;background:var(--surface2);border-bottom:2px solid var(--border);box-sizing:border-box;font-size:.72rem;color:var(--muted);font-weight:600;">
      <div style="width:${ACTIVITY_W}px;flex-shrink:0;display:flex;box-sizing:border-box;">${weeks.map(week => `<span style="width:86px;flex-shrink:0;text-align:center;" title="${week.year}">v${week.week}</span>`).join('')}</div>
      ${detailHeader}
      <span style="width:${EXCLUDE_W}px;padding-left:10px;box-sizing:border-box;">Exkludera export</span>
    </div>`;
    const rowHtml = (rows || []).map(row => {
      if (row.type === 'group') {
        return `<div style="height:${GROUP_H}px;width:${totalWidth}px;background:var(--surface);border-bottom:1px solid var(--border);box-sizing:border-box;"></div>`;
      }
      const epic = row.item;
      const itemId = Number(epic.id);
      const events = eventsByItemId.get(itemId) || [];
      const weeklyCounts = weeks.map(week => events.filter(event => event.isQualifying && event.ts >= week.startTs && event.ts < week.endTs).length);
      const maxCount = Math.max(1, ...weeklyCounts);
      const plotWidth = ACTIVITY_W;
      const plotHeight = 34;
      const latestTs = events.filter(event => event.isQualifying).reduce((latest, event) => Math.max(latest, event.ts), 0);
      const daysSince = latestTs ? Math.max(0, Math.floor((nowTs - latestTs) / 86400000)) : null;
      const latestLabel = daysSince == null ? 'Ingen aktivitet' : daysSince === 0 ? 'Idag' : `${daysSince} ${daysSince === 1 ? 'dag' : 'dagar'} sedan`;
      const latestColor = daysSince != null && daysSince >= 30 ? 'var(--muted)' : 'var(--text)';
      const storyCompletion = storyCompletionByItemId.get(itemId) || { total: 0, done: 0 };
      const storyPercent = storyCompletion.total ? Math.round((storyCompletion.done / storyCompletion.total) * 100) : 0;
      const isActive = helpers.hasRecentActivity(events, nowTs);
      const statusText = isActive ? 'Aktiv' : latestTs ? 'Stillastående' : 'Ingen aktivitet';
      const statusColor = isActive ? 'var(--st-ok-ink)' : latestTs ? 'var(--st-warn-ink)' : 'var(--st-new-ink)';
      const statusBackground = isActive ? 'var(--st-ok-bg)' : latestTs ? 'var(--st-warn-bg)' : 'var(--st-new-bg)';
      const people = new Set();
      if (showPeople) {
        (events || []).forEach(event => {
          if (!event.isQualifying || event.ts < helpers.periodFromTs || event.ts > helpers.periodToTs) return;
          const name = String(helpers.assigneeByItemId?.get(Number(event.sourceItemId)) || '').trim();
          if (name && name !== 'Ej tilldelad') people.add(name);
        });
      }
      const detailHtml = showPeople
        ? `<div style="width:${PEOPLE_W}px;padding:0 10px;box-sizing:border-box;font-size:.82rem;overflow-wrap:anywhere;">${people.size ? [...people].map(name => helpers.escHtml(name)).join(', ') : '–'}</div>`
        : `<div style="width:${LATEST_W}px;padding-left:10px;box-sizing:border-box;font-size:.82rem;color:${latestColor};">${helpers.escHtml(latestLabel)}</div>
          <div style="width:${STORIES_W}px;padding-left:10px;box-sizing:border-box;display:flex;align-items:center;gap:10px;">
            <div title="${storyCompletion.done}/${storyCompletion.total} stories klara" style="width:124px;height:9px;border-radius:6px;background:var(--chart-rest);overflow:hidden;">
              <div style="width:${storyPercent}%;height:100%;background:var(--chart-done);"></div>
            </div>
            <span style="font-family:var(--font-mono);font-size:.78rem;color:var(--text);white-space:nowrap;">${storyCompletion.total ? `${storyCompletion.done}/${storyCompletion.total}` : '–'}</span>
          </div>
          <div style="width:${STATUS_W}px;padding-left:10px;box-sizing:border-box;"><span style="display:inline-flex;align-items:center;gap:6px;padding:5px 10px;border-radius:999px;background:${statusBackground};color:${statusColor};font-size:.78rem;font-weight:600;white-space:nowrap;"><span aria-hidden="true" style="width:6px;height:6px;border-radius:50%;background:currentColor;"></span>${statusText}</span></div>`;
      const activityHtml = helpers.renderHeatmapCells(row, events, completionByItemId.get(itemId) || [], weeks);
      return `<div data-ticket-row-id="${itemId}" style="height:${ROW_H}px;width:${totalWidth}px;display:flex;align-items:center;border-bottom:1px solid var(--border);box-sizing:border-box;">
        <div style="width:${ACTIVITY_W}px;flex-shrink:0;display:flex;align-items:center;box-sizing:border-box;">${activityHtml}</div>
        ${detailHtml}
        <div style="width:${EXCLUDE_W}px;flex-shrink:0;padding-left:10px;box-sizing:border-box;"><input type="checkbox" aria-label="Exkludera export ${itemId}" ${helpers.excludedIds.has(itemId) ? 'checked' : ''} onchange="activityToggleExportExcluded(${itemId},this.checked)"></div>
      </div>`;
    }).join('');
    return { header, rows: rowHtml, width: totalWidth };
  }

  global.DevOpsActivityTicketTable = Object.freeze({ render });
})(window);