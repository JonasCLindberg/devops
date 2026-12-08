(function initializeAuditView(global) {
  function createState() {
    let data = [];
    let viewMode = 'project';
    let active = false;

    return Object.freeze({
      setActive(value) {
        active = !!value;
      },
      isActive() {
        return active;
      },
      setData(rows) {
        data = Array.isArray(rows) ? rows : [];
      },
      getViewMode() {
        return viewMode;
      },
      setViewMode(mode) {
        viewMode = mode === 'user' ? 'user' : 'project';
        return viewMode;
      },
      filter(query) {
        const normalizedQuery = String(query || '').toLowerCase().trim();
        if (!normalizedQuery) return data;

        return data.map(({ proj, members }) => {
          const projectMatches = String(proj || '').toLowerCase().includes(normalizedQuery);
          if (projectMatches) return { proj, members };
          const matchedMembers = (members || []).filter(member => {
            const name = String(member?.name || '').toLowerCase();
            const teams = (member?.teams || []).join(' ').toLowerCase();
            const role = String(member?.role || '').toLowerCase();
            return name.includes(normalizedQuery) || teams.includes(normalizedQuery) || role.includes(normalizedQuery);
          });
          return { proj, members: matchedMembers };
        }).filter(entry => entry.members.length > 0);
      },
    });
  }

  function render(data, viewMode, escapeHtml) {
    const rows = Array.isArray(data) ? data : [];
    const escape = value => escapeHtml(String(value ?? ''));
    const modeButtons = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:10px;">
        <div style="display:flex;gap:6px;">
          <button class="btn btn-outline" style="width:auto;padding:5px 10px;font-size:0.76rem;" onclick="showTab('settings')" title="Tillbaka till Inställningar">← Tillbaka</button>
          <button class="btn btn-outline" style="width:auto;padding:5px 10px;font-size:0.76rem;" onclick="downloadAuditCSV()" title="Exportera Audit till CSV">CSV</button>
          <button class="btn btn-outline" style="width:auto;padding:5px 10px;font-size:0.76rem;" onclick="downloadAuditExcel()" title="Exportera Audit till Excel">Excel</button>
        </div>
        <div class="project-mode-switch" role="group" aria-label="Audit-vy">
          <button class="project-mode-btn ${viewMode === 'project' ? 'active' : ''}" onclick="setAuditViewMode('project')">Per Projekt</button>
          <button class="project-mode-btn ${viewMode === 'user' ? 'active' : ''}" onclick="setAuditViewMode('user')">Per användare</button>
        </div>
      </div>`;

    if (viewMode === 'user') {
      const userMap = new Map();
      rows.forEach(({ proj, members }) => {
        (members || []).forEach(member => {
          const name = String(member?.name || '').trim();
          if (!name) return;
          if (!userMap.has(name)) userMap.set(name, new Map());
          const projectMap = userMap.get(name);
          if (!projectMap.has(proj)) projectMap.set(proj, { teams: new Set(), role: 'User' });
          const projectEntry = projectMap.get(proj);
          if (String(member?.role || '').toLowerCase() === 'admin') projectEntry.role = 'Admin';
          (member.teams || []).forEach(team => {
            const teamName = String(team || '').trim();
            if (teamName) projectEntry.teams.add(teamName);
          });
        });
      });

      const users = [...userMap.entries()]
        .map(([name, projectMap]) => ({
          name,
          projects: [...projectMap.entries()]
            .map(([proj, info]) => ({ proj, role: info.role || 'User', teams: [...info.teams].sort((a, b) => a.localeCompare(b, 'sv-SE')) }))
            .sort((a, b) => a.proj.localeCompare(b.proj, 'sv-SE')),
        }))
        .sort((a, b) => a.name.localeCompare(b.name, 'sv-SE'));

      const tableRows = users.map(user => {
        if (!user.projects.length) return '';
        return user.projects.map((project, index) => `
          <tr>
            ${index === 0 ? `<td style="font-size:0.88rem;padding:8px 14px;font-weight:700;vertical-align:top;" rowspan="${user.projects.length}">${escape(user.name)}</td>` : ''}
            <td style="font-size:0.88rem;padding:8px 14px;">${escape(project.proj)}</td>
            <td style="font-size:0.84rem;padding:8px 14px;font-family:'IBM Plex Mono',monospace;color:${project.role === 'Admin' ? 'var(--accent2)' : 'var(--text)'};">${escape(project.role || 'User')}</td>
            <td style="font-size:0.88rem;font-family:'IBM Plex Mono',monospace;color:var(--muted);padding:8px 14px;">${escape(project.teams.join(', '))}</td>
          </tr>`).join('');
      }).join('');

      return {
        resultInfoHtml: `<strong>${users.length}</strong> användare`,
        html: modeButtons + `
          <table>
            <thead><tr><th>Användare</th><th>Projekt</th><th>Behörighet</th><th>Team</th></tr></thead>
            <tbody>${tableRows || '<tr><td colspan="4" style="text-align:center;padding:24px;color:var(--muted);">Inga användare hittades</td></tr>'}</tbody>
          </table>`,
      };
    }

    const tableRows = rows.map(({ proj, members }) => {
      const projectMembers = members || [];
      if (!projectMembers.length) return '';
      const memberRows = projectMembers.map(member => `
        <tr>
          <td style="font-size:0.88rem;padding:8px 14px;">${escape(member?.name)}</td>
          <td style="font-size:0.84rem;padding:8px 14px;font-family:'IBM Plex Mono',monospace;color:${member?.role === 'Admin' ? 'var(--accent2)' : 'var(--text)'};">${escape(member?.role || 'User')}</td>
          <td style="font-size:0.88rem;font-family:'IBM Plex Mono',monospace;color:var(--muted);padding:8px 14px;">${escape((member?.teams || []).join(', '))}</td>
        </tr>`).join('');
      return `
        <tr class="project-row">
          <td class="title-cell" colspan="3"><a style="color:var(--accent2);text-decoration:none;font-weight:700;">▸ ${escape(proj)}</a>
            <span style="color:var(--muted);font-size:0.84rem;margin-left:8px;">${projectMembers.length} användare</span>
          </td>
        </tr>
        ${memberRows}
        <tr class="separator-row"><td colspan="3"></td></tr>`;
    }).join('');

    const totalUsers = rows.reduce((total, entry) => total + (entry.members || []).length, 0);
    return {
      resultInfoHtml: `<strong>${totalUsers}</strong> användare`,
      html: modeButtons + `
        <table>
          <thead><tr><th>Namn</th><th>Behörighet</th><th>Team</th></tr></thead>
          <tbody>${tableRows || '<tr><td colspan="3" style="text-align:center;padding:24px;color:var(--muted);">Inga användare hittades</td></tr>'}</tbody>
        </table>`,
    };
  }

  global.DevOpsAuditView = Object.freeze({ createState, render });
})(window);