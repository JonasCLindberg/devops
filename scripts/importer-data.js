(function initializeDevOpsImporterData(global) {
  function normalizeKey(value) {
    return String(value || '').trim().toLowerCase();
  }

  function detectDelimiter(headerLine) {
    const commaCount = String(headerLine || '').match(/,/g)?.length || 0;
    const semicolonCount = String(headerLine || '').match(/;/g)?.length || 0;
    const tabCount = String(headerLine || '').match(/\t/g)?.length || 0;
    if (tabCount > commaCount && tabCount > semicolonCount) return '\t';
    if (semicolonCount > commaCount) return ';';
    return ',';
  }

  function parseCsv(text, delimiter) {
    const rows = [];
    let index = 0;
    let cell = '';
    let row = [];
    let inQuotes = false;

    while (index < String(text || '').length) {
      const c = text[index];
      const next = text[index + 1];

      if (inQuotes) {
        if (c === '"' && next === '"') {
          cell += '"';
          index += 2;
          continue;
        }
        if (c === '"') {
          inQuotes = false;
          index += 1;
          continue;
        }
        cell += c;
        index += 1;
        continue;
      }

      if (c === '"') {
        inQuotes = true;
        index += 1;
        continue;
      }
      if (c === delimiter) {
        row.push(cell);
        cell = '';
        index += 1;
        continue;
      }
      if (c === '\n') {
        row.push(cell);
        rows.push(row);
        row = [];
        cell = '';
        index += 1;
        continue;
      }
      if (c === '\r') {
        index += 1;
        continue;
      }

      cell += c;
      index += 1;
    }

    row.push(cell);
    if (row.length > 1 || row[0] !== '') rows.push(row);
    return rows;
  }

  function normalizeRows(matrix) {
    if (!Array.isArray(matrix) || !matrix.length) return { headers: [], rows: [] };
    const headers = matrix[0].map(value => String(value || '').trim());
    const width = headers.length;
    const rows = matrix.slice(1).map((sourceRow, index) => {
      const padded = [...sourceRow];
      while (padded.length < width) padded.push('');
      if (padded.length > width) padded.length = width;
      const item = { __index: index, __selected: true };
      headers.forEach((header, columnIndex) => {
        item[header] = padded[columnIndex] || '';
      });
      return item;
    });
    return { headers, rows };
  }

  global.DevOpsImporterData = Object.freeze({ normalizeKey, detectDelimiter, parseCsv, normalizeRows });
})(window);
