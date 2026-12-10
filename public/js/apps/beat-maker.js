import { defineApp } from '../core/app-registry.js';

const I = {
  drum:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"><ellipse cx="12" cy="7" rx="7" ry="3"/><path d="M5 7v7c0 1.7 3.1 3 7 3s7-1.3 7-3V7"/><path d="M5 11c0 1.7 3.1 3 7 3s7-1.3 7-3"/></svg>',
  play:'<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M8 5l11 7-11 7z"/></svg>',
  stop:'<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><rect x="7" y="7" width="10" height="10" rx="1.5"/></svg>'
};

defineApp('beat-maker', {
  render(containerId) {
    const el = document.getElementById(containerId);
    el.innerHTML = `
      <div class="app-root" style="height:100%;display:flex;flex-direction:column;background:#140b1f;color:#f5f3ff">
        <div class="app-toolbar" style="gap:8px;flex-wrap:wrap">
          <span class="qz-badge" style="display:inline-flex;align-items:center;gap:6px">${I.drum} QUINZUO BEAT MAKER</span>
          <button class="app-bar-btn" id="bm_play">${I.play} Play</button>
          <button class="app-bar-btn" id="bm_stop">${I.stop} Stop</button>
          <button class="app-bar-btn" id="bm_clear">Limpar</button>
          <label style="font-size:10px;color:#c4b5fd">BPM <input id="bm_bpm" type="number" min="60" max="200" value="95" class="qz-input" style="width:72px"></label>
          <label style="font-size:10px;color:#c4b5fd">Swing <input id="bm_swing" type="range" min="0" max="0.06" step="0.005" value="0" style="width:90px"></label>
        </div>
        <div style="display:grid;grid-template-columns:280px 1fr;flex:1;min-height:0">
          <div style="padding:12px;border-right:1px solid #3b2a5a;background:#120a1d;overflow:auto">
            <div style="font-size:11px;font-weight:800;color:#f0abfc;margin-bottom:8px">Pads</div>
            <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:8px" id="bm_pads"></div>
            <div style="margin-top:14px;font-size:10px;color:#a78bfa;line-height:1.6">Pads tocam ao vivo. Sequenciador 16 passos para Kick, Snare, Hi-Hat e Clap. Ícones SVG e engine WebAudio.</div>
          </div>
          <div style="padding:12px;overflow:auto">
            <div style="font-size:11px;font-weight:800;color:#67e8f9;margin-bottom:8px">Sequenciador</div>
            <div id="bm_grid" style="display:grid;grid-template-columns:90px repeat(16,1fr);gap:4px;align-items:center"></div>
          </div>
        </div>
        <div class="app-log" id="bm_status">Pronto. Faça seu beat.</div>
      </div>`;
    const $ = (id) => el.querySelector('#'+id);
    const tracks = [
      {name:'Kick', color:'#22d3ee', play:(ctx,when)=>drumKick(ctx,when)},
      {name:'Snare', color:'#f472b6', play:(ctx,when)=>drumSnare(ctx,when)},
      {name:'Hi-Hat', color:'#facc15', play:(ctx,when)=>drumHat(ctx,when)},
      {name:'Clap', color:'#a78bfa', play:(ctx,when)=>drumClap(ctx,when)},
    ];
    const steps=16;
    const grid = $('bm_grid');
    const pads = $('bm_pads');
    const state = {ctx:null, playing:false, timer:null, step:0, cells:new Map()};

    function key(t,s){ return `${t}:${s}`; }
    function ensureCtx(){ if(!state.ctx) state.ctx = new (window.AudioContext||window.webkitAudioContext)(); return state.ctx; }

    function noise(ctx, duration){
      const buffer = ctx.createBuffer(1, ctx.sampleRate*duration, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for(let i=0;i<data.length;i++) data[i]=Math.random()*2-1;
      const src = ctx.createBufferSource(); src.buffer=buffer; return src;
    }
    function drumKick(ctx, when){
      const o=ctx.createOscillator(); const g=ctx.createGain();
      o.type='sine'; o.frequency.setValueAtTime(140, when); o.frequency.exponentialRampToValueAtTime(35, when+0.12);
      g.gain.setValueAtTime(0.9, when); g.gain.exponentialRampToValueAtTime(0.0001, when+0.35);
      o.connect(g); g.connect(ctx.destination); o.start(when); o.stop(when+0.4);
    }
    function drumSnare(ctx, when){
      const n=noise(ctx,0.2); const ng=ctx.createGain(); const hp=ctx.createBiquadFilter(); hp.type='highpass'; hp.frequency.value=1200;
      ng.gain.setValueAtTime(0.7, when); ng.gain.exponentialRampToValueAtTime(0.0001, when+0.18);
      n.connect(hp); hp.connect(ng); ng.connect(ctx.destination); n.start(when); n.stop(when+0.2);
      const o=ctx.createOscillator(); const g=ctx.createGain(); o.type='triangle'; o.frequency.setValueAtTime(220,when);
      g.gain.setValueAtTime(0.35,when); g.gain.exponentialRampToValueAtTime(0.0001,when+0.12); o.connect(g); g.connect(ctx.destination); o.start(when); o.stop(when+0.13);
    }
    function drumHat(ctx, when){
      const n=noise(ctx,0.05); const g=ctx.createGain(); const hp=ctx.createBiquadFilter(); hp.type='highpass'; hp.frequency.value=6000;
      g.gain.setValueAtTime(0.35,when); g.gain.exponentialRampToValueAtTime(0.0001,when+0.04); n.connect(hp); hp.connect(g); g.connect(ctx.destination); n.start(when); n.stop(when+0.05);
    }
    function drumClap(ctx, when){
      [0,0.01,0.02].forEach((off)=>{
        const n=noise(ctx,0.08); const g=ctx.createGain(); const bp=ctx.createBiquadFilter(); bp.type='bandpass'; bp.frequency.value=1800;
        g.gain.setValueAtTime(0.35, when+off); g.gain.exponentialRampToValueAtTime(0.0001, when+off+0.07);
        n.connect(bp); bp.connect(g); g.connect(ctx.destination); n.start(when+off); n.stop(when+off+0.08);
      });
    }

    tracks.forEach((t)=>{
      const pad = document.createElement('button');
      pad.className='app-bar-btn';
      pad.style.cssText=`height:72px;border:1px solid ${t.color};background:rgba(255,255,255,.03);color:${t.color};font-weight:800`;
      pad.textContent = t.name;
      pad.onclick = async ()=>{ const ctx=ensureCtx(); if(ctx.state==='suspended') await ctx.resume(); t.play(ctx, ctx.currentTime); };
      pads.appendChild(pad);
    });

    function build(){
      grid.innerHTML='';
      tracks.forEach((t,ti)=>{
        const label = document.createElement('div'); label.textContent=t.name; label.style.cssText=`font-size:11px;font-weight:700;color:${t.color}`; grid.appendChild(label);
        for(let s=0;s<steps;s++){
          const b=document.createElement('button');
          b.style.cssText='height:30px;border-radius:7px;border:1px solid #3b2a5a;background:#1a1028;cursor:pointer';
          b.onclick=()=>{ const k=key(ti,s); const on=!state.cells.get(k); state.cells.set(k,on); b.style.background=on?t.color:'#1a1028'; b.style.boxShadow=on?`0 0 14px ${t.color}66`:'none'; };
          grid.appendChild(b);
        }
      });
    }
    function renderPlayhead(){
      const buttons = [...grid.querySelectorAll('button')];
      buttons.forEach((b,idx)=>{ const s = idx % steps; b.style.outline = (state.playing && s===state.step)?'2px solid #fff':'none'; });
    }
    function tick(){
      const ctx=ensureCtx();
      const swing = Number($('bm_swing').value||0);
      const when = ctx.currentTime + ((state.step%2===1)?swing:0);
      tracks.forEach((t,ti)=>{ if(state.cells.get(key(ti,state.step))) t.play(ctx, when); });
      renderPlayhead();
      state.step = (state.step+1)%steps;
    }
    $('bm_play').onclick = async ()=>{
      const ctx=ensureCtx(); if(ctx.state==='suspended') await ctx.resume();
      if(state.playing) return; state.playing=true; state.step=0; tick();
      const interval = (60_000/Math.max(60, Number($('bm_bpm').value||95)))/4;
      state.timer=setInterval(tick, interval);
      $('bm_status').textContent='Tocando beat...';
    };
    $('bm_stop').onclick = ()=>{ state.playing=false; clearInterval(state.timer); state.timer=null; renderPlayhead(); $('bm_status').textContent='Parado.'; };
    $('bm_clear').onclick = ()=>{ state.cells.clear(); build(); $('bm_status').textContent='Sequência limpa.'; };

    build();
    // preset simples
    [0,4,8,12].forEach(s=>state.cells.set(key(0,s),true));
    [4,12].forEach(s=>state.cells.set(key(1,s),true));
    [0,2,4,6,8,10,12,14].forEach(s=>state.cells.set(key(2,s),true));
    build();
    // reaplica preset visual
    [0,4,8,12].forEach(s=>state.cells.set(key(0,s),true));
    [4,12].forEach(s=>state.cells.set(key(1,s),true));
    [0,2,4,6,8,10,12,14].forEach(s=>state.cells.set(key(2,s),true));
    // paint
    grid.innerHTML=''; tracks.forEach((t,ti)=>{ const label=document.createElement('div'); label.textContent=t.name; label.style.cssText=`font-size:11px;font-weight:700;color:${t.color}`; grid.appendChild(label); for(let s=0;s<steps;s++){ const b=document.createElement('button'); const on=!!state.cells.get(key(ti,s)); b.style.cssText=`height:30px;border-radius:7px;border:1px solid #3b2a5a;background:${on?t.color:'#1a1028'};cursor:pointer;${on?`box-shadow:0 0 14px ${t.color}66`:''}`; b.onclick=()=>{ const k=key(ti,s); const nv=!state.cells.get(k); state.cells.set(k,nv); b.style.background=nv?t.color:'#1a1028'; b.style.boxShadow=nv?`0 0 14px ${t.color}66`:'none'; }; grid.appendChild(b);} });
  }
});