(function initializeDevOpsGitApiRead(global) {
  async function readJson(url, context, getJson) {
    let response;
    try {
      response = await getJson(url);
    } catch (error) {
      const message = String(error?.message || error);
      if (/failed to fetch|networkerror|load failed/i.test(message)) {
        throw new Error(`${context}: Fetch misslyckades utan HTTP-svar. Kontrollera PAT Code (Read), CORS och nätverk.`);
      }
      throw new Error(`${context}: ${message}`);
    }
    if (!response.ok) {
      let detail = '';
      let azureCode = '';
      try {
        const body = String(await response.text() || '');
        try { detail = String(JSON.parse(body)?.message || body); }
        catch (_) { detail = body; }
        azureCode = detail.match(/\bTF\d+\b/)?.[0] || '';
        detail = detail.replace(/\s+/g, ' ').trim().slice(0, 240);
      } catch (_) {}
      throw Object.assign(new Error(`${context}: HTTP ${response.status}${detail ? ` - ${detail}` : ''}`), { httpStatus: response.status, azureCode });
    }
    return response.json();
  }

  async function readRepositoryJson(url, project, context, getJson) {
    try {
      return await readJson(url, context, getJson);
    } catch (error) {
      const projectPath = `/${encodeURIComponent(project)}/_apis/git/`;
      if (!String(error?.message || error).includes('HTTP 404') || !url.includes(projectPath)) throw error;
      const fallbackUrl = url.replace(projectPath, '/_apis/git/');
      try {
        return await readJson(fallbackUrl, context, getJson);
      } catch (fallbackError) {
        if (error.httpStatus === 404 && fallbackError.httpStatus === 404 && fallbackError.azureCode === 'TF401019') {
          throw new Error(`${context}: repo otillgängligt (HTTP 404, TF401019), även utan projekt-prefix. Kontrollera att repot finns och är aktiverat samt att PAT-användaren har Read-behörighet och Code (Read). Data från detta repo saknas.`);
        }
        throw new Error(`${String(error?.message || error)}; org-scope retry: ${String(fallbackError?.message || fallbackError)}`);
      }
    }
  }

  global.DevOpsGitApiRead = Object.freeze({ readJson, readRepositoryJson });
})(window);