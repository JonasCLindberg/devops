(function initializeDevOpsActivityGitTable(global) {
  function render(data, helpers) {
    const items = data.items.map(item => ({ ...item, fields: { ...item.fields, 'System.Parent': helpers.getGitParentId(item) || null } }));
    const itemById = new Map(items.map(item => [Number(item.id), item]));
    const belongsTo = (itemId, ancestorId) => {
      let item = itemById.get(Number(itemId));
      for (let depth = 0; item && depth < 10; depth += 1) {
        if (Number(item.id) === Number(ancestorId)) return true;
        item = itemById.get(Number(helpers.getParentId(item) || 0));
      }
      return false;
    };
    const activeFeatureIds = new Set(data.features.filter(row => row.latest >= helpers.nowTs - 14 * 86400000).map(row => Number(row.item.id)));
    const epics = helpers.visibleEpics(items).filter(epic => !helpers.hideInactive || [...activeFeatureIds].some(id => belongsTo(id, epic.id)));
    const belongsToEpic = item => epics.some(epic => belongsTo(item.id, epic.id));
    const features = helpers.getFeatureItems(items).filter(item => belongsToEpic(item) && (!helpers.hideInactive || activeFeatureIds.has(Number(item.id))));
    const stories = helpers.getStoryItems(items).filter(item => belongsToEpic(item) && (!helpers.hideInactive || features.some(feature => belongsTo(item.id, feature.id))));
    const rows = helpers.buildGroupedRows(epics, features, stories, { groupMode: helpers.groupMode, includeStories: true });
    const chartWidth = data.weeks.length * 96 + 70;
    const chartRows = rows.map(row => {
      if (row.type === 'group') return `<div style="height:30px;width:${chartWidth}px;background:var(--surface);border-bottom:1px solid var(--border);box-sizing:border-box;"></div>`;
      const weeklyCommits = data.weeks.map(() => new Map());
      data.features.forEach(feature => {
        feature.weeks.forEach((commits, weekIndex) => commits.forEach((value, key) => {
          const matches = row.type === 'epic' ? belongsTo(feature.item.id, row.item.id)
            : row.type === 'feature' ? Number(feature.item.id) === Number(row.item.id)
            : [...value.tickets].some(ticketId => belongsTo(ticketId, row.item.id));
          if (matches) weeklyCommits[weekIndex].set(key, value);
        }));
      });
      const color = row.type === 'epic' ? helpers.epicColor : helpers.featureColor;
      const cells = weeklyCommits.map((commits, weekIndex) => {
        const count = commits.size;
        const strength = count >= 6 ? 82 : count >= 3 ? 55 : count ? 28 : 0;
        const background = strength ? `color-mix(in srgb,${color} ${strength}%,var(--surface))` : 'var(--surface2)';
        const details = [...commits.values()].map(({ entry, tickets }) => `${entry.repository?.name || ''} · ${[...tickets].map(id => `#${id}`).join(', ')} · ${entry.activityText || ''}`).join('\n');
        const tooltip = `v${data.weeks[weekIndex].week}: ${count} ${data.metricLabel}${details ? `\n${details}` : ''}`;
        return `<div style="width:96px;flex-shrink:0;padding:4px;box-sizing:border-box;"><div class="activity-git-cell" data-activity-count="${count}" data-metric="${data.metric}" title="${helpers.escHtml(tooltip)}" style="background:${background};color:${strength >= 55 ? '#fff' : 'var(--text)'};">${count || ''}</div></div>`;
      }).join('');
      const total = weeklyCommits.reduce((sum, commits) => sum + commits.size, 0);
      return `<div data-item-id="${Number(row.item.id)}" data-row-type="${row.type}" style="display:flex;height:38px;width:${chartWidth}px;box-sizing:border-box;border-bottom:1px solid var(--border);">${cells}<div style="width:70px;flex-shrink:0;display:flex;align-items:center;justify-content:center;font-size:.75rem;">${total || '–'}</div></div>`;
    }).join('');
    const listActions = helpers.renderListActions({ allExpanded: epics.length > 0 && epics.every(item => helpers.expandedEpicIds.has(item.id)), showCreate: false, showRefresh: true, refreshHandler: 'commitsTabCache.clear();renderActivityTab()' });
    const listHeader = `<div style="height:42px;display:flex;align-items:center;background:var(--surface2);border-bottom:2px solid var(--border);box-sizing:border-box;font-family:'IBM Plex Mono',monospace;font-size:.64rem;text-transform:uppercase;color:var(--muted);"><div style="width:330px;flex-shrink:0;">${helpers.renderListMainHeader({ listActions, label: 'Ticket', padding: '0 8px', gap: '5px', labelStyle: 'flex:1;min-width:0;' })}</div><span style="width:110px;flex-shrink:0;text-align:center;">State</span><span style="width:105px;flex-shrink:0;text-align:center;">Roadmap</span><span style="width:155px;flex-shrink:0;text-align:center;">Sprint</span></div>`;
    const chartHeader = `<div style="height:42px;display:flex;align-items:center;background:var(--surface2);border-bottom:2px solid var(--border);box-sizing:border-box;font-family:'IBM Plex Mono',monospace;font-size:.68rem;color:var(--muted);">${data.weeks.map(week => `<div style="width:96px;flex-shrink:0;text-align:center;" title="${week.year}">v${week.week}</div>`).join('')}<div style="width:70px;flex-shrink:0;text-align:center;">Totalt</div></div>`;
    let emptyMessage = '';
    if (!data.entryCount) emptyMessage = `Inga ${data.metricLabel} i valt datumintervall.`;
    else if (!data.features.length) emptyMessage = `Inga featurekopplingar: ${data.withoutTicket} ${data.metricLabel} utan Ticket, ${data.unmapped} med Ticket utan feature och ${data.hidden} dolda av epic-filtret.`;
    else if (!rows.length) emptyMessage = helpers.hideInactive ? `Inga features med ${data.metricLabel} under de senaste 14 dagarna. Dölj inaktiva är aktiverat.` : 'Inga synliga epics i den ordinarie hierarkin.';
    return `<style>
      .activity-git-cell{height:30px;border-radius:4px;display:flex;align-items:center;justify-content:center;font-family:'IBM Plex Mono',monospace;font-weight:700;}
      .activity-git-empty{padding:20px 16px;color:var(--muted);font-size:.82rem;}
    </style>${emptyMessage ? `<div class="activity-git-empty" role="status">${helpers.escHtml(emptyMessage)}</div>` : ''}<div class="tl-body" style="min-width:0;"><div style="position:sticky;left:0;z-index:3;flex-shrink:0;width:700px;background:var(--surface);border-right:1px solid var(--border);">${listHeader}<div id="activityListRows">${helpers.renderListRows(rows, features, stories)}</div></div><div style="position:relative;flex-shrink:0;width:${chartWidth}px;">${chartHeader}<div id="activityChartRows">${chartRows}</div></div></div>`;
  }

  global.DevOpsActivityGitTable = Object.freeze({ render });
})(window);