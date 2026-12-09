(function initializeImporterTabView(global) {
  function renderHtml(cacheKey = Date.now()) {
    return `<div class="importer-tab-shell">
      <div class="importer-tab-toolbar">
        <button class="btn btn-outline importer-tab-back-button" onclick="showTab('settings')" title="Tillbaka till Inställningar">← Tillbaka</button>
        <span class="importer-tab-description">📥 Importer — skapa tickets från CSV/Excel</span>
      </div>
      <iframe id="importerFrame" class="importer-tab-frame" src="Importer.html?v=${cacheKey}"></iframe>
    </div>`;
  }

  global.DevOpsImporterTabView = Object.freeze({ renderHtml });
})(window);