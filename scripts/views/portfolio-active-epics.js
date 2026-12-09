(function initializePortfolioActiveEpicsView(global) {
  function createState() {
    return { fromDate: '', toDate: '', renderSeq: 0 };
  }

  function renderOverview(rows, helpers) {
    const {
      affarsomradeField,
      timeSaveHoursField,
      timeSaveTextField,
      organization,
      escHtml,
      htmlToPlainText,
      workItemProject,
      workItemState,
      stateBadgeClass,
    } = helpers;

    return `<style>
      .portfolio-epic-overview{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));column-gap:40px;row-gap:26px;padding:20px 16px 30px;}
      .portfolio-epic-summary{min-width:0;}
      .portfolio-epic-summary header{display:flex;align-items:baseline;flex-wrap:wrap;gap:8px 12px;padding:0 0 8px;border-bottom:1px solid var(--border);background:none;}
      .portfolio-epic-summary h3{flex:1 1 180px;min-width:0;margin:0;font-size:1.04rem;line-height:1.35;overflow-wrap:anywhere;}
      .portfolio-epic-summary h3 a{color:var(--text);text-decoration:none;}
      .portfolio-epic-summary h3 a:hover{text-decoration:underline;}
      .portfolio-epic-labels{display:flex;flex-wrap:wrap;gap:6px;max-width:100%;}
      .portfolio-epic-labels span{max-width:100%;white-space:normal;overflow-wrap:anywhere;border-radius:4px;padding:3px 8px;font-size:.7rem;}
      .portfolio-epic-area{background:var(--surface2);color:var(--muted);}
      .portfolio-epic-description{margin:10px 0 18px;font-size:.82rem;line-height:1.5;white-space:pre-line;overflow-wrap:anywhere;}
      .portfolio-epic-meta{margin:0;font-size:.76rem;line-height:1.5;overflow-wrap:anywhere;}
      .portfolio-epic-list-heading{margin:0;padding:12px 16px;border-top:1px solid var(--border);font-size:.9rem;}
      @media(max-width:800px){.portfolio-epic-overview{grid-template-columns:minmax(0,1fr);row-gap:24px;}}
    </style><section class="portfolio-epic-overview" aria-label="Översikt aktiva epics">${(rows || []).map(({ item }) => {
      const fields = item.fields || {};
      const state = workItemState(item);
      const area = String(fields[affarsomradeField] || '').trim();
      const description = htmlToPlainText(fields['System.Description'] || '');
      const rawHours = fields[timeSaveHoursField];
      const hours = rawHours == null || rawHours === '' ? null : Number(rawHours);
      const savings = Number.isFinite(hours) ? `${hours.toLocaleString('sv-SE')} h/år` : htmlToPlainText(fields[timeSaveTextField] || '') || 'Ej angivet';
      const milestone = String(fields['Custom.Milestone'] || '').trim();
      const targetTs = Date.parse(fields['Microsoft.VSTS.Scheduling.TargetDate'] || '');
      const delivery = [milestone, Number.isFinite(targetTs) ? new Date(targetTs).toLocaleDateString('sv-SE', { day: 'numeric', month: 'long', year: 'numeric' }) : ''].filter(Boolean).join(' · ') || 'Ej angivet';
      const url = `https://dev.azure.com/${organization}/${encodeURIComponent(workItemProject(item, ''))}/_workitems/edit/${Number(item.id)}`;
      return `<article class="portfolio-epic-summary" data-portfolio-summary-id="${Number(item.id)}">
        <header><h3><a href="${escHtml(url)}" target="_blank" rel="noopener">${escHtml(fields['System.Title'] || `#${item.id}`)}</a></h3><div class="portfolio-epic-labels">${area ? `<span class="portfolio-epic-area">${escHtml(area)}</span>` : ''}<span class="badge ${stateBadgeClass(state)}">${escHtml(state)}</span></div></header>
        <p class="portfolio-epic-description">${escHtml(description || 'Beskrivning saknas.')}</p>
        <p class="portfolio-epic-meta"><strong>Estimerade frigjorda timmar:</strong> ${escHtml(savings)}<br><strong>Planerad leverans:</strong> ${escHtml(delivery)}</p>
      </article>`;
    }).join('')}</section>`;
  }

  function renderList(rows, helpers) {
    const { organization, escHtml, workItemProject, workItemState } = helpers;
    return `<h3 class="portfolio-epic-list-heading">Aktiva epics · lista</h3><div class="portfolio-epic-list-wrap"><table class="portfolio-epic-list-table"><thead><tr>${['ID', 'Projekt', 'Epic', 'State', 'Aktiva tickets', 'Senast aktivitet'].map(label => `<th scope="col" class="portfolio-epic-list-cell portfolio-epic-list-header">${label}</th>`).join('')}</tr></thead><tbody>${(rows || []).map(row => {
      const item = row.item;
      const project = workItemProject(item, '');
      const url = `https://dev.azure.com/${organization}/${encodeURIComponent(project)}/_workitems/edit/${Number(item.id)}`;
      return `<tr data-portfolio-epic-id="${Number(item.id)}"><td class="portfolio-epic-list-cell">#${Number(item.id)}</td><td class="portfolio-epic-list-cell">${escHtml(project)}</td><td class="portfolio-epic-list-cell portfolio-epic-list-title"><a href="${escHtml(url)}" target="_blank" rel="noopener">${escHtml(item.fields?.['System.Title'] || '')}</a></td><td class="portfolio-epic-list-cell">${escHtml(workItemState(item))}</td><td class="portfolio-epic-list-cell">${row.tickets.size}</td><td class="portfolio-epic-list-cell portfolio-epic-list-date">${new Date(row.latest).toLocaleDateString('sv-SE')}</td></tr>`;
    }).join('')}</tbody></table></div>`;
  }

  global.DevOpsPortfolioActiveEpicsView = Object.freeze({ createState, renderOverview, renderList });
})(window);