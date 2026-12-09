(function initializeKostnadImportView(global) {
  function renderImportSection(options) {
    const { db, mappingMode, storageKey } = options;
    const mappingButton = mappingMode
      ? `<button onclick="kostnadMappingState.mappingMode=false;renderKostnader()" class="btn btn-outline" style="width:auto;padding:6px 18px;font-size:0.84rem;border-color:var(--accent2);color:var(--accent2);">✓ Klar</button>`
      : `<button onclick="kostnadMappingState.mappingMode=true;renderKostnader()" class="btn btn-outline" style="width:auto;padding:6px 18px;font-size:0.84rem;">🔗 Mappa epics mot Maconomy</button>`;
    const status = db ? `${db.rows.length} rader, ${db.months.length} månader inlästa` : 'Ingen data importerad';
    return `<div class="kostnad-import-wrap">
      <div class="kostnad-import-head">
        <div class="kostnad-import-title">Importera kostnadsdata</div>${mappingButton}
      </div>
      <div class="kostnad-import-help">Excel-fil med Maconomy-koder i kolumn A och månadsdata i kolumnerna B→. Första numeriska raden med ÅÅÅÅ-MM som rubriker identifieras automatiskt.</div>
      <div class="kostnad-import-actions">
        <label class="kostnad-file-label">
          📂 Välj Excel-fil<input type="file" accept=".xlsx,.xls" style="display:none" onchange="importKostnadExcel(this.files[0])">
        </label>
        <span id="kostnad-import-status" style="font-size:0.88rem;font-family:var(--font-ui);color:var(--muted);">${status}</span>
        ${db ? `<button onclick="localStorage.removeItem('${storageKey}');renderKostnader();" style="background:none;border:none;color:var(--muted);cursor:pointer;font-size:0.7rem;">✕ Rensa</button>` : ''}
      </div>
    </div>`;
  }

  global.DevOpsKostnadImportView = Object.freeze({ renderImportSection });
})(window);