(function initializeDevOpsActivityHeatmap(global) {
  function renderCells(row, events, weeklyCompletion, weeks, helpers) {
    const ROW_H = 38;
    const WEEK_W = 86;
    const columnBase = 'flex-shrink:0;box-sizing:border-box;border-right:1px solid rgba(125,133,144,.08);';
    const color = row.type === 'epic' ? helpers.epicColor : helpers.featureColor;
    return weeks.map(week => {
      const weekEvents = events.filter(event => event.ts >= week.startTs && event.ts < week.endTs);
      const count = weekEvents.filter(event => event.isQualifying).length;
      const completion = weeklyCompletion[weeks.indexOf(week)] || { total: 0, done: 0, percent: 0 };
      const strength = count >= 6 ? 82 : count >= 3 ? 55 : count > 0 ? 28 : 0;
      const background = strength
        ? `color-mix(in srgb, ${color} ${strength}%, var(--surface))`
        : 'var(--surface2)';
      const titleParts = [`${count} statusbyten`];
      if (count > 0 && completion.total) titleParts.push(`${completion.done}/${completion.total} tickets klara (${completion.percent}%)`);
      const allDone = completion.total > 0 && completion.done === completion.total;
      const progressText = count > 0 && completion.total ? (allDone ? '✓' : `${completion.percent}%`) : '';
      const textColor = strength >= 55 ? '#fff' : color;
      return `<div title="${helpers.escHtml(titleParts.join(' · '))}" style="${columnBase}width:${WEEK_W - 3}px;height:${ROW_H - 5}px;margin:2.5px 1.5px;border:0;border-radius:5px;background:${background};display:flex;align-items:center;justify-content:center;position:relative;">
        <span style="color:${textColor};font-size:.68rem;font-weight:700;line-height:1;">${progressText}</span>
      </div>`;
    }).join('');
  }

  global.DevOpsActivityHeatmap = Object.freeze({ renderCells });
})(window);