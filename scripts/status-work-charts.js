(function initializeDevOpsStatusWorkCharts(global) {
  function burndownDebugHtml(debugRows, escHtml) {
    if (!Array.isArray(debugRows) || !debugRows.length) return '';
    const rowsHtml = debugRows.map(row => {
      const itemsHtml = row.contributors.length
        ? row.contributors.map(item => `<div style="font-family:'IBM Plex Mono',monospace;font-size:0.72rem;color:var(--muted);margin-top:2px;">#${item.itemId} ${escHtml(item.title)} | burn ${item.burn} | prev ${item.prev} -> now ${item.curr}</div>`).join('')
        : '<div style="font-family:\'IBM Plex Mono\',monospace;font-size:0.72rem;color:var(--muted);margin-top:2px;">-</div>';
      return `<div style="border-top:1px dashed rgba(125,133,144,.25);padding:6px 0;">
        <div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap;">
          <span style="font-family:'IBM Plex Mono',monospace;font-size:0.78rem;color:var(--text);min-width:72px;">${row.dayKey.slice(5)}</span>
          <span style="font-family:'IBM Plex Mono',monospace;font-size:0.78rem;color:var(--accent2);">bar/netto ${row.delta}</span>
          <span style="font-family:'IBM Plex Mono',monospace;font-size:0.78rem;color:#16a34a;">gross burn ${row.grossBurn}</span>
        </div>${itemsHtml}
      </div>`;
    }).join('');
    return `<div class="status-burndown-debug"><details><summary style="cursor:pointer;font-family:'IBM Plex Mono',monospace;font-size:0.78rem;color:var(--muted);">Burndown per dag (netto vs gross burn)</summary><div class="status-burndown-debug-body">${rowsHtml}</div></details></div>`;
  }

  function burndownSvg(series, options, escHtml, dateKey) {
    if (!series.length) return '';
    const width = 900;
    const height = 220;
    const padLeft = 44;
    const padRight = 44;
    const padTop = 12;
    const padBottom = 50;
    const innerWidth = width - padLeft - padRight;
    const innerHeight = height - padTop - padBottom;
    const values = series.map(point => Number.isFinite(point.remaining) ? point.remaining : 0);
    const forcedMaxY = Number.isFinite(options.maxY) ? Number(options.maxY) : 0;
    const maxY = Math.max(1, forcedMaxY, ...values);
    const daySlotWidth = innerWidth / Math.max(1, series.length);
    const barWidthFactor = series.length > 6 ? 0.56 : 0.62;
    const barWidth = Math.max(2, daySlotWidth * barWidthFactor);
    const xFor = index => padLeft + (daySlotWidth * (index + 0.5));
    const yFor = value => padTop + innerHeight - ((Math.max(0, value) / maxY) * innerHeight);
    const providedDeltas = Array.isArray(options.deltas) ? options.deltas : [];
    const deltas = series.map((point, index) => {
      const provided = providedDeltas[index];
      if (Number.isFinite(provided)) return Math.max(0, Number(provided));
      if (index === 0) return 0;
      return Math.max(0, Math.round((values[index - 1] - values[index]) * 100) / 100);
    });
    const maxDelta = Math.max(1, ...deltas);
    const barMaxHeight = innerHeight * 0.38;
    const baselineY = padTop + innerHeight;
    const yBar = delta => baselineY - ((Math.max(0, delta) / maxDelta) * barMaxHeight);
    const labelStep = Math.max(1, Math.ceil(34 / Math.max(daySlotWidth, 1)));
    let barsHtml = '';
    let barLabelsHtml = '';
    let barValueLabelsHtml = '';
    series.forEach((point, index) => {
      const delta = deltas[index];
      const centerX = xFor(index);
      const barX = centerX - (barWidth / 2);
      const barHeight = Math.max(1, baselineY - yBar(delta));
      const y = baselineY - barHeight;
      const label = dateKey(point.date).slice(5);
      const deltaLabel = (Math.round(delta * 100) / 100).toString();
      const deltaLabelY = Math.max(padTop + 9, y - 3);
      const fill = delta > 0 ? 'rgb(22,163,74)' : 'rgba(125,133,144,.18)';
      const showLabel = index === 0 || index === series.length - 1 || (index % labelStep) === 0;
      barsHtml += `<rect x="${barX.toFixed(2)}" y="${y.toFixed(2)}" width="${barWidth.toFixed(2)}" height="${barHeight.toFixed(2)}" fill="${fill}" rx="2"></rect>`;
      barValueLabelsHtml += `<text x="${centerX.toFixed(2)}" y="${deltaLabelY.toFixed(2)}" text-anchor="middle" fill="${delta > 0 ? 'rgb(22,163,74)' : 'var(--muted)'}" font-size="9" font-family="IBM Plex Mono,monospace">${escHtml(deltaLabel)}</text>`;
      if (showLabel) barLabelsHtml += `<text x="${centerX.toFixed(2)}" y="${(height - 8).toFixed(2)}" text-anchor="middle" fill="var(--muted)" font-size="9" font-family="IBM Plex Mono,monospace">${escHtml(label)}</text>`;
    });
    const actualPath = series.map((point, index) => `${index === 0 ? 'M' : 'L'}${xFor(index).toFixed(2)} ${yFor(point.remaining).toFixed(2)}`).join(' ');
    const yTicks = [0, 0.5, 1].map(fraction => {
      const value = maxY * fraction;
      const y = yFor(value);
      return `<line x1="${padLeft}" y1="${y.toFixed(2)}" x2="${(width - padRight).toFixed(2)}" y2="${y.toFixed(2)}" stroke="rgba(125,133,144,.22)" stroke-dasharray="3 3"></line><text x="${(padLeft - 6).toFixed(2)}" y="${(y + 4).toFixed(2)}" text-anchor="end" fill="var(--muted)" font-size="10" font-family="IBM Plex Mono,monospace">${(Math.round(value * 100) / 100).toString()}</text>`;
    }).join('');
    const deltaAxisTicks = [0, 0.5, 1].map(fraction => {
      const value = Math.round(maxDelta * fraction * 100) / 100;
      const y = baselineY - ((value / maxDelta) * barMaxHeight);
      return `<text x="${(width - padRight + 6).toFixed(2)}" y="${(y + 4).toFixed(2)}" text-anchor="start" fill="rgba(22,163,74,.8)" font-size="9" font-family="IBM Plex Mono,monospace">${value.toString()}</text>`;
    }).join('');
    return `<svg viewBox="0 0 ${width} ${height}" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Burndown chart">
      <defs><clipPath id="burndownClip"><rect x="${padLeft}" y="${padTop}" width="${innerWidth}" height="${innerHeight + padBottom - padTop}"></rect></clipPath></defs>
      <rect x="0" y="0" width="${width}" height="${height}" fill="transparent"></rect><g clip-path="url(#burndownClip)">${barsHtml}</g>
      ${barValueLabelsHtml}${barLabelsHtml}${yTicks}${deltaAxisTicks}
      <line x1="${padLeft}" y1="${(height - padBottom).toFixed(2)}" x2="${(width - padRight).toFixed(2)}" y2="${(height - padBottom).toFixed(2)}" stroke="rgba(125,133,144,.4)"></line>
      <line x1="${padLeft}" y1="${padTop}" x2="${padLeft}" y2="${(height - padBottom).toFixed(2)}" stroke="rgba(125,133,144,.4)"></line>
      <line x1="${(width - padRight).toFixed(2)}" y1="${padTop}" x2="${(width - padRight).toFixed(2)}" y2="${(height - padBottom).toFixed(2)}" stroke="rgba(22,163,74,.2)"></line>
      <path d="${actualPath}" fill="none" stroke="var(--accent2)" stroke-width="2.2"></path>
      <circle cx="${xFor(series.length - 1).toFixed(2)}" cy="${yFor(values[values.length - 1] || 0).toFixed(2)}" r="3.2" fill="var(--accent2)"></circle>
    </svg>`;
  }

  function featureRowsHtml(featureData, mode, helpers) {
    const maxOriginal = featureData.maxOriginal;
    return featureData.rows.map(row => {
      const burnPercent = Math.max(0, Math.min(100, (row.burned / maxOriginal) * 100));
      const remainPercent = Math.max(0, Math.min(100 - burnPercent, ((row.original - row.burned) / maxOriginal) * 100));
      const hasBurn = burnPercent > 0.01;
      const hasRemain = remainPercent > 0.01;
      const burnedRadius = hasRemain ? '999px 0 0 999px' : '999px';
      const remainingRadius = hasBurn ? '0 999px 999px 0' : '999px';
      return `<div class="status-feature-row">
        <div class="status-feature-name" title="${helpers.escHtml(row.title)}">${helpers.escHtml(row.title)}</div>
        <div class="status-feature-bar" title="${helpers.totalLabel(mode)} ${row.original} / ${helpers.doneLabel(mode)} ${row.burned}">
          ${hasBurn ? `<div class="status-feature-bar-burned" style="width:${burnPercent.toFixed(2)}%;border-radius:${burnedRadius};"></div>` : ''}
          ${hasRemain ? `<div class="status-feature-bar-remaining" style="width:${remainPercent.toFixed(2)}%;border-radius:${remainingRadius};"></div>` : ''}
        </div>
        <div class="status-feature-metrics">${helpers.doneLabel(mode)} <strong>${helpers.escHtml(String(row.burned))}</strong> / ${helpers.totalLabel(mode)} <strong>${helpers.escHtml(String(row.original))}</strong></div>
      </div>`;
    }).join('');
  }

  global.DevOpsStatusWorkCharts = Object.freeze({ burndownDebugHtml, burndownSvg, featureRowsHtml });
})(window);