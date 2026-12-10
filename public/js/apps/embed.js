import { defineApp } from '../core/app-registry.js';

function normalizeUrl(value) {
  const raw = String(value || '').trim();
  if (!raw) return '';
  return /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
}

defineApp('embed', {
  name: 'Envolver Embed',
  icon: '🧩',
  category: 'Internet',
  desc: 'Cria embed de sites com aviso quando não há suporte',
  width: 920,
  height: 620,
  render(containerId, fileData) {
    const el = document.getElementById(containerId);
    const initial = normalizeUrl(fileData?.url || fileData?.content || 'https://example.com');
    el.innerHTML = `
      <div class="app-root" style="display:flex;flex-direction:column;height:100%;background:#0b1220;color:#e2e8f0">
        <div class="app-toolbar" style="gap:8px">
          <span class="qz-badge">🧩 ENVOLVER</span>
          <input id="embed_url" class="qz-input" style="flex:1;min-width:120px" value="${initial.replace(/"/g,'&quot;')}" placeholder="https://site.com" spellcheck="false">
          <button class="app-bar-btn" id="embed_go">Envolver -i</button>
          <button class="app-bar-btn" id="embed_open">Abrir fora</button>
        </div>
        <div id="embed_notice" style="padding:8px 10px;font-size:10px;color:#94a3b8;border-bottom:1px solid #1e293b;background:#0f172a">
          Dica: alguns sites bloqueiam iframe (X-Frame-Options/CSP). Se ficar em branco/bloqueado, o aviso será mostrado.
        </div>
        <div style="position:relative;flex:1;min-height:0;background:#020617">
          <iframe id="embed_frame" src="${initial.replace(/"/g,'&quot;')}" style="width:100%;height:100%;border:0;background:#fff" sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"></iframe>
          <div id="embed_warn" style="display:none;position:absolute;inset:0;padding:24px;background:rgba(2,6,23,.96);color:#fca5a5;font-size:13px;line-height:1.6">
            <div style="font-weight:800;font-size:16px;margin-bottom:8px">⚠️ Sem suporte a embed</div>
            <div>Este site pode bloquear exibição em iframe por segurança.</div>
            <div id="embed_warn_url" style="margin-top:10px;color:#93c5fd;word-break:break-all"></div>
            <div style="margin-top:14px;color:#cbd5e1">Use "Abrir fora" ou tente outro site.</div>
          </div>
        </div>
      </div>`;
    const $ = (id) => el.querySelector('#' + id);
    const frame = $('embed_frame');
    const warn = $('embed_warn');
    const notice = $('embed_notice');
    const warnUrl = $('embed_warn_url');
    let timer = null;

    function load() {
      const url = normalizeUrl($('embed_url').value);
      if (!url) return;
      $('embed_url').value = url;
      warn.style.display = 'none';
      notice.textContent = `Carregando embed: ${url}`;
      notice.style.color = '#94a3b8';
      frame.src = url;
      let loaded = false;
      clearTimeout(timer);
      frame.onload = () => { loaded = true; notice.textContent = `Embed carregado (ou respondido): ${url}`; notice.style.color = '#86efac'; };
      timer = setTimeout(() => {
        // Não há detecção perfeita cross-origin; avisamos quando não carregou.
        if (!loaded) {
          warn.style.display = 'block';
          warnUrl.textContent = url;
          notice.textContent = `Aviso: ${url} pode não suportar embed/iframe.`;
          notice.style.color = '#fca5a5';
        }
      }, 3000);
    }

    $('embed_go').onclick = load;
    $('embed_open').onclick = () => { const url = normalizeUrl($('embed_url').value); if (url) window.open(url, '_blank', 'noopener'); };
    $('embed_url').addEventListener('keydown', (e) => { if (e.key === 'Enter') load(); });
    load();
  }
});