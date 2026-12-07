(function initializeDevOpsNavigation(global) {
  const SECTIONS = Object.freeze({
    backlog: Object.freeze(['backlog', 'estimering', 'prioritering', 'timeline', 'roadmap', 'sprint', 'board', 'info']),
    portfolio: Object.freeze(['dashboard', 'aktiva-epics', 'portfolio-analys', 'kalkyl', 'kostnader']),
    analysis: Object.freeze(['kanban', 'aktivitet', 'commits', 'status', 'analys']),
  });
  const SECTION_ORDER = Object.freeze(['backlog', 'portfolio', 'analysis']);
  const NAV_TABS = Object.freeze(SECTION_ORDER.flatMap(section => SECTIONS[section]));
  const OPTIONAL_TABS = Object.freeze(['info']);

  // Per-tab chrome. Tabs not listed (e.g. settings sub-pages) fall back to DEFAULT_TAB.
  //   dashboardLayout: body gets the "dashboard-mode" class (full-width layout)
  //   hideGroupingBar: the tab has its own grouping controls
  //   label: text in the result header; null hides the header
  //   needsData: show the "Hämta data" placeholder until work items are loaded
  const DEFAULT_TAB = Object.freeze({ dashboardLayout: false, hideGroupingBar: false, label: null, needsData: false });
  const TABS = Object.freeze({
    backlog: { hideGroupingBar: true, label: 'Backlog' },
    estimering: { dashboardLayout: true, needsData: true },
    prioritering: { dashboardLayout: true, needsData: true },
    timeline: { dashboardLayout: true, needsData: true },
    roadmap: { dashboardLayout: true, needsData: true },
    sprint: { dashboardLayout: true, needsData: true },
    board: { dashboardLayout: true, label: 'Board' },
    info: { dashboardLayout: true, label: 'Info' },
    dashboard: { dashboardLayout: true, needsData: true },
    'aktiva-epics': { dashboardLayout: true, hideGroupingBar: true },
    'portfolio-analys': { dashboardLayout: true, needsData: true },
    kalkyl: { dashboardLayout: true, needsData: true },
    kostnader: { dashboardLayout: true },
    kanban: { dashboardLayout: true, hideGroupingBar: true, label: 'Kanban' },
    aktivitet: { dashboardLayout: true, hideGroupingBar: true, needsData: true },
    commits: { dashboardLayout: true, hideGroupingBar: true, label: 'GIT', needsData: true },
    status: { hideGroupingBar: true, label: 'Status', needsData: true },
    analys: { dashboardLayout: true, needsData: true },
    settings: { dashboardLayout: true },
    audit: { dashboardLayout: true },
    importer: { dashboardLayout: true },
  });

  function tabConfig(tab) {
    return { ...DEFAULT_TAB, ...(TABS[tab] || {}) };
  }

  function normalizeSection(section) {
    return SECTIONS[section] && section !== 'backlog' ? section : 'backlog';
  }

  function tabsForSection(section) {
    return SECTIONS[normalizeSection(section)];
  }

  function sectionForTab(tab) {
    return SECTION_ORDER.find(section => section !== 'backlog' && SECTIONS[section].includes(tab))
      || (SECTIONS.backlog.includes(tab) ? 'backlog' : null);
  }

  function isTabVisible(tab, section, { infoTabVisible }) {
    if (tab === 'info' && !infoTabVisible) return false;
    return tabsForSection(section).includes(tab);
  }

  // Tab to show after the Info tab is hidden while it is open.
  function fallbackTab(section) {
    return section === 'portfolio' ? 'dashboard' : 'backlog';
  }

  global.DevOpsNavigation = Object.freeze({
    SECTIONS,
    NAV_TABS,
    OPTIONAL_TABS,
    tabConfig,
    normalizeSection,
    tabsForSection,
    sectionForTab,
    isTabVisible,
    fallbackTab,
  });
})(window);
