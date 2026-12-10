import { defineApp } from '../core/app-registry.js';

const SVG = {
  music: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M9 18V5l10-2v13"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="16" r="2"/></svg>',
  play: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M8 5l11 7-11 7z"/></svg>',
  stop: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><rect x="7" y="7" width="10" height="10" rx="1.5"/></svg>',
  wave: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 12h2l2 7 4-14 4 14 2-7h4"/></svg>',
  export: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3v12"/><path d="M7 11l5 5 5-5"/><path d="M5 19h14"/></svg>',
};

defineApp('music-studio', {
  render(containerId) {
    const el = document.getElementById(containerId);
    el.innerHTML = `
      <div class="app-root" style="height:100%;display:flex;flex-direction:column;background:#0b1020;color:#e2e8f0">
        <div class="app-toolbar" style="gap:8px;flex-wrap:wrap">
          <span class="qz-badge" style="display:inline-flex;align-items:center;gap:6px">${SVG.music} QUINZUO MUSIC STUDIO</span>
          <button class="app-bar-btn" id="ms_play">${SVG.play} Play</button>
          <button class="app-bar-btn" id="ms_stop">${SVG.stop} Stop</button>
          <button class="app-bar-btn" id="ms_export">${SVG.export} Exportar WAV</button>
          <label style="font-size:10px;color:#94a3b8">BPM <input id="ms_bpm" type="number" min="60" max="220" value="120" class="qz-input" style="width:72px"></label>
          <label style="font-size:10px;color:#94a3b8">Onda
            <select id="ms_wave" class="qz-input"><option value="sine">Sine</option><option value="square">Square</option><option value="sawtooth">Saw</option><option value="triangle">Triangle</option></select>
          </label>
        </div>
        <div style="display:grid;grid-template-columns:280px 1fr;flex:1;min-height:0">
          <div style="padding:12px;border-right:1px solid #24324f;overflow:auto;background:#0f172a">
            <div style="font-size:11px;font-weight:800;color:#67e8f9;margin-bottom:8px;display:flex;align-items:center;gap:6px">${SVG.wave} Mixer</div>
            <label style="display:block;font-size:10px;color:#94a3b8;margin-bottom:8px">Volume master <input id="ms_vol" type="range" min="0" max="1" step="0.01" value="0.7" style="width:100%"></label>
            <label style="display:block;font-size:10px;color:#94a3b8;margin-bottom:8px">Filtro (Hz) <input id="ms_cut" type="range" min="200" max="8000" step="50" value="4000" style="width:100%"></label>
            <label style="display:block;font-size:10px;color:#94a3b8;margin-bottom:8px">Attack <input id="ms_atk" type="range" min="0.01" max="0.5" step="0.01" value="0.02" style="width:100%"></label>
            <label style="display:block;font-size:10px;color:#94a3b8;margin-bottom:8px">Release <input id="ms_rel" type="range" min="0.05" max="1.5" step="0.01" value="0.25" style="width:100%"></label>
            <div style="font-size:10px;color:#64748b;line-height:1.6">Clique nas notas para montar a melodia. Editor profissional leve: sintetizador WebAudio, mixer, BPM e exportação WAV.</div>
          </div>
          <div style="padding:12px;overflow:auto">
            <div style="font-size:11px;font-weight:800;color:#f9a8d4;margin-bottom:8px">Piano roll (16 passos)</div>
            <div id="ms_grid" style="display:grid;grid-template-columns:70px repeat(16,1fr);gap:4px;align-items:center"></div>
          </div>
        </div>
        <div class="app-log" id="ms_status">Pronto.</div>
      </div>`;
    const $ = (id) => el.querySelector('#'+id);
    const notes = [
      ['C5',523.25],['B4',493.88],['A4',440],['G4',392],['F4',349.23],['E4',329.63],['D4',293.66],['C4',261.63]
    ];
    const steps = 16;
    const grid = $('ms_grid');
    const state = { playing:false, ctx:null, timer:null, step:0, cells:new Map() };

    function key(n,s){ return `${n}:${s}`; }
    function build() {
      grid.innerHTML='';
      notes.forEach(([name,freq]) => {
        const label = document.createElement('div');
        label.textContent = name;
        label.style.cssText='font-size:10px;color:#94a3b8;padding:4px';
        grid.appendChild(label);
        for(let s=0;s<steps;s++){
          const b=document.createElement('button');
          b.dataset.note=name; b.dataset.freq=freq; b.dataset.step=s;
          b.style.cssText='height:28px;border-radius:6px;border:1px solid #334155;background:#111827;cursor:pointer';
          b.onclick=()=>{ const k=key(name,s); const on=!state.cells.get(k); state.cells.set(k,on); b.style.background=on?'linear-gradient(180deg,#22d3ee,#8b5cf6)':'#111827'; b.style.boxShadow=on?'0 0 12px rgba(34,211,238,.35)':'none'; };
          grid.appendChild(b);
        }
      });
    }

    function ensureCtx() { if (!state.ctx) state.ctx = new (window.AudioContext||window.webkitAudioContext)(); return state.ctx; }
    function playTone(freq, duration, when=0) {
      const ctx = ensureCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      osc.type = $('ms_wave').value;
      osc.frequency.value = freq;
      filter.type='lowpass'; filter.frequency.value = Number($('ms_cut').value);
      const vol = Number($('ms_vol').value);
      const atk = Number($('ms_atk').value);
      const rel = Number($('ms_rel').value);
      const t0 = ctx.currentTime + when;
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0002,vol), t0 + atk);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration + rel);
      osc.connect(filter); filter.connect(gain); gain.connect(ctx.destination);
      osc.start(t0); osc.stop(t0 + duration + rel + 0.05);
    }

    function stepMs(){ return (60_000 / Math.max(60, Number($('ms_bpm').value||120))) / 4; }

    function renderPlayhead() {
      grid.querySelectorAll('button').forEach((b)=>{ const s=Number(b.dataset.step); b.style.outline = (state.playing && s===state.step)?'2px solid #f472b6':'none'; });
    }

    function tick() {
      notes.forEach(([name,freq]) => { if (state.cells.get(key(name,state.step))) playTone(freq, stepMs()/1000*0.85, 0); });
      renderPlayhead();
      state.step = (state.step + 1) % steps;
    }

    $('ms_play').onclick = async () => {
      const ctx = ensureCtx();
      if (ctx.state === 'suspended') await ctx.resume();
      if (state.playing) return;
      state.playing = true; state.step = 0; tick();
      state.timer = setInterval(tick, stepMs());
      $('ms_status').textContent = 'Tocando...';
    };
    $('ms_stop').onclick = () => { state.playing=false; clearInterval(state.timer); state.timer=null; renderPlayhead(); $('ms_status').textContent='Parado.'; };

    $('ms_export').onclick = async () => {
      // Exporta render simples offline via WebAudio OfflineAudioContext
      const bpm = Math.max(60, Number($('ms_bpm').value||120));
      const stepDur = 60 / bpm / 4;
      const total = stepDur * steps + 0.5;
      const off = new OfflineAudioContext(2, Math.ceil(44100 * total), 44100);
      for (let s=0;s<steps;s++){
        notes.forEach(([name,freq]) => {
          if (!state.cells.get(key(name,s))) return;
          const osc = off.createOscillator(); const gain = off.createGain(); const filter = off.createBiquadFilter();
          osc.type = $('ms_wave').value; osc.frequency.value=freq; filter.type='lowpass'; filter.frequency.value=Number($('ms_cut').value);
          const t0 = s*stepDur; const atk=Number($('ms_atk').value); const rel=Number($('ms_rel').value); const vol=Number($('ms_vol').value);
          gain.gain.setValueAtTime(0.0001,t0); gain.gain.exponentialRampToValueAtTime(Math.max(0.0002,vol), t0+atk); gain.gain.exponentialRampToValueAtTime(0.0001, t0+stepDur+rel);
          osc.connect(filter); filter.connect(gain); gain.connect(off.destination);
          osc.start(t0); osc.stop(t0+stepDur+rel+0.05);
        });
      }
      const buffer = await off.startRendering();
      const wav = audioBufferToWav(buffer);
      const blob = new Blob([wav], {type:'audio/wav'});
      const a = document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='quinzuo-music.wav'; a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),1500);
      $('ms_status').textContent='WAV exportado.';
    };

    function audioBufferToWav(buffer) {
      const numCh = buffer.numberOfChannels; const sampleRate = buffer.sampleRate; const format=1; const bitDepth=16;
      const samples = buffer.length * numCh; const blockAlign = numCh * bitDepth/8; const dataSize = samples * bitDepth/8;
      const ab = new ArrayBuffer(44 + dataSize); const view = new DataView(ab);
      const writeStr=(o,s)=>{for(let i=0;i<s.length;i++) view.setUint8(o+i,s.charCodeAt(i));};
      writeStr(0,'RIFF'); view.setUint32(4,36+dataSize,true); writeStr(8,'WAVE'); writeStr(12,'fmt '); view.setUint32(16,16,true);
      view.setUint16(20,format,true); view.setUint16(22,numCh,true); view.setUint32(24,sampleRate,true); view.setUint32(28,sampleRate*blockAlign,true);
      view.setUint16(32,blockAlign,true); view.setUint16(34,bitDepth,true); writeStr(36,'data'); view.setUint32(40,dataSize,true);
      let offset=44; const channels=[]; for(let i=0;i<numCh;i++) channels.push(buffer.getChannelData(i));
      for(let i=0;i<buffer.length;i++){ for(let ch=0;ch<numCh;ch++){ let s=Math.max(-1,Math.min(1,channels[ch][i])); view.setInt16(offset, s<0?s*0x8000:s*0x7fff, true); offset+=2; } }
      return ab;
    }

    build();
  }
});