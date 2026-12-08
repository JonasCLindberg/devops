(function initializeDevOpsCommitsTabView(global) {
  async function renderTab(state, options, helpers) {
    const { document, activeTab, selectedProjects, allItems } = options;
    const {
      formatYmd,
      normalizeDateInputValue,
      workItemProject,
      gitToolbar,
      fetchFilteredCommits,
      fetchPullRequests,
      fetchCommits,
      renderStatsTable,
      renderStatsOverview,
      buildLinkingAnalysis,
      filterNoise,
      renderLinking,
      renderPullRequestTable,
      renderCommitTable,
      escHtml,
    } = helpers;
    const wrap = document.getElementById('tableWrap');
    if (!wrap) return;
    const renderSeq = ++state.renderSeq;
    state.currentRows = [];
    state.currentErrors = [];
    state.currentView = state.view;
    if (!state.fromDate) {
      const from = new Date();
      from.setDate(from.getDate() - 6);
      state.fromDate = formatYmd(from);
    }
    if (!state.toDate) state.toDate = formatYmd(new Date());
    const from = normalizeDateInputValue(state.fromDate) || new Date(Date.now() - 7 * 86400000);
    const to = normalizeDateInputValue(state.toDate, true) || new Date();
    const fromDate = from.getTime() <= to.getTime() ? from : to;
    const toDate = from.getTime() <= to.getTime() ? to : from;
    const selectedProjectNames = [...new Set([...selectedProjects].map(key => String(key || '').split('::')[0].trim()).filter(Boolean))];
    const projects = selectedProjectNames.length
      ? selectedProjectNames
      : [...new Set(allItems.map(item => workItemProject(item, '')).filter(Boolean))];

    const toolbar = gitToolbar.render({ fromDate: state.fromDate, toDate: state.toDate, view: state.view, escHtml });
    wrap.innerHTML = `<div style="height:100%;min-height:0;display:flex;flex-direction:column;">
      ${toolbar}
      <div id="commitsTabTable" style="flex:1;min-height:0;overflow:auto;padding:12px 16px;"></div>
    </div>`;

    let result;
    try {
      if (state.view === 'stats') {
        const [commitResult, pullRequestResult] = await Promise.all([
          fetchFilteredCommits(projects, fromDate, toDate),
          fetchPullRequests(projects, fromDate, toDate),
        ]);
        const noiseResult = commitResult.filtered;
        const repositories = [...new Map([...(commitResult.repositories || []), ...(pullRequestResult.repositories || [])]
          .map(entry => [`${entry.project}::${entry.repository?.id || entry.repository?.name || ''}`, entry])).values()];
        const statsTable = renderStatsTable(noiseResult.rows, pullRequestResult.rows, fromDate, toDate, repositories);
        const statsOverview = renderStatsOverview(noiseResult.rows, pullRequestResult.rows, fromDate, toDate);
        result = {
          rows: noiseResult.rows,
          errors: [...commitResult.errors, ...pullRequestResult.errors],
          repositoryCount: Math.max(commitResult.repositoryCount, pullRequestResult.repositoryCount),
          filteredCommitCount: noiseResult.rows.length,
          rawCommitCount: commitResult.rows.length,
          noiseCount: noiseResult.noiseCount,
          pullRequestCount: pullRequestResult.rows.length,
          statsTable,
          statsOverview,
        };
      } else {
        result = state.view === 'prs'
          ? await fetchPullRequests(projects, fromDate, toDate)
          : state.view === 'linking'
          ? await fetchCommits(projects, fromDate, toDate)
          : await fetchFilteredCommits(projects, fromDate, toDate);
      }
    } catch (error) {
      result = { rows: [], errors: [String(error?.message || error)], repositoryCount: 0 };
    }
    if (renderSeq !== state.renderSeq || activeTab !== 'commits') return;

    const linkingAnalysis = state.view === 'linking' ? buildLinkingAnalysis(result.rows) : null;
    const noiseResult = state.view === 'stats' || state.view === 'linking'
      ? { rows: result.rows, noiseCount: result.noiseCount || 0, noiseByReason: new Map() }
      : state.view !== 'prs'
      ? result.filtered || filterNoise(result.rows)
      : { rows: result.rows, noiseCount: 0, noiseByReason: new Map() };
    const visibleRows = noiseResult.rows;
    state.currentRows = linkingAnalysis ? linkingAnalysis.unlinked : state.view === 'stats' ? [] : visibleRows;
    state.currentErrors = result.errors;
    const statusModel = gitToolbar.statusModel({
      view: state.view,
      result,
      linkingAnalysis,
      visibleRows,
      noiseResult,
      currentRows: state.currentRows,
    });
    const status = document.getElementById('commitsTabStatus');
    if (status) {
      status.textContent = statusModel.text;
      status.title = statusModel.title;
      status.style.color = statusModel.color;
    }
    const exportButton = document.getElementById('commitsTabExportButton');
    if (exportButton) exportButton.disabled = statusModel.exportDisabled;
    const table = document.getElementById('commitsTabTable');
    if (!table) return;
    table.innerHTML = gitToolbar.renderResults({ view: state.view, result, linkingAnalysis, visibleRows }, {
      renderLinking,
      renderPullRequestTable,
      renderCommitTable,
    });
  }

  global.DevOpsCommitsTabView = Object.freeze({ renderTab });
})(window);
