(function initializeDevOpsProjectFavoritesData(global) {
  const MAX_UNWRAP_PASSES = 8;
  const LIST_KEYS = ['keys', 'projects', 'projectKeys', 'selected', 'selectedKeys', 'selectedProjects', 'values', 'items'];

  function uniqueStringList(values) {
    return [...new Set((values || []).map(v => String(v || '').trim()).filter(Boolean))];
  }

  function decodeHtmlEntities(text) {
    const raw = String(text || '');
    if (!raw || !raw.includes('&')) return raw;
    const textarea = global.document.createElement('textarea');
    textarea.innerHTML = raw;
    return textarea.value;
  }

  // Project/team selection keys: "Project" and "Project::Team".
  function projectTeamsOrFallback(projectTeams, projects) {
    return projectTeams || (projects || []).map(p => ({ proj: p, teams: [] }));
  }

  function buildProjectTeamResult(proj, rawTeams) {
    const teamIdByName = {};
    rawTeams.forEach(team => {
      if (team?.name && team?.id) teamIdByName[team.name] = team.id;
    });
    const teams = [...new Set(rawTeams.map(team => team.name).filter(Boolean))]
      .filter(name => {
        const trimmed = String(name || '').trim();
        return !!trimmed && trimmed !== proj;
      })
      .sort((a, b) => a.localeCompare(b));
    return { proj, teams, teamIdByName };
  }

  async function loadProjectTeamResults(projectNames, fetchTeams) {
    return Promise.all((projectNames || []).map(async proj => {
      try {
        return buildProjectTeamResult(proj, await fetchTeams(proj));
      } catch (_) {
        return { proj, teams: [], teamIdByName: {} };
      }
    }));
  }

  function selectionKeys(projectTeams) {
    const keys = [];
    (projectTeams || []).forEach(({ proj, teams }) => {
      keys.push(proj);
      (teams || []).forEach(team => keys.push(`${proj}::${team}`));
    });
    return [...new Set(keys)];
  }

  function visibleProjectTeams(projectTeams, hiddenProjectNames, showHidden) {
    return showHidden ? projectTeams : projectTeams.filter(pt => !hiddenProjectNames.has(pt.proj));
  }

  // Keys that "select all" toggles: every team of a multi-team project, otherwise the project itself.
  function selectAllKeys(visible) {
    const keys = [];
    (visible || []).forEach(({ proj, teams }) => {
      if (Array.isArray(teams) && teams.length > 1) teams.forEach(team => keys.push(`${proj}::${team}`));
      else keys.push(proj);
    });
    return keys;
  }

  function extractKnownKeysFromText(text, allowedKeys) {
    const haystack = decodeHtmlEntities(String(text || '')).trim();
    if (!haystack || !allowedKeys.length) return [];

    const hasBoundedToken = key => {
      const escaped = String(key || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const re = new RegExp(`(^|[\\s,"'\\[\\]{};])${escaped}($|[\\s,"'\\[\\]{};])`);
      return re.test(haystack);
    };

    return uniqueStringList(
      allowedKeys
        .filter(key => key && hasBoundedToken(key))
        .sort((a, b) => b.length - a.length)
    );
  }

  function extractKeysFromObject(obj) {
    if (!obj || typeof obj !== 'object') return [];

    // Legacy single-entry formats, e.g. { proj: 'A', team: 'B' }.
    const proj = String(obj.proj ?? obj.project ?? obj.projectName ?? '').trim();
    const team = String(obj.team ?? obj.teamName ?? '').trim();
    if (proj && team) return [`${proj}::${team}`];
    if (proj) return [proj];

    const key = String(obj.key ?? obj.value ?? '').trim();
    if (key) return [key];

    for (const listKey of LIST_KEYS) {
      if (Array.isArray(obj[listKey])) return uniqueStringList(obj[listKey]);
    }

    // Legacy map formats, e.g. { "Project A": true, "Project B::Team X": 1 }.
    const boolMapKeys = Object.keys(obj).filter(k => {
      const v = obj[k];
      return k.trim() && (v === true || v === 1 || v === '1');
    });
    return uniqueStringList(boolMapKeys);
  }

  function isWrapped(text) {
    return (text.startsWith('{') && text.endsWith('}'))
      || (text.startsWith('[') && text.endsWith(']'))
      || (text.startsWith('"') && text.endsWith('"'));
  }

  // Collects key strings from any stored format: arrays, objects, JSON (possibly double-encoded),
  // HTML-encoded text or comma/semicolon/newline separated lists.
  function collectKeyStrings(value, allowedKeys, out = [], seen = new Set()) {
    if (value == null) return out;

    if (Array.isArray(value)) {
      value.forEach(item => collectKeyStrings(item, allowedKeys, out, seen));
      return out;
    }

    if (typeof value === 'object') {
      const extracted = extractKeysFromObject(value);
      const next = extracted.length ? extracted : Object.values(value);
      next.forEach(item => collectKeyStrings(item, allowedKeys, out, seen));
      return out;
    }

    let text = decodeHtmlEntities(String(value || '').trim());
    if (!text) return out;

    const knownMatches = extractKnownKeysFromText(text, allowedKeys);
    if (knownMatches.length) {
      out.push(...knownMatches);
      return out;
    }

    const guard = `${text.slice(0, 240)}|${text.length}`;
    if (seen.has(guard)) return out;
    seen.add(guard);

    for (let i = 0; i < MAX_UNWRAP_PASSES; i += 1) {
      const trimmed = text.trim();
      if (!trimmed) return out;

      if (isWrapped(trimmed)) {
        try {
          const parsed = JSON.parse(trimmed);
          if (parsed !== text) {
            if (parsed && typeof parsed === 'object') {
              collectKeyStrings(parsed, allowedKeys, out, seen);
              return out;
            }
            text = String(parsed);
            continue;
          }
        } catch (_) {}
      }

      const unescaped = trimmed
        .replace(/\\"/g, '"')
        .replace(/\\\\/g, '\\')
        .replace(/\\u([0-9a-fA-F]{4})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
      if (unescaped !== trimmed) {
        text = unescaped;
        continue;
      }

      if (/[,\n;]+/.test(trimmed)) {
        trimmed.split(/[,\n;]+/g).forEach(part => collectKeyStrings(part, allowedKeys, out, seen));
        return out;
      }

      out.push(trimmed);
      return out;
    }

    if (text.trim()) out.push(text.trim());
    return out;
  }

  function coerceKeys(values, allowedKeys = []) {
    return uniqueStringList(collectKeyStrings(values, allowedKeys));
  }

  function normalizeKeys(keys, allowedKeys) {
    const allowed = new Set(allowedKeys);
    return coerceKeys(keys, allowedKeys).filter(k => allowed.has(k));
  }

  function keysToField(keys, allowedKeys = []) {
    return JSON.stringify({ keys: coerceKeys(keys, allowedKeys) });
  }

  // Keys to select for a favorite. Before project/team metadata is loaded, plain key strings
  // are kept as a temporary fallback.
  function activeSelectionKeys(favoriteKeys, allowedKeys) {
    const rawKeys = coerceKeys(favoriteKeys || [], allowedKeys);
    const normalized = normalizeKeys(rawKeys, allowedKeys);
    return normalized.length ? normalized : rawKeys.filter(k => !/^[\[{"']/.test(k));
  }

  function parseStoredFavorites(raw) {
    if (!Array.isArray(raw)) return [];
    return raw.map(f => ({
      id: String(f?.id || ''),
      name: String(f?.name || '').trim() || 'Namnlost team',
      keys: Array.isArray(f?.keys) ? uniqueStringList(f.keys) : [],
      wiId: Number(f?.wiId) || null,
      wiProject: String(f?.wiProject || '').trim(),
    })).filter(f => f.id);
  }

  function mergeLoadedFavorites(loaded, cachedFavorites) {
    const cachedById = new Map((cachedFavorites || []).map(favorite => [String(favorite?.id || ''), favorite]));
    return (loaded || []).map(favorite => {
      const cached = cachedById.get(String(favorite?.id || ''));
      if (Array.isArray(favorite?.keys) && favorite.keys.length > 0) return favorite;
      if (Array.isArray(cached?.keys) && cached.keys.length > 0) {
        return { ...favorite, keys: uniqueStringList(cached.keys) };
      }
      return favorite;
    });
  }

  function restoreProjectKeysWhenMissing(favorites) {
    const rows = Array.isArray(favorites) ? favorites : [];
    const hasMappedKeys = rows.some(favorite => Array.isArray(favorite?.keys) && favorite.keys.length > 0);
    if (!rows.length || hasMappedKeys) return { favorites: rows, restored: false };
    return {
      favorites: rows.map(favorite => ({
        ...favorite,
        keys: favorite?.wiProject ? [String(favorite.wiProject).trim()].filter(Boolean) : [],
      })),
      restored: true,
    };
  }

  function defaultStorageProject(projectNames, currentStorageProject) {
    const names = Array.isArray(projectNames) ? projectNames : [];
    if (currentStorageProject && names.includes(currentStorageProject)) return currentStorageProject;
    if (names.includes('Roadmap')) return 'Roadmap';
    return names[0] || '';
  }

  function isTeamdefUnavailableError(error, wiType) {
    const msg = String(error?.message || error || '');
    return msg.includes('VS402323') || msg.toLowerCase().includes(`work item type ${String(wiType || '').toLowerCase()} does not exist`);
  }

  global.DevOpsProjectFavoritesData = Object.freeze({
    uniqueStringList,
    decodeHtmlEntities,
    projectTeamsOrFallback,
    buildProjectTeamResult,
    loadProjectTeamResults,
    selectionKeys,
    visibleProjectTeams,
    selectAllKeys,
    extractKnownKeysFromText,
    extractKeysFromObject,
    collectKeyStrings,
    coerceKeys,
    normalizeKeys,
    keysToField,
    activeSelectionKeys,
    parseStoredFavorites,
    mergeLoadedFavorites,
    restoreProjectKeysWhenMissing,
    defaultStorageProject,
    isTeamdefUnavailableError,
  });
})(window);
