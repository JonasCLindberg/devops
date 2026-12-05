(function initializeDevOpsTshirtSettingsData(global) {
  const STORAGE_KEYS = Object.freeze({
    featureSizes: 'devops_tshirt_calc',
    epicSizes: 'devops_tshirt2_calc',
    qaPadding: 'devops_qa_padding',
    monthsPerYear: 'devops_months_per_year',
    maconomy: 'devops_maconomy_db',
  });

  const DEFAULT_QA_PADDING = 20;
  const DEFAULT_MONTHS_PER_YEAR = 11;

  // T-shirt sizes for features and stories (weeks x people).
  const FEATURE_SIZE_DEFAULTS = Object.freeze([
    { size: 'XS', veckor: 1, pers: 1.0, fibonacci: 5, ticketSize: '0.1 - 0.2 (max en dag)', kommentar: 'Normalstor, typiskt för en user story' },
    { size: 'S', veckor: 2, pers: 1.0, fibonacci: 8, ticketSize: '1 - 2w', kommentar: 'Stor, lite mer osäkerhet eller flera delar' },
    { size: 'M', veckor: 3, pers: 1.0, fibonacci: 13, ticketSize: '2 - 2.5w', kommentar: 'Mycket stor, risk att den behöver brytas ner' },
    { size: 'L', veckor: 4, pers: 1.0, fibonacci: 21, ticketSize: '3 - 4w', kommentar: 'Väldigt stor/episk, bör nästan alltid delas upp' },
    { size: 'XL', veckor: 8, pers: 1.0, fibonacci: 34, ticketSize: '2 mån', kommentar: 'Litet projekt' },
    { size: 'XXL', veckor: 10, pers: 2.0, fibonacci: 55, ticketSize: '2-3 mån för 2 pers', kommentar: 'Stort projekt' },
    { size: 'XXXL', veckor: 16, pers: 3.0, fibonacci: 89, ticketSize: '4 mån för 3 pers', kommentar: 'Jättestort projekt' },
  ].map(Object.freeze));

  // T-shirt sizes for epics (man-months, stored in the "fte" field).
  const EPIC_SIZE_DEFAULTS = Object.freeze([
    { size: 'XS', fte: 0.25, kommentar: 'Ca en 1 vecka' },
    { size: 'S', fte: 1, kommentar: '<1 mån' },
    { size: 'M', fte: 5, kommentar: '1-3 mån' },
    { size: 'L', fte: 8, kommentar: '3-6 mån' },
    { size: 'XL', fte: 13, kommentar: '6+ mån' },
  ].map(Object.freeze));

  const TSHIRT_CLASSES = Object.freeze({
    XS: 'tshirt-xs', S: 'tshirt-s', M: 'tshirt-m', L: 'tshirt-l', XL: 'tshirt-xl', XXL: 'tshirt-xxl', XXXL: 'tshirt-xxxl',
  });

  function tshirtClass(value) {
    if (!value) return 'tshirt-m';
    return TSHIRT_CLASSES[String(value).toUpperCase()] || 'tshirt-m';
  }

  function copyRows(rows) {
    return rows.map(row => ({ ...row }));
  }

  function readJson(storage, key, fallback) {
    try { return JSON.parse(storage.getItem(key)) || fallback(); }
    catch (_) { return fallback(); }
  }

  function readNumber(storage, key, fallback) {
    try {
      const value = storage.getItem(key);
      return value != null ? Number(value) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  const readFeatureSizes = storage => readJson(storage, STORAGE_KEYS.featureSizes, () => copyRows(FEATURE_SIZE_DEFAULTS));
  const readEpicSizes = storage => readJson(storage, STORAGE_KEYS.epicSizes, () => copyRows(EPIC_SIZE_DEFAULTS));
  const readMaconomyDb = storage => readJson(storage, STORAGE_KEYS.maconomy, () => ({}));
  const readQaPadding = storage => readNumber(storage, STORAGE_KEYS.qaPadding, DEFAULT_QA_PADDING);
  const readMonthsPerYear = storage => readNumber(storage, STORAGE_KEYS.monthsPerYear, DEFAULT_MONTHS_PER_YEAR);

  function withField(rows, index, field, value) {
    const next = copyRows(rows);
    next[index][field] = value;
    return next;
  }

  // Feature sizes only have numeric editable fields (veckor, pers).
  function updateFeatureSize(rows, index, field, value) {
    return withField(rows, index, field, Number(value));
  }

  function updateEpicSize(rows, index, field, value) {
    return withField(rows, index, field, field === 'fte' ? Number(value) : value);
  }

  function fteLookup(epicSizes) {
    const lookup = {};
    (epicSizes || []).forEach(row => { lookup[row.size] = row.fte; });
    return lookup;
  }

  // Man-months for an item's T-shirt size, or null when it has none / an unknown size.
  function tshirtManMonths(item, lookup) {
    const size = item?.fields?.['Custom.Tshirt'];
    return size && lookup[size] != null ? lookup[size] : null;
  }

  function qaMultiplier(qaPadding) {
    return 1 + qaPadding / 100;
  }

  // Maconomy import: column A = numeric code, column B = project name.
  function parseMaconomyRows(rows) {
    const db = {};
    let imported = 0;
    (rows || []).forEach(row => {
      const code = String(row[0] || '').trim();
      const name = String(row[1] || '').trim();
      if (code && name && /^\d+$/.test(code)) {
        db[code] = name;
        imported++;
      }
    });
    return { db, imported };
  }

  function maconomyName(db, code) {
    if (!code) return '';
    return db[String(code).trim()] || '';
  }

  global.DevOpsTshirtSettingsData = Object.freeze({
    STORAGE_KEYS,
    FEATURE_SIZE_DEFAULTS,
    EPIC_SIZE_DEFAULTS,
    tshirtClass,
    readFeatureSizes,
    readEpicSizes,
    readMaconomyDb,
    readQaPadding,
    readMonthsPerYear,
    updateFeatureSize,
    updateEpicSize,
    fteLookup,
    tshirtManMonths,
    qaMultiplier,
    parseMaconomyRows,
    maconomyName,
  });
})(window);
