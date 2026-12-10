import { defineApp } from '../core/app-registry.js';
import { state, cogStats } from '../core/state.js';
import { BackendFS } from '../core/fs.js';
import { HQAudio } from '../core/audio.js';
import { openApp } from '../core/window-manager.js';
import { getSettings, saveSettings } from '../core/settings.js';
import { Kernel } from '../kernel/cognitive-kernel.js';

defineApp('terminal', {
    render(containerId) {
        const el = document.getElementById(containerId);
        el.innerHTML = `
            <div class="term-screen" id="term_screen">
                <div style="border-bottom:1px solid #14532d;padding-bottom:8px;margin-bottom:8px">
                    <b>Hanora Quinzerita Terminal</b> · Quinzuo OS 5.8<br>
                    <span style="color:#22c55e">hanora quinzerita: <b>up uuppp</b> ✨</span><br>
                    <span style="color:#86efac">Linux-like + JS. Digite <b>help</b>. <b>sudo su</b> ativa modo Baile Funk.</span>
                </div>
                <div class="term-output" id="term_out"></div>
                <div class="term-prompt">
                    <span id="term_prompt">quinzuo@os:~$</span>
                    <input type="text" id="term_in" autocomplete="off" spellcheck="false" placeholder="help | ls | cd | whoami | sudo su | js 1+1">
                </div>
            </div>`;

        const input = el.querySelector('#term_in');
        const out = el.querySelector('#term_out');
        const promptEl = el.querySelector('#term_prompt');
        const history = [];
        let histIndex = 0;
        let cwd = '/home/quinzuo';
        let isRoot = false;

        const dirs = new Set(['/', '/home', '/home/quinzuo', '/etc', '/bin', '/usr', '/usr/bin', '/tmp', '/var']);

        function esc(text) { return String(text ?? ''); }
        function print(text, cls = '') {
            const div = document.createElement('div');
            if (cls) div.className = cls;
            div.textContent = esc(text);
            out.appendChild(div);
            out.scrollTop = out.scrollHeight;
        }
        function promptText() { return `${isRoot ? 'root' : 'quinzuo'}@quinzuo-os:${cwd === '/home/quinzuo' ? '~' : cwd}${isRoot ? '#' : '$'}`; }
        function syncPrompt() { promptEl.textContent = promptText(); }

        function resolvePath(target) {
            if (!target || target === '~') return '/home/quinzuo';
            let p = target.startsWith('/') ? target : (cwd === '/' ? `/${target}` : `${cwd}/${target}`);
            const parts = [];
            for (const part of p.split('/')) {
                if (!part || part === '.') continue;
                if (part === '..') parts.pop();
                else parts.push(part);
            }
            return '/' + parts.join('/');
        }

        function fileForPath(path) {
            const name = path.split('/').pop();
            return state.files.find((f) => f.name === name || String(f.id) === name || f.name === path);
        }

        function listDir(path) {
            if (path === '/vhd' || path === '/home/quinzuo/vhd') return state.files.map((f) => f.name);
            const children = [];
            for (const d of dirs) {
                if (d !== path && d.startsWith(path === '/' ? '/' : path + '/') && !d.slice((path === '/' ? '' : path).length + 1).includes('/')) {
                    children.push(d.split('/').pop() + '/');
                }
            }
            if (path === '/' || path === '/home' || path === '/home/quinzuo') {
                if (path !== '/home/quinzuo') children.push('quinzuo/');
                if (path === '/') ['home/', 'etc/', 'bin/', 'usr/', 'tmp/', 'var/', 'vhd/'].forEach((x) => { if (!children.includes(x)) children.push(x); });
                if (path === '/home/quinzuo') {
                    children.push('vhd/');
                    state.files.slice(0, 30).forEach((f) => children.push(f.name));
                }
            }
            return [...new Set(children)].sort();
        }

        async function run(raw) {
            const cmd = raw.trim();
            if (!cmd) return;
            history.push(cmd);
            histIndex = history.length;
            print(`${promptText()} ${cmd}`, 'text-emerald-300');

            const [name, ...args] = cmd.split(/\s+/);
            const rest = cmd.slice(name.length).trim();
            const lower = name.toLowerCase();

            switch (lower) {
                case 'clear': out.innerHTML = ''; return;
                case 'help':
                    print([
                        'HANORA QUINZERITA · comandos:',
                        'SISTEMA: help clear history date whoami id uname hostname uptime neofetch ps top free df env echo pwd',
                        'ARQUIVOS: ls cd mkdir touch cat rm cp mv chmod head tail grep find',
                        'APPS: open <app> qnz <id> cortex kernel bios config flops',
                        'REDE: curl <url> whois/whoiis <dominio> ping <host>',
                        'IA: ia <prompt> (HuggingFace aberta) | ia-model <modelo>',
                        'WEB: envolver -i <site/url> (cria embed; avisa se não suportar)',
                        'EDITOR: nano <arquivo> (abre bloco de notas)',
                        'JS: js <código> | inject <código> | eval <código>',
                        'PODER: sudo <cmd> | sudo su (modo baile funk) | su',
                        'OUTROS: hanora / up (mensagem da Hanora Quinzerita)'
                    ].join('\n'));
                    return;
                case 'hanora':
                case 'up':
                case 'uup':
                case 'uuppp':
                    print('hanora quinzerita: up up uup... up uuppp! 💗');
                    print('carregando energia... 100%');
                    return;
                case 'history': print(history.map((h, i) => `${i + 1}  ${h}`).join('\n') || '(vazio)'); return;
                case 'date': print(new Date().toString()); return;
                case 'whoami': print(isRoot ? 'root' : 'quinzuo'); return;
                case 'id': print(isRoot ? 'uid=0(root) gid=0(root) grupos=0(root)' : 'uid=1000(quinzuo) gid=1000(quinzuo) grupos=1000(quinzuo),27(sudo),dialout,quinzeta'); return;
                case 'hostname': print('quinzuo-os'); return;
                case 'uname':
                    if (args.includes('-a') || args.includes('--all')) print('QuinzuoOS quinzuo-os 5.8.0 Cognitive-VM wasm64 Quinzuo/Feminino');
                    else print('QuinzuoOS');
                    return;
                case 'pwd': print(cwd); return;
                case 'uptime': print(` ${new Date().toLocaleTimeString('pt-BR')} up ${Math.floor((Date.now() - state.startTime) / 60)} min,  1 user,  load average: 0.${Math.floor(cogStats.baseCap * 10)}, 0.12, 0.05`); return;
                case 'ps': print('  PID TTY          TIME CMD\n    1 ?        00:00:01 cognitive-vm\n   42 ?        00:00:00 quinzuo-ui\n   88 ?        00:00:00 quinzeta-db\n  120 pts/0    00:00:00 hanora-qsh'); return;
                case 'top': print(`top - ${new Date().toLocaleTimeString('pt-BR')} up ${Math.floor((Date.now() - state.startTime) / 60)} min\nTasks: ${4 + state.windows.length} total, 1 running\n%Cpu(s): ${(cogStats.baseCap * 6).toFixed(1)} us, 1.0 sy\nMiB Mem : ${getSettings().memory} total, ${Math.max(128, getSettings().memory - 1024)} free\nCapacidade cognitiva: ${cogStats.baseCap}/10`); return;
                case 'free': {
                    const total = getSettings().memory;
                    const used = Math.min(total - 128, 1024 + state.files.length * 4);
                    print(`              total        used        free\nMem:        ${String(total).padStart(7)}     ${String(used).padStart(7)}     ${String(total-used).padStart(7)}\nVHD:        arquivos ${state.files.length}`);
                    return;
                }
                case 'df': print(`Filesystem     1K-blocks  Used Available Use% Mounted on\nquinzuo-vhd        65536  ${state.files.length * 8}     ${65536 - state.files.length * 8}   1% /vhd\ncognitive-vm       10240  2048      8192  20% /`); return;
                case 'env': print(`USER=${isRoot ? 'root' : 'quinzuo'}\nHOME=/home/quinzuo\nSHELL=/bin/hanora-qsh\nLANG=pt_BR.UTF-8\nTHEME=${getSettings().theme}\nQUINZETA_DB=${getSettings().quinzetaDB ? 'enabled' : 'disabled'}\nPATH=/usr/bin:/bin:/usr/local/bin`); return;
                case 'echo': print(args.join(' ').replace(/\$USER/g, isRoot ? 'root' : 'quinzuo').replace(/\$HOME/g, '/home/quinzuo').replace(/\$PWD/g, cwd)); return;
                case 'neofetch':
                    print(`       /\\        quinzuo@quinzuo-os\n      /  \\       -------------------\n     /\\   \\      OS: Quinzuo OS Static 5.8\n    /      \\     Kernel: Cognitive-VM (WebAssembly)\n   /   ,,   \\    Córtex: ${cogStats.cortex}\n  /   |  |   \\   Capacidade: ${cogStats.baseCap}\n /_-''    ''-_\\  Shell: hanora-qsh\n                 Terminal: Hanora Quinzerita\n                 Tema: ${getSettings().theme}`, 'text-cyan-200');
                    return;
                case 'ls': {
                    const target = args.find((a) => !a.startsWith('-')) || (args.includes('-a') ? cwd : cwd);
                    const p = resolvePath(target === cwd ? cwd : target);
                    if (p === '/vhd' || p === '/home/quinzuo/vhd') {
                        const list = state.files;
                        print(list.map((f) => `${String(f.id).padStart(4)}  ${f.is_url ? 'url ' : 'fil '} ${f.name}`).join('\n') || '(vazio)');
                        return;
                    }
                    const items = listDir(p);
                    print(items.length ? items.join('  ') : '(vazio)');
                    return;
                }
                case 'cd': {
                    const p = resolvePath(args[0] || '~');
                    if (dirs.has(p) || p === '/vhd' || p === '/home/quinzuo/vhd') { cwd = p; syncPrompt(); }
                    else { const f = fileForPath(p); if (f) print(`cd: ${args[0]}: não é um diretório`); else print(`cd: ${args[0]}: diretório não encontrado`); }
                    return;
                }
                case 'mkdir': {
                    if (!args[0]) { print('uso: mkdir <nome>'); return; }
                    dirs.add(resolvePath(args[0]));
                    print(`diretório criado: ${resolvePath(args[0])}`);
                    return;
                }
                case 'touch': {
                    if (!args[0]) { print('uso: touch <nome>'); return; }
                    const r = await BackendFS.saveFile(args[0], 'text/plain', '', false);
                    print(r ? `criado: ${args[0]}` : 'falha ao criar');
                    return;
                }
                case 'cat': {
                    const f = state.files.find((x) => String(x.id) === args[0] || x.name === args[0]);
                    if (f) { print(String(f.content).slice(0, 20000)); return; }
                    if (args[0] === '/etc/os-release') { print('NAME="Quinzuo OS"\nVERSION="5.8"\nID=quinzuo\nPRETTY_NAME="Quinzuo OS Static 5.8"'); return; }
                    print(`cat: ${args[0] || ''}: arquivo não encontrado`);
                    return;
                }
                case 'rm': {
                    if (!args[0]) { print('uso: rm <arquivo|id>'); return; }
                    const f = state.files.find((x) => String(x.id) === args[0] || x.name === args[0]);
                    if (!f) { print(`rm: ${args[0]}: inexistente`); return; }
                    await BackendFS.trashFile(f.id);
                    print(`removido (lixeira): ${f.name}`);
                    return;
                }
                case 'cp':
                case 'mv': {
                    if (args.length < 2) { print(`uso: ${lower} <origem> <destino>`); return; }
                    const f = state.files.find((x) => String(x.id) === args[0] || x.name === args[0]);
                    if (!f) { print(`${lower}: ${args[0]}: não encontrado`); return; }
                    await BackendFS.saveFile(args[1], f.type, f.content, false);
                    if (lower === 'mv') await BackendFS.trashFile(f.id);
                    print(`${lower === 'cp' ? 'copiado' : 'movido'}: ${f.name} -> ${args[1]}`);
                    return;
                }
                case 'chmod': {
                    if (args.length < 2) { print('uso: chmod <modo> <arquivo>'); return; }
                    print(`permissões de '${args[1]}' alteradas para ${args[0]} (simulado)`);
                    return;
                }
                case 'head':
                case 'tail': {
                    const f = state.files.find((x) => String(x.id) === args[0] || x.name === args[0]);
                    if (!f) { print(`${lower}: ${args[0] || ''}: arquivo não encontrado`); return; }
                    const lines = String(f.content || '').split(/\r?\n/);
                    const n = 10;
                    print((lower === 'head' ? lines.slice(0, n) : lines.slice(-n)).join('\n'));
                    return;
                }
                case 'grep': {
                    const pattern = args[0] || '';
                    const fileArg = args[1];
                    const files = fileArg ? state.files.filter((f) => f.name === fileArg || String(f.id) === fileArg) : state.files;
                    const hits = [];
                    for (const f of files) {
                        const lines = String(f.content || '').split(/\r?\n/);
                        lines.forEach((line, i) => { if (line.toLowerCase().includes(pattern.toLowerCase())) hits.push(`${f.name}:${i + 1}:${line}`); });
                    }
                    print(hits.slice(0, 80).join('\n') || '(sem correspondências)');
                    return;
                }
                case 'find': {
                    const q = (args[0] || '.').replace(/^\.\//, '');
                    const list = state.files.filter((f) => !q || q === '.' || f.name.includes(q)).map((f) => `./vhd/${f.name}`);
                    print(list.join('\n') || '(nada encontrado)');
                    return;
                }
                case 'nano':
                case 'vi':
                case 'vim': {
                    const file = state.files.find((f) => f.name === args[0] || String(f.id) === args[0]);
                    openApp('notepad', file || { name: args[0] || 'sem-nome.txt', content: '', type: 'text/plain' });
                    print(`abrindo ${args[0] || 'novo arquivo'} no editor...`);
                    return;
                }
                case 'write': {
                    const f = state.files.find((x) => String(x.id) === args[0]);
                    if (!f) { print('uso: write <id> <texto>'); return; }
                    const text = cmd.slice(cmd.indexOf(args[0]) + args[0].length).trim();
                    await BackendFS.updateFile(f.id, { content: text });
                    print(`gravado em ${f.name}`);
                    return;
                }
                case 'rename': {
                    const f = state.files.find((x) => String(x.id) === args[0]);
                    if (!f || !args[1]) { print('uso: rename <id> <novo nome>'); return; }
                    await BackendFS.renameFile(f.id, args[1]);
                    print(`${f.name} → ${args[1]}`);
                    return;
                }
                case 'open': { openApp(args.join('-') || 'cortex'); print(`abrindo ${args.join('-') || 'cortex'}`); return; }
                case 'cortex': openApp('cortex'); return;
                case 'kernel': print(`Kernel v${Kernel.versao()} · base ${Kernel.capacidadeBase()} · ciclos ${Kernel.ciclos()}`); return;
                case 'bios': openApp('bios'); return;
                case 'config': openApp('config'); return;
                case 'flops': openApp('floppy'); return;
                case 'qnz': {
                    const f = state.files.find((x) => String(x.id) === args[0] || x.name.includes(args[0] || ''));
                    if (!f) { print('qnz: arquivo não encontrado'); return; }
                    openApp('qnz-runner', f);
                    return;
                }
                case 'sudo': {
                    if (args[0] === 'su' || (args[0] === '-i') || args.length === 0) {
                        isRoot = true;
                        syncPrompt();
                        await saveSettings({ theme: 'funk' });
                        print('hanora quinzerita: up up uuppp! modo Baile Funk liberado. 🔥');
                        print('root@quinzuo-os: autonomia progressiva total ativada.');
                        return;
                    }
                    // executa comando "como root"
                    const asRoot = isRoot;
                    isRoot = true;
                    syncPrompt();
                    await run(args.join(' '));
                    if (!asRoot) { isRoot = false; syncPrompt(); }
                    return;
                }
                case 'su': {
                    isRoot = !isRoot;
                    syncPrompt();
                    print(isRoot ? 'root ativado.' : 'voltou para quinzuo.');
                    return;
                }
                case 'ping': {
                    const host = args[0] || 'localhost';
                    print(`PING ${host} (quinzuo-net) 56 bytes`);
                    for (let i = 1; i <= 4; i++) print(`64 bytes from ${host}: icmp_seq=${i} ttl=64 time=${(Math.random()*10+1).toFixed(1)} ms`);
                    print(`--- ${host} ping statistics ---\n4 packets transmitted, 4 received, 0% packet loss`);
                    return;
                }
                case 'js':
                case 'eval': {
                    try {
                        const logs = [];
                        const fakeConsole = { log: (...a) => logs.push(a.map(String).join(' ')), warn: (...a) => logs.push('⚠ ' + a.map(String).join(' ')), error: (...a) => logs.push('✖ ' + a.map(String).join(' ')) };
                        const fn = new Function('console', 'Quinzuo', 'cogStats', `"use strict";\n${rest}`);
                        const result = fn(fakeConsole, state, cogStats);
                        print(logs.join('\n') + (result !== undefined ? `\n→ ${String(result)}` : ''), 'text-fuchsia-300');
                    } catch (err) { print(`JS Error: ${err.message}`, 'text-red-400'); }
                    return;
                }
                case 'inject': {
                    const frames = [...document.querySelectorAll('iframe[data-qnz="1"]')];
                    frames.forEach((frame) => frame.contentWindow.postMessage({ type: 'QZ_INJECT', code: rest }, '*'));
                    print(`código injetado em ${frames.length} janela(s) .QNZ.`, 'text-fuchsia-300');
                    return;
                }
                case 'curl': {
                    if (!args[0]) { print('uso: curl <url>'); return; }
                    print('consultando...');
                    const res = await fetch('/api/net/curl', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url: args[0] }) }).then((r) => r.json());
                    print(res.error ? `curl: ${res.error}` : (res.body || '').slice(0, 20000));
                    return;
                }
                case 'whois':
                case 'whoiis': {
                    if (!args[0]) { print('uso: whois <dominio>'); return; }
                    print('consultando WHOIS...');
                    const res = await fetch('/api/net/whois', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ domain: args[0] }) }).then((r) => r.json());
                    print(res.error ? `whois: ${res.error}` : (res.body || '').slice(0, 20000));
                    return;
                }
                case 'ia':
                case 'hf':
                case 'huggingface': {
                    const prompt = rest.trim();
                    if (!prompt) { print('uso: ia <prompt>  (usa HuggingFace Inference API aberta)'); return; }
                    const model = window.__qzHfModel || 'HuggingFaceH4/zephyr-7b-beta';
                    print(`hanora quinzerita conectando IA (${model})...`);
                    try {
                        const res = await fetch(`https://api-inference.huggingface.co/models/${encodeURIComponent(model)}`, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ inputs: prompt, parameters: { max_new_tokens: 180, return_full_text: false } })
                        });
                        const data = await res.json().catch(() => ({}));
                        if (!res.ok) {
                            const msg = data?.error || `HTTP ${res.status}`;
                            print(`IA: ${msg}`);
                            print('Aviso: a API pública pode exigir token/modelo carregado. Tente: ia-model gpt2 ou defina window.__qzHfModel.');
                            return;
                        }
                        const text = Array.isArray(data) ? (data[0]?.generated_text || data[0]?.translation_text || JSON.stringify(data[0])) : (data.generated_text || JSON.stringify(data));
                        print(String(text || '(sem resposta)').trim());
                    } catch (err) {
                        print(`IA: falha na conexão (${err.message}).`);
                    }
                    return;
                }
                case 'ia-model': {
                    if (!args[0]) { print(`modelo atual: ${window.__qzHfModel || 'HuggingFaceH4/zephyr-7b-beta'}`); return; }
                    window.__qzHfModel = args.join(' ').trim();
                    print(`modelo IA definido: ${window.__qzHfModel}`);
                    return;
                }
                case 'envolver': {
                    const i = args.indexOf('-i');
                    const site = i >= 0 ? args.slice(i + 1).join(' ').trim() : args.join(' ').trim();
                    if (!site) { print('uso: envolver -i <site/url>'); return; }
                    const url = /^https?:\/\//i.test(site) ? site : `https://${site}`;
                    openApp('embed', { url, name: url, content: url });
                    print(`envolver: abrindo app Embed para ${url}`);
                    print('aviso: se o site bloquear iframe, o app mostrará a mensagem de sem suporte.');
                    return;
                }
            }

            try {
                const res = await fetch('/api/terminal', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ command: cmd }) }).then((r) => r.json());
                print(res.output || '');
            } catch (_) { print('Erro de conexão com o host.', 'text-red-400'); }
        }

        input.onkeydown = async (e) => {
            if (e.key === 'Enter') { const cmd = input.value; input.value = ''; await run(cmd); }
            else if (e.key === 'ArrowUp') { e.preventDefault(); histIndex = Math.max(0, histIndex - 1); input.value = history[histIndex] || ''; }
            else if (e.key === 'ArrowDown') { e.preventDefault(); histIndex = Math.min(history.length, histIndex + 1); input.value = history[histIndex] || ''; }
            else if (e.key === 'Tab') {
                e.preventDefault();
                const v = input.value;
                const parts = v.split(/\s+/);
                const last = parts[parts.length - 1] || '';
                const candidates = ['help','ls','cd','pwd','cat','mkdir','touch','rm','cp','mv','chmod','echo','grep','find','head','tail','whoami','id','uname','hostname','ps','top','free','df','env','nano','curl','whois','ping','sudo','su','clear','history','date','neofetch','open','js','inject','hanora','up']
                    .concat(state.files.map((f) => f.name));
                const match = candidates.find((c) => c.startsWith(last) && c !== last);
                if (match) { parts[parts.length - 1] = match; input.value = parts.join(' '); }
            }
        };
        el.querySelector('#term_screen').onclick = () => input.focus();
        syncPrompt();
        // Mensagem inicial da Hanora Quinzerita
        print('hanora quinzerita carregando... up... uup... uuppp!');
        print('Terminal pronto. Digite "help".');
        setTimeout(() => input.focus(), 150);
    }
});