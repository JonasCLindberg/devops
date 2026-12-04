(function initializeDevOpsEpicAnalysisView(global) {
  function renderPills(items, formatter, escHtml, emptyText = 'Inga träffar') {
    if (!items.length) return `<div class="epic-analysis-empty">${escHtml(emptyText)}</div>`;
    return `<div class="epic-analysis-pill-row">${items.map(item => `<span class="epic-analysis-pill">${escHtml(formatter(item))}</span>`).join('')}</div>`;
  }

  function renderList(lines, escHtml) {
    return `<ul class="epic-analysis-list">${lines.map(line => `<li>${escHtml(line)}</li>`).join('')}</ul>`;
  }

  function renderAnalysisBody(analysis, escHtml) {
    const a = analysis;
    const num = value => escHtml(String(value));
    return `
    <div class="epic-analysis-hero">
      <div class="epic-analysis-kicker">Hybrid: lokal fakta + regelbaserad sammanfattning</div>
      <div class="epic-analysis-title">#${a.epicId} ${escHtml(a.title || '–')}</div>
      <div class="epic-analysis-subtitle">${num(a.totalChildren)} underliggande tickets analyserade. ${num(a.doneCount)} klara, ${num(a.openCount)} öppna.</div>
    </div>
    <div class="epic-analysis-grid">
      <div class="epic-analysis-card">
        <h4>Snabb bild</h4>
        <div class="epic-analysis-stats">
          <div class="epic-analysis-stat"><strong>${num(a.completionPct)}%</strong><span>klargrad</span></div>
          <div class="epic-analysis-stat"><strong>${num(a.blockedCount)}</strong><span>blockerade</span></div>
          <div class="epic-analysis-stat"><strong>${num(a.missingSprintCount)}</strong><span>utan sprint</span></div>
          <div class="epic-analysis-stat"><strong>${num(a.missingAssigneeCount)}</strong><span>utan assignee</span></div>
        </div>
      </div>
      <div class="epic-analysis-card">
        <h4>Öppet arbete</h4>
        ${renderPills(a.nonEpicTypeCounts.map(([type, count]) => ({ type, count })), item => `${item.type}: ${item.count}`, escHtml, 'Inga öppna typer')}
      </div>
    </div>
    <div class="epic-analysis-card">
      <h4>Risker</h4>
      ${renderList(a.riskLines, escHtml)}
    </div>
    <div class="epic-analysis-card">
      <h4>Rekommenderat nästa steg</h4>
      ${renderList(a.nextStepLines, escHtml)}
    </div>
    <div class="epic-analysis-card">
      <h4>Fördelning per typ</h4>
      <div class="epic-analysis-pill-row">${a.typeCounts.map(([type, count]) => `<span class="epic-analysis-pill">${escHtml(type)}: ${num(count)}</span>`).join('')}</div>
    </div>
    <div class="epic-analysis-card">
      <h4>Faktaunderlag</h4>
      <div class="epic-analysis-empty">Open features: ${num(a.openFeatureCount)}. Open stories: ${num(a.openStoryCount)}. Open bugs: ${num(a.openBugCount)}. Den här vyn är medvetet lokal och kan senare kopplas till en riktig AI-modell utan att UI-flödet behöver ändras.</div>
    </div>
  `;
  }

  global.DevOpsEpicAnalysisView = Object.freeze({ renderAnalysisBody });
})(window);
