(function initializeDevOpsGitLinkingAnalysis(global) {
  function classifyUnlinkedPr(title, branch) {
    const text = `${title} ${branch}`;
    const rules = [
      ['Release-merge main ↔ dev', 'Legitimt utan ticket', /^main$|^dev$/i.test(branch) || /merge dev into main|main\s*-+>\s*dev/i.test(title)],
      ['Säkerhet och beroenden', 'Legitimt utan ticket', /bump|upgrade|update dependenc|security|vulnerabilit|npm-audit|package-lock/i.test(text)],
      ['Utvecklarmiljö', 'Legitimt utan ticket', /vscode|launch|debug setup|devcontainer|local/i.test(text)],
      ['Buggfix och hotfix', 'Borde ha ticket', /^(?:fix\/|fix-|hotfix\/|bugfix\/)/i.test(branch) || /^(?:fix|stop)\b/i.test(title)],
      ['Teknisk förbättring', 'Oklart', /cache|refactor|configurable|performance|migration/i.test(title)],
      ['Ny funktionalitet', 'Borde ha ticket', true],
    ];
    const [group, assessment] = rules.find(rule => rule[2]);
    return { group, assessment };
  }

  function build(entries, getTicketInfo) {
    const prs = new Map();
    (entries || []).forEach(entry => {
      const commit = entry.commit || {};
      const message = String(commit.comment || '');
      const merged = message.match(/^Merged PR (\d+):\s*(.*)/);
      const preview = message.match(/^Merge pull request (\d+) from (\S+) into/);
      if (!merged && !preview) return;
      const prId = Number((merged || preview)[1]);
      const key = JSON.stringify([entry.project, entry.repository?.id || entry.repository?.name, prId]);
      if (!prs.has(key)) prs.set(key, { prId, project: entry.project, repository: entry.repository, title: '', branches: new Set(), completed: false, source: '' });
      const pr = prs.get(key);
      if (merged) {
        pr.completed = true;
        pr.title = merged[2].trim();
        pr.person = String(commit.author?.name || commit.committer?.name || '').trim().normalize('NFC') || 'Okänd';
      } else {
        pr.branches.add(preview[2]);
      }
      if (getTicketInfo(commit).ids.length) {
        const hasWorkItems = (commit.workItems || []).some(reference => Number(reference?.id || String(reference?.url || '').match(/workItems\/(\d+)/i)?.[1] || 0) > 0);
        if (hasWorkItems) pr.source = 'Work item';
        else if (!pr.source) pr.source = 'Branch/titel';
      }
    });
    const completed = [...prs.values()].filter(pr => pr.completed).map(pr => {
      const branches = [...pr.branches].sort();
      const classifications = (branches.length ? branches : ['']).map(branch => classifyUnlinkedPr(pr.title, branch));
      const order = ['Release-merge main ↔ dev', 'Säkerhet och beroenden', 'Utvecklarmiljö', 'Buggfix och hotfix', 'Teknisk förbättring', 'Ny funktionalitet'];
      const classification = classifications.sort((first, second) => order.indexOf(first.group) - order.indexOf(second.group))[0];
      return { ...pr, branch: branches.join(' | '), ...classification };
    });
    const repositories = new Map();
    const peopleByName = new Map();
    completed.forEach(pr => {
      if (!peopleByName.has(pr.person)) peopleByName.set(pr.person, { name: pr.person, total: 0, linked: 0, unlinked: 0 });
      const person = peopleByName.get(pr.person);
      person.total += 1;
      if (pr.source) person.linked += 1;
      else person.unlinked += 1;
      const key = JSON.stringify([pr.project, pr.repository?.id || pr.repository?.name]);
      if (!repositories.has(key)) repositories.set(key, { project: pr.project, repository: pr.repository, total: 0, workItem: 0, branchTitle: 0, missing: 0 });
      const repo = repositories.get(key);
      repo.total += 1;
      if (pr.source === 'Work item') repo.workItem += 1;
      else if (pr.source) repo.branchTitle += 1;
      else repo.missing += 1;
    });
    const repoRows = [...repositories.values()].map(repo => ({ ...repo, coverage: Math.round(100 * (repo.total - repo.missing) / repo.total) }))
      .sort((first, second) => second.coverage - first.coverage || String(first.repository?.name || '').localeCompare(String(second.repository?.name || ''), 'sv'));
    const total = repoRows.reduce((sum, repo) => ({ total: sum.total + repo.total, workItem: sum.workItem + repo.workItem, branchTitle: sum.branchTitle + repo.branchTitle, missing: sum.missing + repo.missing }), { total: 0, workItem: 0, branchTitle: 0, missing: 0 });
    total.coverage = total.total ? Math.round(100 * (total.total - total.missing) / total.total) : null;
    const unlinked = completed.filter(pr => !pr.source).sort((first, second) => first.prId - second.prId);
    const linked = total.total - total.missing;
    const adjustedTotal = total.total - unlinked.filter(pr => pr.assessment === 'Legitimt utan ticket').length;
    const people = [...peopleByName.values()].map(person => ({ ...person, coverage: Math.round(100 * person.linked / person.total) }))
      .sort((first, second) => first.name.localeCompare(second.name, 'sv'));
    return { repositories: repoRows, people, total, unlinked, linked, adjustedTotal, adjustedCoverage: adjustedTotal ? Math.round(100 * linked / adjustedTotal) : null, shouldHaveTicket: unlinked.filter(pr => pr.assessment === 'Borde ha ticket').length };
  }

  global.DevOpsGitLinkingAnalysis = Object.freeze({ classifyUnlinkedPr, build });
})(window);