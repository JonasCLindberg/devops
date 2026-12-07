(function initializeDevOpsGitStatsOverviewView(global) {
  function render(model, escHtml) {
    const { weeks, weeklyCommitCounts, weeklyPullRequestCounts, weeklyPeak, unit, buckets, total, totalPullRequests, peak, activePeriods } = model;
    const weeklySummary = `<div style="padding:0 0 16px;border-bottom:1px solid var(--border);margin-bottom:16px;">
      <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap;font-size:.78rem;font-weight:600;color:var(--text);margin-bottom:10px;">Veckovis aktivitet <span style="font-size:.72rem;color:var(--muted);font-weight:400;">${weeklyCommitCounts.reduce((sum, count) => sum + count, 0)} commits · ${weeklyPullRequestCounts.reduce((sum, count) => sum + count, 0)} PRs</span><span style="display:flex;align-items:center;gap:5px;font-size:.7rem;font-weight:400;color:var(--muted);"><i style="width:9px;height:9px;border-radius:2px;background:var(--accent2);"></i>Commits<i style="width:9px;height:9px;border-radius:2px;background:var(--success);margin-left:6px;"></i>PRs</span></div>
      <div style="display:flex;align-items:flex-end;gap:6px;overflow-x:auto;padding-bottom:2px;">
        ${weeks.map((week, index) => {
          const commitCount = weeklyCommitCounts[index];
          const prCount = weeklyPullRequestCounts[index];
          const commitFill = commitCount ? Math.max(4, Math.round((commitCount / weeklyPeak) * 56)) : 0;
          const prFill = prCount ? Math.max(4, Math.round((prCount / weeklyPeak) * 56)) : 0;
          return `<div title="v${week.week}: ${commitCount} commits, ${prCount} PRs" style="min-width:76px;flex:1;display:flex;flex-direction:column;align-items:center;gap:5px;"><span style="font-family:'IBM Plex Mono',monospace;font-size:.7rem;font-weight:600;color:var(--text);">${commitCount} / ${prCount}</span><div style="width:100%;display:flex;flex-direction:column;gap:2px;"><div style="width:${commitFill}%;height:5px;background:var(--accent2);border-radius:4px;"></div><div style="width:${prFill}%;height:5px;background:var(--success);border-radius:4px;"></div></div><span style="font-size:.68rem;color:var(--muted);">v${week.week}</span></div>`;
        }).join('')}
      </div>
    </div>`;
    const width = 1100;
    const height = 300;
    const padding = { top: 24, right: 28, bottom: 44, left: 44 };
    const plotWidth = width - padding.left - padding.right;
    const plotHeight = height - padding.top - padding.bottom;
    const maxY = Math.max(1, Math.ceil(peak / 5) * 5);
    const points = buckets.map((bucket, index) => {
      const x = buckets.length <= 1 ? padding.left + plotWidth / 2 : padding.left + index / (buckets.length - 1) * plotWidth;
      const y = padding.top + plotHeight - bucket.count / maxY * plotHeight;
      const pullRequestY = padding.top + plotHeight - bucket.pullRequestCount / maxY * plotHeight;
      return { ...bucket, x, y, pullRequestY };
    });
    const polylinePoints = points.map(point => `${point.x},${point.y}`).join(' ');
    const areaPath = points.length
      ? `M ${points[0].x} ${padding.top + plotHeight} L ${points.map(point => `${point.x} ${point.y}`).join(' L ')} L ${points[points.length - 1].x} ${padding.top + plotHeight} Z`
      : '';
    const gridLines = Array.from({ length: 5 }, (_, index) => {
      const value = Math.round(maxY * index / 4);
      const y = padding.top + plotHeight - value / maxY * plotHeight;
      return `<g><line x1="${padding.left}" y1="${y}" x2="${width - padding.right}" y2="${y}" stroke="var(--border)" stroke-width="1"/><text x="${padding.left - 10}" y="${y + 4}" text-anchor="end" fill="var(--muted)" font-size="12">${value}</text></g>`;
    }).join('');
    const labelStep = Math.max(1, Math.ceil(points.length / 8));
    const labels = points.map((point, index) => {
      if (index % labelStep !== 0 && index !== points.length - 1) return '';
      const label = unit === 'day'
        ? point.date.toLocaleDateString('sv-SE', { day: '2-digit', month: 'short' })
        : unit === 'week'
          ? point.date.toLocaleDateString('sv-SE', { day: '2-digit', month: 'short' })
          : point.date.toLocaleDateString('sv-SE', { month: 'short', year: '2-digit' });
      return `<text x="${point.x}" y="${height - 12}" text-anchor="middle" fill="var(--muted)" font-size="11">${escHtml(label)}</text>`;
    }).join('');
    const dots = points.map(point => `<circle cx="${point.x}" cy="${point.y}" r="${point.count ? 3.5 : 2}" fill="var(--accent2)"><title>${escHtml(point.date.toLocaleDateString('sv-SE'))}: ${point.count} commits</title></circle>`).join('');
    const pullRequestPoints = points.map(point => `${point.x},${point.pullRequestY}`).join(' ');
    const pullRequestDots = points.map(point => `<circle cx="${point.x}" cy="${point.pullRequestY}" r="${point.pullRequestCount ? 3.5 : 2}" fill="var(--success)"><title>${escHtml(point.date.toLocaleDateString('sv-SE'))}: ${point.pullRequestCount} PRs</title></circle>`).join('');
    const unitLabel = unit === 'day' ? 'per dag' : unit === 'week' ? 'per vecka' : 'per månad';
    return `<div style="max-width:1180px;margin:12px auto;padding:16px;border:1px solid var(--border);border-radius:8px;background:var(--surface);">
      <div style="display:flex;align-items:baseline;gap:24px;flex-wrap:wrap;margin-bottom:12px;">
        <strong style="font-size:.92rem;color:var(--text);">Commits och PRs ${unitLabel}</strong>
        <span style="font-size:.78rem;color:var(--muted);">Totalt <strong style="color:var(--text);">${total}</strong></span>
        <span style="font-size:.78rem;color:var(--muted);">PRs <strong style="color:var(--text);">${totalPullRequests}</strong></span>
        <span style="font-size:.78rem;color:var(--muted);">Topp <strong style="color:var(--text);">${peak}</strong></span>
        <span style="font-size:.78rem;color:var(--muted);">Aktiva perioder <strong style="color:var(--text);">${activePeriods}/${buckets.length}</strong></span>
      </div>
      ${weeklySummary}
      <svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Commits och PRs ${unitLabel}" style="display:block;width:100%;height:auto;min-height:220px;">
        ${gridLines}
        ${areaPath ? `<path d="${areaPath}" fill="color-mix(in srgb,var(--accent2) 14%,transparent)"/>` : ''}
        ${polylinePoints ? `<polyline points="${polylinePoints}" fill="none" stroke="var(--accent2)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>` : ''}
        ${pullRequestPoints ? `<polyline points="${pullRequestPoints}" fill="none" stroke="var(--success)" stroke-width="2.5" stroke-dasharray="6 4" stroke-linecap="round" stroke-linejoin="round"/>` : ''}
        ${dots}${pullRequestDots}${labels}
      </svg>
    </div>`;
  }

  global.DevOpsGitStatsOverviewView = Object.freeze({ render });
})(window);