import { defineApp } from '../core/app-registry.js';

function esc(s){ return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }

defineApp('bitcoin-p2p', {
  render(containerId) {
    const el = document.getElementById(containerId);
    el.innerHTML = `
      <div class="app-root" style="height:100%;display:flex;flex-direction:column;background:#0b1020;color:#e2e8f0">
        <div class="app-toolbar" style="gap:8px;flex-wrap:wrap">
          <span class="qz-badge">₿ BITCOIN P2P / ANCAP TOOLS</span>
          <button class="app-bar-btn" id="bp_tab_wallet">Carteira</button>
          <button class="app-bar-btn" id="bp_tab_p2p">P2P</button>
          <button class="app-bar-btn" id="bp_tab_ancap">Ancap Tools</button>
        </div>
        <div id="bp_body" style="flex:1;min-height:0;overflow:auto;padding:14px"></div>
        <div class="app-log" id="bp_log">Ferramentas locais. Não envia chaves para servidores.</div>
      </div>`;
    const $ = (id)=>el.querySelector('#'+id);
    const log = (t)=>{ $('bp_log').textContent = `[${new Date().toLocaleTimeString('pt-BR')}] ${t}`; };

    function walletView(){
      $('bp_body').innerHTML = `
        <div class="qz-card">
          <div class="qz-card-title">Carteira Bitcoin (local / educacional)</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px">
            <button class="app-bar-btn" id="bp_gen">Gerar seed local</button>
            <button class="app-bar-btn" id="bp_addr">Gerar endereço demo</button>
            <button class="app-bar-btn" id="bp_copy">Copiar</button>
          </div>
          <label style="font-size:10px;color:#94a3b8">Seed / chave local (não compartilhar)</label>
          <textarea id="bp_seed" class="code-editor" style="height:90px;border:1px solid #334155;border-radius:8px"></textarea>
          <label style="font-size:10px;color:#94a3b8;display:block;margin-top:8px">Endereço (demo)</label>
          <input id="bp_address" class="qz-input" style="width:100%" />
          <div style="margin-top:10px;font-size:10px;color:#94a3b8">Observação: geração local para estudo/UI. Para uso real, use carteira Bitcoin dedicada.</div>
        </div>`;
      $('bp_gen').onclick = async ()=>{
        const bytes = new Uint8Array(16); crypto.getRandomValues(bytes);
        const hex = [...bytes].map(b=>b.toString(16).padStart(2,'0')).join('');
        $('bp_seed').value = hex;
        log('Seed local gerada.');
      };
      $('bp_addr').onclick = async ()=>{
        const seed = $('bp_seed').value.trim() || String(Date.now());
        const enc = new TextEncoder().encode(seed);
        const hash = await crypto.subtle.digest('SHA-256', enc);
        const b = [...new Uint8Array(hash)].map(x=>x.toString(16).padStart(2,'0')).join('');
        $('bp_address').value = 'bc1q' + b.slice(0, 38);
        log('Endereço demo gerado localmente.');
      };
      $('bp_copy').onclick = async ()=>{ const v=$('bp_address').value || $('bp_seed').value; try{ await navigator.clipboard.writeText(v); log('Copiado.'); }catch{ log('Não foi possível copiar.'); } };
    }

    function p2pView(){
      $('bp_body').innerHTML = `
        <div class="qz-card">
          <div class="qz-card-title">P2P local (BroadcastChannel)</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px">
            <input id="bp_room" class="qz-input" value="quinzuo-p2p" style="width:220px" />
            <button class="app-bar-btn" id="bp_join">Conectar sala</button>
            <button class="app-bar-btn" id="bp_ping">Ping peers</button>
          </div>
          <div style="display:flex;gap:8px;margin-bottom:10px">
            <input id="bp_msg" class="qz-input" style="flex:1" placeholder="mensagem P2P local..." />
            <button class="app-bar-btn" id="bp_send">Enviar</button>
          </div>
          <div id="bp_peerlog" style="background:#020617;border:1px solid #334155;border-radius:8px;padding:10px;min-height:220px;white-space:pre-wrap;font-size:11px"></div>
          <div style="margin-top:8px;font-size:10px;color:#94a3b8">Demonstração P2P local entre abas/janelas do mesmo navegador (BroadcastChannel). Sem servidor central de mensagens.</div>
        </div>`;
      let ch = null;
      const peerlog = $('bp_peerlog');
      const add = (m)=>{ peerlog.textContent += m + '\n'; peerlog.scrollTop = peerlog.scrollHeight; };
      $('bp_join').onclick = ()=>{
        if (ch) ch.close();
        const room = $('bp_room').value.trim() || 'quinzuo-p2p';
        ch = new BroadcastChannel(room);
        ch.onmessage = (ev)=> add(`peer: ${JSON.stringify(ev.data)}`);
        add(`conectado à sala ${room}`);
        log(`Sala P2P ${room} conectada.`);
      };
      $('bp_send').onclick = ()=>{ if(!ch) return add('conecte uma sala primeiro.'); const msg=$('bp_msg').value; ch.postMessage({type:'msg', msg, at:Date.now()}); add(`eu: ${msg}`); $('bp_msg').value=''; };
      $('bp_ping').onclick = ()=>{ if(!ch) return add('conecte uma sala primeiro.'); ch.postMessage({type:'ping', at:Date.now()}); add('ping enviado'); };
    }

    function ancapView(){
      $('bp_body').innerHTML = `
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
          <div class="qz-card">
            <div class="qz-card-title">Calculadora de inflação</div>
            <label style="font-size:10px;color:#94a3b8">Valor (R$) <input id="an_val" class="qz-input" type="number" value="1000" style="width:100%"></label>
            <label style="font-size:10px;color:#94a3b8">Inflação anual (%) <input id="an_inf" class="qz-input" type="number" value="10" style="width:100%"></label>
            <label style="font-size:10px;color:#94a3b8">Anos <input id="an_years" class="qz-input" type="number" value="5" style="width:100%"></label>
            <button class="app-bar-btn" id="an_calc" style="margin-top:8px">Calcular</button>
            <div id="an_out" style="margin-top:10px;font-size:12px;color:#cbd5e1"></div>
          </div>
          <div class="qz-card">
            <div class="qz-card-title">Ancap Tools</div>
            <ul style="font-size:12px;color:#cbd5e1;line-height:1.8;padding-left:18px">
              <li>₿ Calculadora de poder de compra</li>
              <li>🤝 Contratos voluntários (modelo local)</li>
              <li>🕸️ P2P local por BroadcastChannel</li>
              <li>🔐 Geração local de seed/endereço demo</li>
              <li>📜 Princípio: trocas voluntárias, sem coerção</li>
            </ul>
            <button class="app-bar-btn" id="an_contract">Gerar modelo de contrato</button>
            <pre id="an_contract_out" style="margin-top:10px;white-space:pre-wrap;font-size:10px;color:#94a3b8"></pre>
          </div>
        </div>`;
      $('an_calc').onclick = ()=>{
        const v=Number($('an_val').value||0), inf=Number($('an_inf').value||0)/100, y=Number($('an_years').value||0);
        const futureBuyingPower = v / Math.pow(1+inf, y);
        $('an_out').innerHTML = `Poder de compra após ${y} anos: <b style="color:#22d3ee">R$ ${futureBuyingPower.toFixed(2)}</b><br>Perda: <b style="color:#fda4af">R$ ${(v-futureBuyingPower).toFixed(2)}</b>`;
      };
      $('an_contract').onclick = ()=>{
        $('an_contract_out').textContent = `CONTRATO VOLUNTÁRIO (MODELO LOCAL)\n\nPartes: A e B\nObjeto: troca voluntária de bens/serviços\nPagamento: Bitcoin/P2P/valor acordado\nCláusula: ambas as partes concordam livremente, sem coerção.\nAssinaturas digitais: (gerar localmente)\nData: ${new Date().toLocaleString('pt-BR')}`;
      };
    }

    $('bp_tab_wallet').onclick = walletView;
    $('bp_tab_p2p').onclick = p2pView;
    $('bp_tab_ancap').onclick = ancapView;
    walletView();
  }
});