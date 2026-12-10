(function initializeDevOpsProcessmallarTheme(global) {
  function syncTheme(iframeEl, host) {
    try {
      const frame = iframeEl && iframeEl.contentWindow;
      const doc = frame && frame.document;
      if (!doc || !doc.body) return;

      const bodyClasses = host.document.body.classList;
      const hostStyle = host.getComputedStyle(host.document.body);
      const color = (name, fallback) => hostStyle.getPropertyValue(name).trim() || fallback;
      const isBdo = bodyClasses.contains('bdo-mode');
      const surface = color('--surface', 'Canvas');
      const surface2 = color('--surface2', 'ButtonFace');
      const palette = {
        blueDark: color('--text', 'CanvasText'),
        blueMid: color('--accent', 'LinkText'),
        blueLight: color('--border', 'GrayText'),
        blueXLight: surface2,
        accent: color('--accent', 'LinkText'),
        text: color('--text', 'CanvasText'),
        muted: color('--muted', 'GrayText'),
        border: color('--border', 'GrayText'),
        bg: color('--bg', 'Canvas'),
        white: surface,
        inputBg: surface,
      };

      doc.documentElement.style.setProperty('--blue-dark', palette.blueDark);
      doc.documentElement.style.setProperty('--blue-mid', palette.blueMid);
      doc.documentElement.style.setProperty('--blue-light', palette.blueLight);
      doc.documentElement.style.setProperty('--blue-xlight', palette.blueXLight);
      doc.documentElement.style.setProperty('--accent', palette.accent);
      doc.documentElement.style.setProperty('--text', palette.text);
      doc.documentElement.style.setProperty('--text-muted', palette.muted);
      doc.documentElement.style.setProperty('--border', palette.border);
      doc.documentElement.style.setProperty('--bg', palette.bg);
      doc.documentElement.style.setProperty('--white', palette.white);
      doc.documentElement.style.setProperty('--input-bg', palette.inputBg);
      doc.documentElement.style.setProperty('--host-surface', surface);
      doc.documentElement.style.setProperty('--host-surface2', surface2);

      doc.body.style.background = palette.bg;
      doc.body.style.color = palette.text;
      doc.documentElement.style.colorScheme = isBdo ? 'light' : 'dark';

      let overrideStyle = doc.getElementById('info-theme-override');
      if (!overrideStyle) {
        overrideStyle = doc.createElement('style');
        overrideStyle.id = 'info-theme-override';
        doc.head.appendChild(overrideStyle);
      }
      overrideStyle.textContent = `
        /* Keep top header neutral */
        .topbar {
          background: var(--white) !important;
          border-bottom: 1px solid var(--border) !important;
          box-shadow: none !important;
        }
        .brand {
          color: var(--text) !important;
          border-right: 1px solid var(--border) !important;
        }
        .tab-btn { color: var(--text-muted) !important; }
        .tab-btn.active { color: var(--text) !important; }
        .tab-btn:hover:not(.active) { color: var(--text) !important; }
        .btn-export {
          background: var(--white) !important;
          color: var(--text) !important;
          border: 1px solid var(--border) !important;
        }
        .btn-export:hover { opacity: 1 !important; background: var(--input-bg) !important; }
        .data-table thead th { color: var(--white) !important; }

        .page-title h1,
        .section-label h3,
        .meta-field label { color: var(--text) !important; }
        .step-badge {
          background: var(--accent) !important;
          color: var(--white) !important;
        }
      `;

      const topbar = doc.querySelector('.topbar');
      const exportBtn = topbar && topbar.querySelector('.btn-export');
      if (topbar && exportBtn && !topbar.querySelector('.btn-info-save')) {
        const saveBtn = doc.createElement('button');
        saveBtn.type = 'button';
        saveBtn.className = 'btn-export btn-info-save';
        saveBtn.textContent = 'Spara';
        saveBtn.style.marginRight = '8px';
        saveBtn.addEventListener('click', ev => {
          ev.preventDefault();
          try {
            host.saveTemplate();
          } catch (_) {}
        });
        exportBtn.parentNode.insertBefore(saveBtn, exportBtn);
      }
    } catch (_) {
      // Ignore iframe theme sync errors (cross-origin or early load state).
    }
  }

  global.DevOpsProcessmallarTheme = Object.freeze({ syncTheme });
})(window);