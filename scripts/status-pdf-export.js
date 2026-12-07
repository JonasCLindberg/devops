(function initializeDevOpsStatusPdfExport(global) {
  function defaultDateKey(date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  }

  function totalLabelFor(mode) {
    return mode === 'tickets' ? 'Tickets' : 'Estimates';
  }

  function doneLabelFor(mode) {
    return mode === 'tickets' ? 'Done' : 'Burned';
  }

  function burndownSummary({ totalValue, end, deltas }) {
    const burned = Math.round((deltas || []).reduce((sum, value) => sum + value, 0) * 100) / 100;
    const totalCompleted = Math.max(0, Math.round((totalValue - end) * 100) / 100);
    const donePct = totalValue > 0 ? Math.max(0, Math.min(100, Math.round((totalCompleted / totalValue) * 100))) : 0;
    return { burned, donePct };
  }

  function exportFileName(date = new Date()) {
    return `Status_Export_${date.toISOString().slice(0, 10)}.pdf`;
  }

  function colorForState(state) {
    const normalized = String(state || '').trim().toLowerCase();
    if (normalized === 'in progress' || normalized === 'ready for test') return [36, 99, 235];
    if (normalized === 'ready for deploy to production' || normalized === 'in production' || normalized === 'completed') return [22, 163, 74];
    return [70, 76, 84];
  }

  function laneTitle(laneKey) {
    if (laneKey === 'started') return 'Påbörjade';
    if (laneKey === 'testing') return 'In testing';
    if (laneKey === 'notStarted') return 'Ej påbörjade';
    return 'Klara';
  }

  function drawBurndownChart(doc, series, options = {}, helpers = {}) {
    const dateKey = helpers.dateKey || defaultDateKey;
    if (!doc || !series || !series.length) return;

    const x = Number(options.x || 32);
    const y = Number(options.y || 120);
    const width = Number(options.width || 760);
    const height = Number(options.height || 160);

    const leftPad = 34;
    const rightPad = 36;
    const topPad = 16;
    const bottomPad = 34;

    const innerW = Math.max(1, width - leftPad - rightPad);
    const innerH = Math.max(1, height - topPad - bottomPad);

    const values = series.map(point => Number.isFinite(point?.remaining) ? Number(point.remaining) : 0);
    const maxY = Math.max(1, Number(options.maxY || 0), ...values);
    const dayCount = Math.max(1, series.length);
    const daySlotW = innerW / dayCount;
    const barWidthFactor = series.length > 6 ? 0.56 : 0.62;
    const barWidth = Math.max(2, daySlotW * barWidthFactor);
    const xFor = idx => x + leftPad + (daySlotW * (idx + 0.5));
    const yFor = value => y + topPad + innerH - ((Math.max(0, value) / maxY) * innerH);
    const chartBottomY = y + topPad + innerH;

    const providedDeltas = Array.isArray(options.deltas) ? options.deltas : [];
    const deltas = series.map((point, i) => {
      const provided = providedDeltas[i];
      if (Number.isFinite(provided)) return Math.max(0, Number(provided));
      if (i === 0) return 0;
      return Math.max(0, Math.round((values[i - 1] - values[i]) * 100) / 100);
    });
    const maxDelta = Math.max(1, ...deltas);
    const barMaxH = innerH * 0.4;

    doc.setDrawColor(198, 205, 213);
    doc.setLineWidth(0.6);
    doc.rect(x, y, width, height);

    [0, 0.5, 1].forEach(fraction => {
      const yValue = maxY * fraction;
      const yy = yFor(yValue);
      doc.setDrawColor(225, 229, 235);
      doc.setLineWidth(0.4);
      doc.line(x + leftPad, yy, x + width - rightPad, yy);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(96, 103, 112);
      doc.text(String(Math.round(yValue * 100) / 100), x + leftPad - 4, yy + 3, { align: 'right' });
    });

    [0, 0.5, 1].forEach(fraction => {
      const deltaValue = Math.round(maxDelta * fraction * 100) / 100;
      const yy = chartBottomY - ((deltaValue / maxDelta) * barMaxH);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(22, 120, 58);
      doc.text(String(deltaValue), x + width - rightPad + 4, yy + 3, { align: 'left' });
    });

    for (let i = 0; i < series.length; i++) {
      const delta = deltas[i];
      const cx = xFor(i);
      const barX = cx - (barWidth / 2);
      const barH = Math.max(1, (delta / maxDelta) * barMaxH);
      const barY = chartBottomY - barH;
      if (delta > 0) {
        doc.setFillColor(22, 163, 74);
        doc.setDrawColor(22, 163, 74);
      } else {
        doc.setFillColor(180, 186, 195);
        doc.setDrawColor(180, 186, 195);
      }
      doc.rect(barX, barY, barWidth, barH, 'F');

      const deltaLabel = String(Math.round(delta * 100) / 100);
      const deltaLabelY = Math.max(y + topPad + 7, barY - 2);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(delta > 0 ? 22 : 120, delta > 0 ? 120 : 127, delta > 0 ? 58 : 136);
      doc.text(deltaLabel, cx, deltaLabelY, { align: 'center' });

      const label = dateKey(series[i].date).slice(5);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(96, 103, 112);
      doc.text(label, cx, y + height - 6, { align: 'center' });
    }

    doc.setDrawColor(120, 127, 136);
    doc.setLineWidth(0.7);
    doc.line(x + leftPad, y + topPad, x + leftPad, chartBottomY);
    doc.line(x + leftPad, chartBottomY, x + width - rightPad, chartBottomY);
    doc.setDrawColor(22, 163, 74);
    doc.setLineWidth(0.5);
    doc.line(x + width - rightPad, chartBottomY - barMaxH, x + width - rightPad, chartBottomY);

    doc.setDrawColor(46, 95, 163);
    doc.setLineWidth(1.7);
    for (let i = 1; i < series.length; i++) {
      doc.line(xFor(i - 1), yFor(values[i - 1]), xFor(i), yFor(values[i]));
    }
    const lastX = xFor(series.length - 1);
    const lastY = yFor(values[values.length - 1] || 0);
    doc.setFillColor(46, 95, 163);
    doc.circle(lastX, lastY, 2.1, 'F');

  }

  function drawLaneTable(doc, laneKey, rows, startY) {
    const title = laneTitle(laneKey);
    const safeRows = rows.length ? rows : [{ type: '–', title: 'Inga tickets', status: '–', prio: '–', remaining: '–', original: '–', changedDateText: '–' }];

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(30, 36, 42);
    doc.text(title, 32, startY);

    doc.autoTable({
      startY: startY + 6,
      margin: { left: 32, right: 32 },
      columns: [
        { header: 'Type', dataKey: 'type' },
        { header: 'Titel', dataKey: 'title' },
        { header: 'Status', dataKey: 'status' },
        { header: 'Prio', dataKey: 'prio' },
        { header: 'Remaining', dataKey: 'remaining' },
        { header: 'Original', dataKey: 'original' },
        { header: 'Bytt', dataKey: 'changedDateText' },
      ],
      body: safeRows,
      theme: 'grid',
      rowPageBreak: 'avoid',
      styles: {
        font: 'helvetica',
        fontSize: 8,
        overflow: 'linebreak',
        cellPadding: { top: 3, right: 5, bottom: 3, left: 5 },
      },
      headStyles: {
        fillColor: [240, 240, 240],
        textColor: [40, 40, 40],
        fontStyle: 'bold',
        halign: 'left',
        fontSize: 8,
      },
      columnStyles: {
        type: { cellWidth: 58 },
        title: { cellWidth: 280 },
        status: { cellWidth: 125 },
        prio: { cellWidth: 45 },
        remaining: { cellWidth: 52, halign: 'right' },
        original: { cellWidth: 52, halign: 'right' },
        changedDateText: { cellWidth: 100 },
      },
      didParseCell: data => {
        if (data.section !== 'body') return;
        if (data.column.dataKey !== 'status') return;
        data.cell.styles.textColor = colorForState(data.cell.raw);
      },
    });

    return (doc.lastAutoTable?.finalY || (startY + 16));
  }

  function drawPerFeatureChart(doc, featureData, options = {}) {
    const rows = Array.isArray(featureData?.rows) ? featureData.rows : [];
    const x = Number(options.x || 32);
    let y = Number(options.y || 320);
    const width = Number(options.width || 778);
    const pageBottom = Number(options.pageBottom || 540);
    const titleHeight = 18;
    const rowHeight = 20;
    const rowGap = 8;
    const nameW = 250;
    const metricsW = 124;
    const barX = x + nameW + 12;
    const barW = Math.max(80, width - nameW - metricsW - 28);
    const mode = options.mode === 'tickets' ? 'tickets' : 'estimates';
    const totalLabel = totalLabelFor(mode);
    const doneLabel = doneLabelFor(mode);

    const drawTitle = (titleY, continuation = false) => {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.setTextColor(30, 36, 42);
      doc.text(continuation ? 'Per feature (fortsättning)' : 'Per feature', x, titleY);
    };

    drawTitle(y);

    if (!rows.length) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(120, 127, 136);
      doc.rect(x, y + 8, width, 44);
      doc.text('Ingen feature-data i valt urval.', x + 10, y + 34);
      return y + 60;
    }

    const maxOriginal = Math.max(1, ...rows.map(row => Number(row.original) || 0));
    let chartTop = y + titleHeight;
    let rowsOnPage = 0;

    rows.forEach(row => {
      let yy = chartTop + (rowsOnPage * (rowHeight + rowGap));
      if (yy + rowHeight > pageBottom) {
        doc.addPage();
        y = 44;
        drawTitle(y, true);
        chartTop = y + titleHeight;
        rowsOnPage = 0;
        yy = chartTop;
      }
      const original = Math.max(0, Number(row.original) || 0);
      const burned = Math.max(0, Math.min(original, Number(row.burned) || 0));
      const remaining = Math.max(0, original - burned);
      const totalW = (original / maxOriginal) * barW;
      const burnedW = (burned / maxOriginal) * barW;
      const remainingW = (remaining / maxOriginal) * barW;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(50, 56, 63);
      doc.text(String(row.title || '').slice(0, 52), x, yy + 13);

      if (totalW > 0) {
        doc.setDrawColor(194, 200, 208);
        doc.setLineWidth(0.4);
        doc.roundedRect(barX, yy + 2, totalW, rowHeight - 4, 4, 4, 'S');
      }
      if (burnedW > 0) {
        doc.setFillColor(22, 163, 74);
        doc.setDrawColor(22, 163, 74);
        doc.roundedRect(barX, yy + 2, burnedW, rowHeight - 4, 4, 4, 'F');
      }
      if (remainingW > 0) {
        doc.setFillColor(90, 148, 226);
        doc.setDrawColor(90, 148, 226);
        doc.roundedRect(barX + burnedW, yy + 2, remainingW, rowHeight - 4, 4, 4, 'F');
      }

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.2);
      doc.setTextColor(70, 76, 84);
      doc.text(`${doneLabel} ${burned} / ${totalLabel} ${original}`, x + width - 6, yy + 13, { align: 'right' });
      rowsOnPage++;
    });

    return chartTop + (rowsOnPage * (rowHeight + rowGap));
  }

  // Draws the whole status export (header, summary, burndown, per feature, lane tables) on doc.
  // labels: { sprintLabel, fromText, toText, exportedAt, dateKey }
  function renderDocument(doc, snapshot, labels) {
    const { sprintLabel, fromText, toText, exportedAt } = labels;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(20);
    doc.setTextColor(20, 25, 31);
    doc.text('Status Export', 32, 36);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(85, 92, 100);
    doc.text(`Sprint: ${sprintLabel}`, 32, 54);
    doc.text(`Intervall: ${fromText} -> ${toText}`, 32, 68);
    doc.text(`Exporterad: ${exportedAt}`, 32, 82);

    const totalTickets = snapshot.laneRows.started.length + snapshot.laneRows.testing.length + snapshot.laneRows.done.length + snapshot.laneRows.notStarted.length;
    const summary = [
      `Tickets ${totalTickets}`,
      `${snapshot.burndown.totalLabel} ${snapshot.burndown.totalValue}`,
      `Start ${snapshot.burndown.start}`,
      `Nu ${snapshot.burndown.end}`,
      `${doneLabelFor(snapshot.burndown.mode)} ${snapshot.burndown.burned}`,
      `Klart ${snapshot.burndown.donePct}%`,
    ].join('   |   ');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(36, 44, 52);
    doc.text(summary, 32, 100);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(30, 36, 42);
    doc.text('Work Burndown', 32, 122);

    if (snapshot.hasActiveFilter && snapshot.burndown.series.length) {
      drawBurndownChart(doc, snapshot.burndown.series, {
        x: 32,
        y: 130,
        width: 778,
        height: 170,
        maxY: snapshot.burndown.start,
        deltas: snapshot.burndown.deltas,
      }, { dateKey: labels.dateKey });
    } else {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.setTextColor(120, 127, 136);
      doc.rect(32, 130, 778, 170);
      doc.text('Ingen burndown-data: aktivera sprintfilter eller epicfilter och välj intervall.', 40, 150);
    }

    let y = 320;
    y = drawPerFeatureChart(doc, snapshot.feature, {
      x: 32,
      y,
      width: 778,
      maxRows: 10,
      mode: snapshot.burndown.mode,
    }) + 18;

    if (y > 500) {
      doc.addPage();
      y = 44;
    }

    y = drawLaneTable(doc, 'started', snapshot.laneRows.started, y) + 20;

    if (y > 500) {
      doc.addPage();
      y = 44;
    }
    y = drawLaneTable(doc, 'testing', snapshot.laneRows.testing, y) + 20;

    if (y > 500) {
      doc.addPage();
      y = 44;
    }
    y = drawLaneTable(doc, 'done', snapshot.laneRows.done, y) + 20;

    if (y > 500) {
      doc.addPage();
      y = 44;
    }
    drawLaneTable(doc, 'notStarted', snapshot.laneRows.notStarted, y);
  }

  global.DevOpsStatusPdfExport = Object.freeze({
    totalLabelFor,
    doneLabelFor,
    burndownSummary,
    exportFileName,
    colorForState,
    laneTitle,
    drawBurndownChart,
    drawLaneTable,
    drawPerFeatureChart,
    renderDocument,
  });
})(window);
