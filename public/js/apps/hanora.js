import { defineApp } from '../core/app-registry.js';

defineApp('hanora', {
  render(containerId) {
    const el = document.getElementById(containerId);
    el.innerHTML = `
      <div class="app-root" style="background:#04110a;color:#86efac;font-family:ui-monospace,monospace;display:flex;flex-direction:column;height:100%">
        <div style="padding:10px 12px;border-bottom:1px solid #14532d;color:#bbf7d0;font-weight:800">💗 Hanora Quinzerita Terminal</div>
        <div id="hanora_out" style="flex:1;overflow:auto;padding:12px;white-space:pre-wrap;line-height:1.6"></div>
        <div style="display:flex;gap:8px;padding:10px;border-top:1px solid #14532d">
          <span style="color:#4ade80">hanora@quinzuo:~$</span>
          <input id="hanora_in" style="flex:1;background:transparent;border:none;outline:none;color:#dcfce7;font:inherit" placeholder="digite up..." />
        </div>
      </div>`;
    const out = el.querySelector('#hanora_out');
    const input = el.querySelector('#hanora_in');
    const lines = [
      '[Hanora Quinzerita] inicializando...',
      '[Hanora Quinzerita] carregando vibe... ██████████ 100%',
      'hanora quinzerita: up...',
      'hanora quinzerita: up uup...',
      'hanora quinzerita: up up uup...',
      'hanora quinzerita: UP UUPPP! 💗',
      '',
      'Dica: digite "up", "hanora", "amor", ou "sudo su".'
    ];
    let i = 0;
    function print(t='') { out.textContent += t + '\n'; out.scrollTop = out.scrollHeight; }
    const timer = setInterval(() => {
      if (i < lines.length) { print(lines[i++]); }
      else { clearInterval(timer); }
    }, 450);

    async function run(cmdRaw) {
      const cmd = cmdRaw.trim();
      if (!cmd) return;
      print(`hanora@quinzuo:~$ ${cmd}`);
      const c = cmd.toLowerCase();
      if (c === 'up' || c === 'uup' || c === 'uuppp' || c.includes('up')) print('hanora quinzerita: up up uuppp!!! ✨');
      else if (c === 'hanora' || c === 'amor') print('hanora quinzerita: a-mo 💗');
      else if (c === 'clear') out.textContent = '';
      else if (c === 'help') print('comandos: up, hanora, amor, clear, sudo su, open terminal');
      else if (c === 'sudo su') {
        const { saveSettings } = await import('../core/settings.js');
        await saveSettings({ theme: 'funk' });
        print('hanora quinzerita: modo Baile Funk ativado! 🔥');
      } else if (c.startsWith('open ')) {
        const { openApp } = await import('../core/window-manager.js');
        openApp(cmd.slice(5).trim() || 'terminal');
        print('abrindo...');
      } else print('hanora quinzerita: hmm... tenta "up uuppp" 😌');
    }
    input.addEventListener('keydown', async (e) => { if (e.key === 'Enter') { const v = input.value; input.value=''; await run(v); } });
    setTimeout(()=>input.focus(), 200);
  }
});