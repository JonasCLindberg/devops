(function initializeImporterTabView(global) {
  function renderHtml(cacheKey = Date.now()) {
    return `<div style="display:flex;flex-direction:column;height:100%;">
      <div style="display:flex;align-items:center;gap:10px;padding:8px 14px;border-bottom:1px solid var(--border);flex-shrink:0;">
        <button class="btn btn-outline" style="width:auto;padding:5px 10px;font-size:0.76rem;" onclick="showTab('settings')" title="Tillbaka till Inställningar">← Tillbaka</button>
        <span style="font-size:0.86rem;color:var(--muted);">📥 Importer — skapa tickets från CSV/Excel</span>
      </div>
      <iframe id="importerFrame" src="Importer.html?v=${cacheKey}" style="flex:1;border:none;width:100%;background:var(--surface);"></iframe>
    </div>`;
  }

  global.DevOpsImporterTabView = Object.freeze({ renderHtml });
})(window);