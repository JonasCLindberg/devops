(function initializeDevOpsProcessmallarData(global) {
  function normalizeToEditableHtml(rawText) {
    const text = String(rawText || '').trim();
    if (!text) return '';

    const looksLikeHtml = /<\/?[a-z][\s\S]*>/i.test(text);
    if (looksLikeHtml) return text;

    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/\n/g, '<br>');
  }

  function normalizeEditorHtml(html) {
    const raw = String(html || '').trim();
    if (!raw || raw === '<br>' || raw === '<div><br></div>' || raw === '<p><br></p>') return '';
    return raw;
  }

  global.DevOpsProcessmallarData = Object.freeze({ normalizeToEditableHtml, normalizeEditorHtml });
})(window);
