(function initializeDevOpsStatusFlowCharts(global) {
  function cfdSvg(series, seriesDefs, escHtml) {
    if (!Array.isArray(series) || !series.length) return '';
    const width = 920;
    const height = 280;
    const padL = 44;
    const padR = 18;
    const padT = 14;
    const padB = 40;
    const innerW = width - padL - padR;
    const innerH = height - padT - padB;
    const maxY = Math.max(1, ...series.map(point => Number(point.total) || 0), 1);
    const xFor = index => padL + ((series.length === 1 ? 0 : (index / (series.length - 1))) * innerW);
    const yFor = value => padT + innerH - ((Math.max(0, value) / maxY) * innerH);
    const grid = [0, 0.25, 0.5, 0.75, 1].map(frac => {
      const value = Math.round(maxY * frac * 100) / 100;
      const y = yFor(value);
      return `<line x1="${padL}" y1="${y.toFixed(2)}" x2="${(width - padR).toFixed(2)}" y2="${y.toFixed(2)}" stroke="color-mix(in srgb, var(--muted) 22%, transparent)" stroke-dasharray="3 3"></line>
        <text x="${(padL - 6).toFixed(2)}" y="${(y + 4).toFixed(2)}" text-anchor="end" fill="var(--muted)" font-size="10" font-family="var(--font-mono)">${escHtml(String(value))}</text>`;
    }).join('');
    const flowSeries = Array.isArray(seriesDefs) ? seriesDefs : [];
    const areaHtml = flowSeries.map((seriesDef, seriesIndex) => {
      const top = [];
      const bottom = [];
      series.forEach((point, index) => {
        let lower = 0;
        for (let previous = 0; previous < seriesIndex; previous += 1) lower += Number(point?.counts?.[flowSeries[previous].key] || 0);
        const upper = lower + Number(point?.counts?.[seriesDef.key] || 0);
        top.push(`${xFor(index).toFixed(2)} ${yFor(upper).toFixed(2)}`);
        bottom.unshift(`${xFor(index).toFixed(2)} ${yFor(lower).toFixed(2)}`);
      });
      return `<path d="M ${top.join(' L ')} L ${bottom.join(' L ')} Z" fill="${seriesDef.color}" fill-opacity="0.72" stroke="${seriesDef.color}" stroke-width="1"></path>`;
    }).join('');
    const labels = series.map((point, index) => {
      const step = Math.max(1, Math.ceil(series.length / 8));
      if (index !== 0 && index !== series.length - 1 && index % step !== 0) return '';
      return `<text x="${xFor(index).toFixed(2)}" y="${(height - 10).toFixed(2)}" text-anchor="middle" fill="var(--muted)" font-size="9" font-family="var(--font-mono)">${escHtml(point.dayKey.slice(5))}</text>`;
    }).join('');
    return `<svg viewBox="0 0 ${width} ${height}" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Kumulativt flödesdiagram">
      <rect x="0" y="0" width="${width}" height="${height}" fill="transparent"></rect>
      ${grid}${areaHtml}
      <line x1="${padL}" y1="${(height - padB).toFixed(2)}" x2="${(width - padR).toFixed(2)}" y2="${(height - padB).toFixed(2)}" stroke="color-mix(in srgb, var(--muted) 40%, transparent)"></line>
      <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${(height - padB).toFixed(2)}" stroke="color-mix(in srgb, var(--muted) 40%, transparent)"></line>
      ${labels}
    </svg>`;
  }

  function ticketSvg(flowData, escHtml) {
    const rows = Array.isArray(flowData?.visibleRows) ? flowData.visibleRows : [];
    if (!rows.length) return '';
    const width = 920;
    const rowHeight = 24;
    const rowGap = 10;
    const padLeft = 120;
    const padRight = 24;
    const padTop = 8;
    const padBottom = 18;
    const innerWidth = width - padLeft - padRight;
    const height = padTop + padBottom + (rows.length * (rowHeight + rowGap));
    const maxTotal = Math.max(1, Number(flowData?.maxTotal || 0), ...rows.map(row => Number(row.total) || 0));
    const flowSeries = Array.isArray(flowData?.seriesDefs) ? flowData.seriesDefs : [];
    const tickHtml = [0, 0.25, 0.5, 0.75, 1].map(frac => {
      const value = Math.round(maxTotal * frac * 100) / 100;
      const x = padLeft + (innerWidth * frac);
      return `<line x1="${x.toFixed(2)}" y1="${padTop - 4}" x2="${x.toFixed(2)}" y2="${(height - padBottom).toFixed(2)}" stroke="color-mix(in srgb, var(--muted) 16%, transparent)"></line>
        <text x="${x.toFixed(2)}" y="${(height - 4).toFixed(2)}" text-anchor="middle" fill="var(--muted)" font-size="9" font-family="var(--font-mono)">${escHtml(String(value))}</text>`;
    }).join('');
    const rowHtml = rows.map((row, rowIndex) => {
      const y = padTop + (rowIndex * (rowHeight + rowGap));
      let cursorX = padLeft;
      const segments = flowSeries.map(entry => {
        const value = Number(row.counts?.[entry.key] || 0);
        if (!value) return '';
        const segmentWidth = Math.max(2, (value / maxTotal) * innerWidth);
        const tooltip = escHtml(`#${row.id} ${row.title}`);
        const segment = `<rect x="${cursorX.toFixed(2)}" y="${y.toFixed(2)}" width="${segmentWidth.toFixed(2)}" height="${rowHeight}" fill="${entry.color}" rx="4" data-status-flow-tooltip="${tooltip}"></rect>` +
          (segmentWidth >= 26 ? `<text x="${(cursorX + (segmentWidth / 2)).toFixed(2)}" y="${(y + 15).toFixed(2)}" text-anchor="middle" fill="${entry.labelColor || 'var(--chart-label-ink)'}" font-size="9" font-family="var(--font-mono)" pointer-events="none">${escHtml(String(value))}</text>` : '');
        cursorX += segmentWidth;
        return segment;
      }).join('');
      return `<g><text x="${(padLeft - 8).toFixed(2)}" y="${(y + 15).toFixed(2)}" text-anchor="end" fill="var(--text)" font-size="10" font-family="var(--font-mono)" data-status-flow-tooltip="${escHtml(`#${row.id} ${row.title}`)}">${escHtml(`#${row.id}`)}</text>${segments}</g>`;
    }).join('');
    return `<svg viewBox="0 0 ${width} ${height}" width="100%" height="${height}" preserveAspectRatio="xMinYMin meet" role="img" aria-label="Dagar per state per ticket">
      <rect x="0" y="0" width="${width}" height="${height}" fill="transparent"></rect>${tickHtml}${rowHtml}
    </svg>`;
  }

  function agingSvg(agingData, escHtml) {
    const rows = Array.isArray(agingData?.rows) ? agingData.rows : [];
    const flowSeries = Array.isArray(agingData?.seriesDefs) ? agingData.seriesDefs : [];
    if (!rows.length || !flowSeries.length) return '';
    const width = 920;
    const height = 280;
    const padLeft = 46;
    const padRight = 18;
    const padTop = 14;
    const padBottom = 52;
    const innerWidth = width - padLeft - padRight;
    const innerHeight = height - padTop - padBottom;
    const maxY = Math.max(1, ...rows.map(row => Number(row.ageDays) || 0), Number(agingData?.percentile85 || 0));
    const xStep = flowSeries.length > 1 ? innerWidth / (flowSeries.length - 1) : 0;
    const xForState = state => padLeft + (Math.max(0, flowSeries.findIndex(entry => entry.key === state)) * xStep);
    const yFor = value => padTop + innerHeight - ((Math.max(0, value) / maxY) * innerHeight);
    const yTicks = [0, 0.25, 0.5, 0.75, 1].map(frac => {
      const value = Math.round(maxY * frac * 100) / 100;
      const y = yFor(value);
      return `<line x1="${padLeft}" y1="${y.toFixed(2)}" x2="${(width - padRight).toFixed(2)}" y2="${y.toFixed(2)}" stroke="color-mix(in srgb, var(--muted) 22%, transparent)" stroke-dasharray="3 3"></line>
        <text x="${(padLeft - 6).toFixed(2)}" y="${(y + 4).toFixed(2)}" text-anchor="end" fill="var(--muted)" font-size="10" font-family="var(--font-mono)">${escHtml(String(value))}</text>`;
    }).join('');
    const xTicks = flowSeries.map(entry => {
      const x = xForState(entry.key);
      return `<line x1="${x.toFixed(2)}" y1="${padTop}" x2="${x.toFixed(2)}" y2="${(height - padBottom).toFixed(2)}" stroke="color-mix(in srgb, var(--muted) 12%, transparent)"></line>
        <text x="${x.toFixed(2)}" y="${(height - 14).toFixed(2)}" text-anchor="middle" fill="var(--muted)" font-size="9" font-family="var(--font-mono)">${escHtml(entry.label)}</text>`;
    }).join('');
    const percentile85 = Number(agingData?.percentile85 || 0);
    const percentileLine = percentile85 > 0
      ? `<line x1="${padLeft}" y1="${yFor(percentile85).toFixed(2)}" x2="${(width - padRight).toFixed(2)}" y2="${yFor(percentile85).toFixed(2)}" stroke="color-mix(in srgb, var(--muted) 70%, transparent)" stroke-dasharray="6 4"></line><text x="${(width - padRight - 4).toFixed(2)}" y="${(yFor(percentile85) - 6).toFixed(2)}" text-anchor="end" fill="var(--muted)" font-size="9" font-family="var(--font-mono)">P85 ${escHtml(String(percentile85))} d</text>`
      : '';
    const points = rows.map((row, index) => {
      const x = xForState(row.state) + (((index % 5) - 2) * 5);
      const y = yFor(row.ageDays);
      return `<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="5.2" fill="${row.color}" stroke="color-mix(in srgb, var(--surface) 90%, transparent)" stroke-width="1.4" data-status-flow-tooltip="${escHtml(`#${row.id} ${row.title}`)}"></circle>`;
    }).join('');
    return `<svg viewBox="0 0 ${width} ${height}" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Åldrande per state">
      <rect x="0" y="0" width="${width}" height="${height}" fill="transparent"></rect>${yTicks}${xTicks}${percentileLine}
      <line x1="${padLeft}" y1="${(height - padBottom).toFixed(2)}" x2="${(width - padRight).toFixed(2)}" y2="${(height - padBottom).toFixed(2)}" stroke="color-mix(in srgb, var(--muted) 40%, transparent)"></line>
      <line x1="${padLeft}" y1="${padTop}" x2="${padLeft}" y2="${(height - padBottom).toFixed(2)}" stroke="color-mix(in srgb, var(--muted) 40%, transparent)"></line>${points}
    </svg>`;
  }

  function completedCycleSvg(cycleData, escHtml, dateKey) {
    const rows = Array.isArray(cycleData?.rows) ? cycleData.rows : [];
    if (!rows.length) return '';
    const width = 920;
    const height = 280;
    const padLeft = 46;
    const padRight = 18;
    const padTop = 14;
    const padBottom = 44;
    const innerWidth = width - padLeft - padRight;
    const innerHeight = height - padTop - padBottom;
    const minTs = rows[0].doneDate.getTime();
    const maxTs = rows[rows.length - 1].doneDate.getTime();
    const maxY = Math.max(1, ...rows.map(row => Number(row.cycleDays) || 0), Number(cycleData?.percentile85 || 0), Number(cycleData?.average || 0));
    const xFor = timestamp => padLeft + ((maxTs === minTs ? 0.5 : ((timestamp - minTs) / Math.max(1, maxTs - minTs))) * innerWidth);
    const yFor = value => padTop + innerHeight - ((Math.max(0, value) / maxY) * innerHeight);
    const yTicks = [0, 0.25, 0.5, 0.75, 1].map(frac => {
      const value = Math.round(maxY * frac * 100) / 100;
      const y = yFor(value);
      return `<line x1="${padLeft}" y1="${y.toFixed(2)}" x2="${(width - padRight).toFixed(2)}" y2="${y.toFixed(2)}" stroke="color-mix(in srgb, var(--muted) 22%, transparent)" stroke-dasharray="3 3"></line>
        <text x="${(padLeft - 6).toFixed(2)}" y="${(y + 4).toFixed(2)}" text-anchor="end" fill="var(--muted)" font-size="10" font-family="var(--font-mono)">${escHtml(String(value))}</text>`;
    }).join('');
    const xTicks = rows.map((row, index) => {
      const step = Math.max(1, Math.ceil(rows.length / 6));
      if (index !== 0 && index !== rows.length - 1 && index % step !== 0) return '';
      const x = xFor(row.doneDate.getTime());
      const label = dateKey(row.doneDate).slice(5);
      return `<line x1="${x.toFixed(2)}" y1="${padTop}" x2="${x.toFixed(2)}" y2="${(height - padBottom).toFixed(2)}" stroke="color-mix(in srgb, var(--muted) 12%, transparent)"></line>
        <text x="${x.toFixed(2)}" y="${(height - 10).toFixed(2)}" text-anchor="middle" fill="var(--muted)" font-size="9" font-family="var(--font-mono)">${escHtml(label)}</text>`;
    }).join('');
    const percentile85 = Number(cycleData?.percentile85 || 0);
    const average = Number(cycleData?.average || 0);
    const referenceLines = [
      average > 0 ? `<line x1="${padLeft}" y1="${yFor(average).toFixed(2)}" x2="${(width - padRight).toFixed(2)}" y2="${yFor(average).toFixed(2)}" stroke="color-mix(in srgb, var(--muted) 60%, transparent)"></line><text x="${(width - padRight - 4).toFixed(2)}" y="${(yFor(average) - 6).toFixed(2)}" text-anchor="end" fill="var(--muted)" font-size="9" font-family="var(--font-mono)">Snitt ${escHtml(String(average))} d</text>` : '',
      percentile85 > 0 ? `<line x1="${padLeft}" y1="${yFor(percentile85).toFixed(2)}" x2="${(width - padRight).toFixed(2)}" y2="${yFor(percentile85).toFixed(2)}" stroke="color-mix(in srgb, var(--muted) 80%, transparent)" stroke-dasharray="6 4"></line><text x="${(width - padRight - 4).toFixed(2)}" y="${(yFor(percentile85) - 18).toFixed(2)}" text-anchor="end" fill="var(--muted)" font-size="9" font-family="var(--font-mono)">P85 ${escHtml(String(percentile85))} d</text>` : '',
    ].join('');
    const points = rows.map((row, index) => {
      const x = xFor(row.doneDate.getTime()) + (((index % 5) - 2) * 3);
      const y = yFor(row.cycleDays);
      const tooltip = escHtml(`#${row.id} ${row.title} | avslutad ${dateKey(row.doneDate)} | cykeltid ${row.cycleDays} dagar`);
      return `<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="5.2" fill="${row.color}" stroke="color-mix(in srgb, var(--surface) 90%, transparent)" stroke-width="1.4" data-status-flow-tooltip="${tooltip}"></circle>`;
    }).join('');
    return `<svg viewBox="0 0 ${width} ${height}" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Cykeltid över tid">
      <rect x="0" y="0" width="${width}" height="${height}" fill="transparent"></rect>${yTicks}${xTicks}${referenceLines}
      <line x1="${padLeft}" y1="${(height - padBottom).toFixed(2)}" x2="${(width - padRight).toFixed(2)}" y2="${(height - padBottom).toFixed(2)}" stroke="color-mix(in srgb, var(--muted) 40%, transparent)"></line>
      <line x1="${padLeft}" y1="${padTop}" x2="${padLeft}" y2="${(height - padBottom).toFixed(2)}" stroke="color-mix(in srgb, var(--muted) 40%, transparent)"></line>${points}
    </svg>`;
  }

  global.DevOpsStatusFlowCharts = Object.freeze({ cfdSvg, ticketSvg, agingSvg, completedCycleSvg });
})(window);