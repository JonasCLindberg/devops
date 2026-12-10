(function initializeDevOpsGitLinkingView(global) {
  function render(analysis, helpers) {
    const coverageHtml = value => {
      if (value == null) return '–';
      const color = value >= 90 ? 'var(--st-ok-ink)' : value === 0 ? 'var(--st-bad-ink)' : 'var(--st-warn-ink)';
      const icon = value >= 90 ? '✓' : value >= 70 ? '⚠' : '!';
      return `<div class="git-linking-coverage"><span class="git-linking-track"><span style="display:block;width:${value}%;height:100%;background:${color};"></span></span><span style="color:${color};" aria-hidden="true">${icon}</span><span>${value} %</span></div>`;
    };
    const repoRow = (repo, isTotal = false) => `<tr${isTotal ? ' class="git-linking-total"' : ''}><td>${isTotal ? 'Totalt' : `${helpers.escHtml(repo.repository?.name || '')}<small>${helpers.escHtml(repo.project || '')}</small>`}</td><td>${repo.total}</td><td>${repo.workItem}</td><td>${repo.branchTitle}</td><td>${repo.missing}</td><td>${coverageHtml(repo.coverage)}</td></tr>`;
    const personRow = (person, isTotal = false) => `<tr${isTotal ? ' class="git-linking-total"' : ''}><td>${helpers.escHtml(person.name)}</td><td>${person.total}</td><td>${person.linked}</td><td>${person.unlinked}</td><td>${coverageHtml(person.coverage)}</td></tr>`;
    const peopleRows = analysis.people.map(person => personRow(person)).join('');
    const peopleTotal = { name: 'Totalt', total: analysis.total.total, linked: analysis.linked, unlinked: analysis.total.missing, coverage: analysis.total.coverage };
    const groups = ['Ny funktionalitet', 'Buggfix och hotfix', 'Teknisk förbättring', 'Säkerhet och beroenden', 'Release-merge main ↔ dev', 'Utvecklarmiljö'];
    const unlinkedRows = groups.map(group => {
      const rows = analysis.unlinked.filter(pr => pr.group === group);
      if (!rows.length) return '';
      return `<tr class="git-linking-group"><th colspan="4" scope="rowgroup">${helpers.escHtml(group)} · ${rows.length}</th></tr>${rows.map(pr => {
        const tone = pr.assessment === 'Borde ha ticket' ? 'bad' : pr.assessment === 'Oklart' ? 'uncertain' : 'good';
        const icon = tone === 'bad' ? '!' : tone === 'uncertain' ? '?' : '✓';
        const url = `https://dev.azure.com/${helpers.organization}/${encodeURIComponent(pr.project)}/_git/${encodeURIComponent(pr.repository?.name || '')}/pullrequest/${pr.prId}`;
        return `<tr><td><a href="${helpers.escHtml(url)}" target="_blank" rel="noopener">${pr.prId}</a></td><td title="${helpers.escHtml(pr.branch)}">${helpers.escHtml(pr.title)}</td><td>${helpers.escHtml(pr.repository?.name || '')}</td><td><span class="git-linking-badge ${tone}"><span aria-hidden="true">${icon}</span> ${helpers.escHtml(pr.assessment)}</span></td></tr>`;
      }).join('')}`;
    }).join('');
    const fraction = (numerator, denominator, percent) => `${numerator} / ${denominator} <small>${percent == null ? '–' : `${percent} %`}</small>`;
    return `<div class="git-linking">
      <style>
        .git-linking{font-size:.82rem;}
        .git-linking h3{font-size:.95rem;margin:20px 0 10px;}
        .git-linking-metrics{display:flex;flex-wrap:wrap;gap:24px;padding:4px 0 16px;border-bottom:1px solid var(--border);}
        .git-linking-metrics dt{color:var(--muted);font-size:.75rem;}
        .git-linking-metrics dd{margin:5px 0 0;font-size:1.15rem;font-weight:600;}
        .git-linking .git-linking-metrics small{display:inline;margin-left:8px;color:var(--muted);font-size:.82rem;}
        .git-linking-scroll{overflow-x:auto;}
        .git-linking table{width:100%;min-width:760px;border-collapse:collapse;}
        .git-linking th,.git-linking td{padding:10px 12px;border-bottom:1px solid var(--border);text-align:left;overflow-wrap:anywhere;}
        .git-linking thead th{color:var(--muted);font-weight:500;}
        .git-linking-repos td:nth-child(n+2):not(:last-child),.git-linking-repos th:nth-child(n+2):not(:last-child),.git-linking-people td:nth-child(n+2):not(:last-child),.git-linking-people th:nth-child(n+2):not(:last-child){text-align:right;}
        .git-linking small{display:block;color:var(--muted);margin-top:3px;font-size:.75rem;}
        .git-linking-coverage{display:flex;align-items:center;gap:8px;white-space:nowrap;}
        .git-linking-track{display:block;width:120px;flex-shrink:0;height:8px;background:var(--surface2);border-radius:4px;overflow:hidden;}
        .git-linking-total{font-weight:700;border-top:2px solid var(--border);}
        .git-linking-group{background:var(--surface2);font-size:.75rem;}
        .git-linking-unlinked td:nth-child(2){width:50%;}
        .git-linking-badge{display:inline-flex;align-items:center;gap:4px;white-space:nowrap;border-radius:4px;padding:3px 6px;font-size:.72rem;}
        .git-linking-badge.bad,.git-linking-badge.uncertain{color:var(--st-warn-ink);background:var(--st-warn-bg);}
        .git-linking-badge.good{color:var(--st-ok-ink);background:var(--st-ok-bg);}
      </style>
      <dl class="git-linking-metrics"><div><dt>Täckning alla PR:er</dt><dd>${fraction(analysis.linked, analysis.total.total, analysis.total.coverage)}</dd></div><div><dt>Justerad täckning</dt><dd>${fraction(analysis.linked, analysis.adjustedTotal, analysis.adjustedCoverage)}</dd></div><div><dt>Borde ha ticket</dt><dd>${analysis.shouldHaveTicket}</dd></div></dl>
      <section><h3>Täckning per repository · slutförda PR:er</h3><div class="git-linking-scroll"><table class="git-linking-repos"><thead><tr>${['Repository', 'PR:er', 'Work item', 'Branch/titel', 'Saknas', 'Täckning'].map(label => `<th scope="col">${label}</th>`).join('')}</tr></thead><tbody>${analysis.repositories.map(repo => repoRow(repo)).join('')}${repoRow(analysis.total, true)}</tbody></table></div></section>
      <section><h3>Täckning per person · slutförda PR:er</h3><div class="git-linking-scroll"><table class="git-linking-people"><thead><tr><th scope="col" title="Författare till PR:ens merge-commit">Person (merge-författare)</th>${['PR:er', 'Länkade', 'Olänkade', 'Täckning'].map(label => `<th scope="col">${label}</th>`).join('')}</tr></thead><tbody>${peopleRows || '<tr><td colspan="5">Inga slutförda PR:er i valt datumintervall.</td></tr>'}${personRow(peopleTotal, true)}</tbody></table></div></section>
      <section><h3>Olänkade PR:er (${analysis.unlinked.length}) · klassade efter typ</h3><div class="git-linking-scroll"><table class="git-linking-unlinked"><thead><tr>${['PR', 'Titel', 'Repo', 'Bedömning'].map(label => `<th scope="col">${label}</th>`).join('')}</tr></thead><tbody>${unlinkedRows || '<tr><td colspan="4">Inga olänkade slutförda PR:er i valt datumintervall.</td></tr>'}</tbody></table></div></section>
    </div>`;
  }

  global.DevOpsGitLinkingView = Object.freeze({ render });
})(window);