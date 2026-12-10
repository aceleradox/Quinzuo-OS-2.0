import { defineApp } from '../core/app-registry.js';

const IC = {
  photo:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="9" r="1.5"/><path d="M21 16l-5-5-4 4-2-2-5 5"/></svg>',
  dl:'<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3v12"/><path d="M7 11l5 5 5-5"/><path d="M5 19h14"/></svg>',
  open:'<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 7h6l2 2h10v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>',
};

defineApp('photo-editor', {
  render(containerId, fileData) {
    const el = document.getElementById(containerId);
    el.innerHTML = `
      <div class="app-root" style="height:100%;display:flex;flex-direction:column;background:#0f172a;color:#e2e8f0">
        <div class="app-toolbar" style="gap:8px;flex-wrap:wrap">
          <span class="qz-badge" style="display:inline-flex;align-items:center;gap:6px">${IC.photo} QUINZUO PHOTO EDITOR PRO</span>
          <label class="app-bar-btn" style="cursor:pointer">${IC.open} Abrir<input id="pe_file" type="file" accept="image/*" style="display:none"></label>
          <button class="app-bar-btn" id="pe_save">${IC.dl} Exportar PNG</button>
          <button class="app-bar-btn" id="pe_reset">Reset</button>
          <button class="app-bar-btn" id="pe_fit">Ajustar</button>
        </div>
        <div style="display:grid;grid-template-columns:300px 1fr;flex:1;min-height:0">
          <div style="padding:12px;border-right:1px solid #334155;overflow:auto;background:#111c33">
            <div style="font-size:11px;font-weight:800;color:#67e8f9;margin-bottom:10px">Ajustes profissionais</div>
            ${slider('pe_bri','Brilho',100,0,200)}${slider('pe_con','Contraste',100,0,200)}${slider('pe_sat','Saturação',100,0,200)}
            ${slider('pe_hue','Matiz',0,0,360)}${slider('pe_blur','Blur',0,0,20)}${slider('pe_gray','P&B',0,0,100)}
            ${slider('pe_sep','Sépia',0,0,100)}${slider('pe_inv','Inverter',0,0,100)}
            <div style="margin-top:10px;font-size:11px;font-weight:800;color:#f9a8d4;margin-bottom:8px">Transformar</div>
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              <button class="app-bar-btn" id="pe_rot">Girar 90°</button>
              <button class="app-bar-btn" id="pe_flipx">Espelhar H</button>
              <button class="app-bar-btn" id="pe_flipy">Espelhar V</button>
            </div>
            <div style="margin-top:10px;font-size:11px;font-weight:800;color:#86efac;margin-bottom:8px">Presets</div>
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              <button class="app-bar-btn" data-preset="vivid">Vivo</button>
              <button class="app-bar-btn" data-preset="cinema">Cinema</button>
              <button class="app-bar-btn" data-preset="noir">Noir</button>
              <button class="app-bar-btn" data-preset="warm">Quente</button>
            </div>
          </div>
          <div style="display:flex;align-items:center;justify-content:center;min-height:0;overflow:auto;padding:16px;background:
            linear-gradient(45deg,#1e293b 25%,transparent 25%),linear-gradient(-45deg,#1e293b 25%,transparent 25%),linear-gradient(45deg,transparent 75%,#1e293b 75%),linear-gradient(-45deg,transparent 75%,#1e293b 75%);
            background-size:24px 24px;background-position:0 0,0 12px,12px -12px,-12px 0;">
            <canvas id="pe_canvas" style="max-width:100%;max-height:100%;border-radius:10px;box-shadow:0 10px 40px rgba(0,0,0,.45);background:#020617"></canvas>
          </div>
        </div>
        <div class="app-log" id="pe_status">Abra uma imagem para editar.</div>
      </div>`;
    const $ = (id) => el.querySelector('#'+id);
    const canvas = $('pe_canvas');
    const ctx = canvas.getContext('2d');
    const state = { img:null, rot:0, flipX:1, flipY:1, bri:100, con:100, sat:100, hue:0, blur:0, gray:0, sep:0, inv:0 };
    function slider(id,label,val,min,max){ return `<label style="display:block;font-size:10px;color:#94a3b8;margin-bottom:8px">${label} <span id="${id}_v" style="color:#67e8f9">${val}</span><input id="${id}" type="range" min="${min}" max="${max}" value="${val}" style="width:100%"></label>`; }

    function defaultImage() {
      const c = document.createElement('canvas'); c.width=1200; c.height=800; const g=c.getContext('2d');
      const grd=g.createLinearGradient(0,0,1200,800); grd.addColorStop(0,'#312e81'); grd.addColorStop(1,'#0f172a'); g.fillStyle=grd; g.fillRect(0,0,1200,800);
      g.fillStyle='#f472b6'; g.beginPath(); g.arc(900,280,180,0,Math.PI*2); g.fill();
      g.fillStyle='#22d3ee'; g.fillRect(120,480,960,120);
      g.fillStyle='#fff'; g.font='bold 84px Arial'; g.fillText('QUINZUO PHOTO', 160, 260);
      g.font='28px Arial'; g.fillStyle='#cbd5e1'; g.fillText('Abra uma imagem e edite com filtros profissionais', 160, 330);
      return c.toDataURL('image/png');
    }

    function loadSrc(src) {
      const img = new Image();
      img.onload = () => { state.img=img; draw(); $('pe_status').textContent = `Imagem carregada: ${img.width}x${img.height}`; };
      img.src = src;
    }

    function draw() {
      if (!state.img) return;
      const img = state.img;
      const rot = ((state.rot%360)+360)%360;
      const swap = rot===90 || rot===270;
      canvas.width = swap ? img.height : img.width;
      canvas.height = swap ? img.width : img.height;
      ctx.save();
      ctx.clearRect(0,0,canvas.width,canvas.height);
      ctx.filter = `brightness(${state.bri}%) contrast(${state.con}%) saturate(${state.sat}%) hue-rotate(${state.hue}deg) blur(${state.blur}px) grayscale(${state.gray}%) sepia(${state.sep}%) invert(${state.inv}%)`;
      ctx.translate(canvas.width/2, canvas.height/2);
      ctx.rotate(rot * Math.PI/180);
      ctx.scale(state.flipX, state.flipY);
      ctx.drawImage(img, -img.width/2, -img.height/2);
      ctx.restore();
    }

    function bindRange(id, key) {
      const input = $(id); const out = $(id+'_v');
      input.oninput = () => { state[key]=Number(input.value); if(out) out.textContent=input.value; draw(); };
    }
    ['bri','con','sat','hue','blur','gray','sep','inv'].forEach(k=>bindRange('pe_'+k,k));

    $('pe_file').onchange = (e) => { const f=e.target.files?.[0]; if(!f) return; const r=new FileReader(); r.onload=()=>loadSrc(r.result); r.readAsDataURL(f); };
    $('pe_save').onclick = () => { const a=document.createElement('a'); a.download='quinzuo-photo.png'; a.href=canvas.toDataURL('image/png'); a.click(); $('pe_status').textContent='PNG exportado.'; };
    $('pe_reset').onclick = () => { Object.assign(state,{rot:0,flipX:1,flipY:1,bri:100,con:100,sat:100,hue:0,blur:0,gray:0,sep:0,inv:0}); ['bri','con','sat','hue','blur','gray','sep','inv'].forEach(k=>{ $('pe_'+k).value=state[k]; $('pe_'+k+'_v').textContent=state[k]; }); draw(); };
    $('pe_rot').onclick = ()=>{ state.rot=(state.rot+90)%360; draw(); };
    $('pe_flipx').onclick = ()=>{ state.flipX*=-1; draw(); };
    $('pe_flipy').onclick = ()=>{ state.flipY*=-1; draw(); };
    $('pe_fit').onclick = ()=>draw();
    el.querySelectorAll('[data-preset]').forEach(btn=>btn.onclick=()=>{
      const p=btn.dataset.preset;
      const presets={ vivid:{bri:108,con:120,sat:145,hue:0,blur:0,gray:0,sep:0,inv:0}, cinema:{bri:98,con:130,sat:110,hue:350,blur:0,gray:10,sep:10,inv:0}, noir:{bri:105,con:140,sat:0,hue:0,blur:0,gray:100,sep:0,inv:0}, warm:{bri:106,con:108,sat:120,hue:12,blur:0,gray:0,sep:20,inv:0} };
      Object.assign(state,presets[p]||{}); ['bri','con','sat','hue','blur','gray','sep','inv'].forEach(k=>{ $('pe_'+k).value=state[k]; $('pe_'+k+'_v').textContent=state[k]; }); draw();
    });

    if (fileData && fileData.content && String(fileData.type||'').startsWith('image/')) loadSrc(fileData.content);
    else if (fileData && typeof fileData.content === 'string' && fileData.content.startsWith('data:image')) loadSrc(fileData.content);
    else loadSrc(defaultImage());
  }
});