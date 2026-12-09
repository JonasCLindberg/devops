(function initializeDevOpsGitToolbar(global) {
  function render(options) {
    const { fromDate, toDate, view, escHtml } = options;
    return `<div class="git-toolbar">
      <label class="git-date-label"><span>Från</span><input type="date" class="col-filter" value="${escHtml(fromDate)}" onchange="commitsTabSetDate('from',this.value)"></label>
      <label class="git-date-label"><span>Till</span><input type="date" class="col-filter" value="${escHtml(toDate)}" onchange="commitsTabSetDate('to',this.value)"></label>
      <div class="status-right-tabs" role="tablist" aria-label="Commits-vy"${view === 'linking' ? ' style="flex-wrap:wrap;max-width:100%;"' : ''}>
        <button type="button" class="status-right-tab-btn${view === 'commits' ? ' active' : ''}" id="commitsTabViewCommits" role="tab" aria-selected="${view === 'commits'}" onclick="commitsTabSetView('commits')">Commits</button>
        <button type="button" class="status-right-tab-btn${view === 'prs' ? ' active' : ''}" id="commitsTabViewPrs" role="tab" aria-selected="${view === 'prs'}" onclick="commitsTabSetView('prs')">PRs</button>
        <button type="button" class="status-right-tab-btn${view === 'stats' ? ' active' : ''}" id="commitsTabViewStats" role="tab" aria-selected="${view === 'stats'}" onclick="commitsTabSetView('stats')">Stats</button>
        <button type="button" class="status-right-tab-btn${view === 'linking' ? ' active' : ''}" id="commitsTabViewLinking" role="tab" aria-selected="${view === 'linking'}" onclick="commitsTabSetView('linking')">Ticket-länkning</button>
      </div>
      <button class="btn btn-outline git-toolbar-button" onclick="commitsTabRefresh()" title="Uppdatera listan">↻</button>
      ${view !== 'stats' ? `<button id="commitsTabExportButton" class="btn btn-outline git-toolbar-button git-export-button" onclick="commitsTabExportCsv()" disabled>${view === 'linking' ? 'Exportera olänkade .csv' : 'Exportera .csv'}</button>` : ''}
      <span id="commitsTabStatus" class="git-toolbar-status">Läser Git-data…</span>
    </div>`;
  }

  function statusModel(options) {
    const { view, result, linkingAnalysis, visibleRows, noiseResult, currentRows } = options;
    const errors = result.errors || [];
    let text;
    let title;
    if (view === 'stats') {
      const countStatus = `${result.repositoryCount} repos · ${result.filteredCommitCount} commits (${result.noiseCount} brus dolda) · ${result.pullRequestCount} PRs · ${result.statsTable?.rowCount || 0} repo-rader · ${result.statsTable?.peopleCount || 0} personer`;
      text = errors.length ? `${errors.join(' · ')} · ${countStatus}` : countStatus;
      title = text;
    } else if (linkingAnalysis) {
      const countStatus = `${linkingAnalysis.total.total} slutförda PR:er · ${linkingAnalysis.unlinked.length} olänkade`;
      text = errors.length ? `${errors.join(' · ')} · ${countStatus}` : countStatus;
      title = text;
    } else if (view === 'commits') {
      const countStatus = `Visar ${visibleRows.length} av ${result.rows.length} commits (${noiseResult.noiseCount} brus dolda)`;
      text = errors.length ? `${errors.join(' · ')} · ${countStatus}` : countStatus;
      title = [...noiseResult.noiseByReason.entries()].map(([reason, count]) => `${reason}: ${count}`).join('\n') || text;
    } else {
      text = errors.length
        ? errors.join(' · ')
        : `${result.repositoryCount} Git-repon · ${result.rows.length} ${view === 'prs' ? 'PRs' : 'commits'}`;
      title = text;
    }
    return {
      text,
      title,
      color: errors.length ? 'var(--danger)' : 'var(--muted)',
      exportDisabled: !currentRows.length || errors.length > 0,
    };
  }

  function renderResults(options, helpers) {
    const { view, result, linkingAnalysis, visibleRows } = options;
    const hasErrors = (result.errors || []).length > 0;
    if (linkingAnalysis) return helpers.renderLinking(linkingAnalysis);
    if (view === 'stats') {
      if (!result.statsTable?.repositoryCount) {
        return `<div style="padding:16px;color:${hasErrors ? 'var(--danger)' : 'var(--muted)'};">${hasErrors ? 'Kunde inte läsa Git-statistik.' : 'Inga commits eller PRs i valt datumintervall.'}</div>`;
      }
      return `${result.statsTable.selector}${result.statsOverview || ''}${result.statsTable.html}`;
    }
    if (!visibleRows.length) {
      const itemName = view === 'prs' ? 'PRs' : 'commits';
      return `<div style="padding:16px;color:${hasErrors ? 'var(--danger)' : 'var(--muted)'};">${hasErrors ? `Kunde inte läsa ${itemName} från Git.` : `Inga ${itemName} i valt datumintervall.`}</div>`;
    }
    return view === 'prs'
      ? helpers.renderPullRequestTable(visibleRows)
      : helpers.renderCommitTable(visibleRows);
  }

  global.DevOpsGitToolbar = Object.freeze({ render, statusModel, renderResults });
})(window);