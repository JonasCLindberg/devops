(function initializeDevOpsProcessmallarTheme(global) {
  function syncTheme(iframeEl, host) {
    try {
      const frame = iframeEl && iframeEl.contentWindow;
      const doc = frame && frame.document;
      if (!doc || !doc.body) return;

      const bodyClasses = host.document.body.classList;
      const rootStyle = host.getComputedStyle(host.document.documentElement);
      const accent = rootStyle.getPropertyValue('--accent').trim() || '#e81838';
      const accent2 = rootStyle.getPropertyValue('--accent2').trim() || '#2e5fa3';
      const surface = rootStyle.getPropertyValue('--surface').trim() || '#161b22';
      const surface2 = rootStyle.getPropertyValue('--surface2').trim() || '#1c2230';
      const bdoRed = '#e81838';
      const isBdo = bodyClasses.contains('bdo-mode');
      const palette = isBdo
        ? {
            blueDark: '#30465f',
            blueMid: '#5f7387',
            blueLight: '#d9e3f0',
            blueXLight: '#f5f8fc',
            accent: bdoRed,
            text: '#1a1a1a',
            muted: '#5f7387',
            border: '#cfd7e3',
            bg: '#f4f7fb',
            white: '#ffffff',
            inputBg: '#ffffff',
          }
        : {
            blueDark: '#33475f',
            blueMid: '#6b7a99',
            blueLight: '#d6e4f5',
            blueXLight: '#f0f6ff',
            accent: bdoRed,
            text: '#1a1a2e',
            muted: '#6b7a99',
            border: '#d0daea',
            bg: '#f7f9fc',
            white: '#ffffff',
            inputBg: '#fafbfd',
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
      doc.documentElement.style.colorScheme = 'light';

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

        /* Use app accent red for content headings */
        .page-title h1,
        .section-label h3,
        .meta-field label,
        .step-badge {
          color: ${bdoRed} !important;
        }
        .step-badge {
          background: color-mix(in oklab, ${bdoRed} 86%, white 14%) !important;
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