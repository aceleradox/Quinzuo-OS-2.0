import { defineApp, listApps } from '../core/app-registry.js';
import { openApp } from '../core/window-manager.js';
import { BackendFS } from '../core/fs.js';

function esc(s){ return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }

defineApp('app-store', {
  name: 'Quinzuo App Store',
  icon: '🛍️',
  category: 'Sistema',
  desc: 'Loja de apps e pacotes QNZ/FLOP',
  width: 980,
  height: 680,
  render(containerId) {
    const el = document.getElementById(containerId);
    el.innerHTML = `
      <div class="app-root" style="height:100%;display:flex;flex-direction:column;background:#0b1220;color:#e2e8f0">
        <div class="app-toolbar" style="gap:8px;flex-wrap:wrap">
          <span class="qz-badge">🛍️ QUINZUO APP STORE</span>
          <input id="as_q" class="qz-input" style="flex:1;min-width:180px" placeholder="Buscar apps e pacotes..." />
          <button class="app-bar-btn" id="as_refresh">Atualizar</button>
        </div>
        <div style="display:grid;grid-template-columns:1.2fr .8fr;flex:1;min-height:0">
          <div style="padding:12px;overflow:auto;border-right:1px solid #24324f">
            <div style="font-size:12px;font-weight:800;color:#67e8f9;margin-bottom:10px">Apps instalados no sistema</div>
            <div id="as_apps" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:10px"></div>
          </div>
          <div style="padding:12px;overflow:auto">
            <div style="font-size:12px;font-weight:800;color:#f9a8d4;margin-bottom:10px">Pacotes FLOP / QNZ</div>
            <div id="as_flops" style="display:flex;flex-direction:column;gap:8px"></div>
          </div>
        </div>
        <div class="app-log" id="as_status">Pronto.</div>
      </div>`;
    const $ = (id)=>el.querySelector('#'+id);
    const status = (t)=>$('as_status').textContent=t;

    async function render() {
      const q = $('as_q').value.trim().toLowerCase();
      const apps = listApps().filter(a => !q || `${a.name} ${a.id} ${a.desc} ${a.category}`.toLowerCase().includes(q));
      $('as_apps').innerHTML = apps.map(a => `
        <div style="background:#111c33;border:1px solid #334155;border-radius:12px;padding:12px;display:flex;flex-direction:column;gap:6px">
          <div style="font-size:24px">${esc(a.icon||'📦')}</div>
          <div style="font-weight:800;font-size:12px">${esc(a.name)}</div>
          <div style="font-size:10px;color:#94a3b8;min-height:28px">${esc(a.desc||'')}</div>
          <div style="font-size:9px;color:#64748b">${esc(a.category||'App')}</div>
          <button class="app-bar-btn" data-open="${esc(a.id)}" style="margin-top:auto">Abrir</button>
        </div>`).join('') || '<div style="color:#94a3b8">Nenhum app encontrado.</div>';
      $('as_apps').querySelectorAll('[data-open]').forEach(btn=>btn.onclick=()=>openApp(btn.dataset.open));

      try {
        const res = await fetch('/api/flops');
        const flops = (await res.json()).filter(p => !q || `${p.name} ${p.id} ${p.description||''} ${(p.apps||[]).join(' ')}`.toLowerCase().includes(q));
        $('as_flops').innerHTML = flops.map(p => `
          <div style="background:#111c33;border:1px solid #334155;border-radius:10px;padding:10px">
            <div style="font-weight:700;font-size:11px;color:#fbcfe8">${esc(p.name)}</div>
            <div style="font-size:10px;color:#94a3b8;margin:4px 0">${esc(p.description||'')}</div>
            <div style="font-size:9px;color:#64748b">${(p.apps||[]).map(esc).join(', ')}</div>
            <button class="app-bar-btn" data-install="${esc(p.id)}" style="margin-top:8px">Instalar pacote</button>
          </div>`).join('') || '<div style="color:#94a3b8">Nenhum pacote encontrado.</div>';
        $('as_flops').querySelectorAll('[data-install]').forEach(btn=>btn.onclick=async ()=>{
          btn.disabled=true; btn.textContent='Instalando...';
          const r = await fetch('/api/flops/install',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:btn.dataset.install})}).then(r=>r.json()).catch(e=>({error:e.message}));
          status(r.error ? `Erro: ${r.error}` : `Pacote instalado: ${(r.installed||[]).join(', ') || btn.dataset.install}`);
          await BackendFS.fetchAll();
          btn.disabled=false; btn.textContent='Instalar pacote';
        });
      } catch (err) {
        $('as_flops').innerHTML = `<div style="color:#fca5a5">Falha ao carregar pacotes: ${esc(err.message)}</div>`;
      }
    }

    $('as_refresh').onclick = render;
    $('as_q').addEventListener('input', render);
    render();
  }
});