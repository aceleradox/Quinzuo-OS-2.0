import { getSettings, saveSettings, resetSettings, DEFAULT_SETTINGS } from './settings.js';
import { HQAudio } from './audio.js';
import { state } from './state.js';

let uid = 0;

const NAV_ICONS = {
    boot: '<svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M8 1.5v5.5"/><path d="M4.5 3.6a5.5 5.5 0 1 0 7 0"/></svg>',
    cortex: '<svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.3"><rect x="4" y="4" width="8" height="8"/><path d="M6 1.5v2.5M10 1.5v2.5M6 12v2.5M10 12v2.5M1.5 6h2.5M1.5 10h2.5M12 6h2.5M12 10h2.5"/></svg>',
    seguranca: '<svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.3"><path d="M8 1.5 2.5 3.8v4c0 3.3 2.3 5.8 5.5 6.7 3.2-.9 5.5-3.4 5.5-6.7v-4L8 1.5Z"/></svg>',
    memoria: '<svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.3"><rect x="2" y="3" width="12" height="10"/><path d="M2 9.5h12M11 11.2h1"/></svg>',
    diag: '<svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.3"><path d="M1.5 9h3l1.8-4.5 2.4 7 1.8-4.5h4"/></svg>'
};

/** Renderiza a BIOS em tela cheia ou dentro de uma janela. */
export function showBIOS({ onBoot, onSetup } = {}) {
    const screen = document.getElementById('biosScreen');
    screen.classList.remove('hidden');
    screen.innerHTML = '';
    const shell = document.createElement('div');
    shell.className = 'bios-shell';
    screen.appendChild(shell);
    renderBiosForm(shell, { embedded: false, onBoot, onSetup });
    return shell;
}

export function hideBIOS() {
    document.getElementById('biosScreen').classList.add('hidden');
}

export function renderBiosForm(container, { embedded = true, onBoot, onSetup } = {}) {
    if (typeof container._biosCleanup === 'function') {
        container._biosCleanup();
        container._biosCleanup = null;
    }

    const s = getSettings();
    const p = `bios_${++uid}_`;

    if (embedded) container.classList.add('bios-shell', 'bios-embedded');

    container.innerHTML = `
        ${!embedded ? `
        <div class="bios-titlebar">
            <div class="bios-titlebar-left">
                <img src="/img/quinzuo-logo.svg" alt="" class="bios-win-logo-img" width="18" height="18" aria-hidden="true">
                <span class="bios-titlebar-text">Configurações de Inicialização — BelaNovaEFI · Quinzuo OS</span>
            </div>
            <div class="bios-titlebar-right">
                <span class="bios-status-pill"><span class="bios-status-dot"></span>Córtex Pré-Frontal Online</span>
                <div class="bios-win-captions" aria-hidden="true">
                    <span class="bios-win-caption">&#8211;</span>
                    <span class="bios-win-caption">&#9744;</span>
                    <button type="button" class="bios-win-caption is-close is-interactive" id="${p}titleBoot" title="Salvar e iniciar">&#10005;</button>
                </div>
            </div>
        </div>` : ''}

        <div class="bios-grid">
            <aside class="bios-sidebar">
                <div class="bios-brand-block">
                    <div class="bios-logo">Quinzuo OS <span class="bios-logo-accent">EFI</span></div>
                    <div class="bios-sub">Firmware BelaNovaEFI · Núcleo Cognitivo 5.8</div>
                </div>
                <nav class="bios-nav" aria-label="Categorias de inicialização">
                    <button type="button" data-goto="boot" class="active"><span class="bios-nav-icon">${NAV_ICONS.boot}</span><span>Inicialização</span></button>
                    <button type="button" data-goto="cortex"><span class="bios-nav-icon">${NAV_ICONS.cortex}</span><span>Córtex Pré-Frontal</span></button>
                    <button type="button" data-goto="seguranca"><span class="bios-nav-icon">${NAV_ICONS.seguranca}</span><span>Segurança e Perfil</span></button>
                    <button type="button" data-goto="memoria"><span class="bios-nav-icon">${NAV_ICONS.memoria}</span><span>Memória e VHD</span></button>
                    <button type="button" data-goto="diag"><span class="bios-nav-icon">${NAV_ICONS.diag}</span><span>Diagnóstico</span></button>
                </nav>
                <div class="bios-version">
                    <strong>BelaNovaEFI v5.8.0</strong><br>
                    Cognitive-VM · Build ${new Date().getFullYear()}.QZ<br>
                    Disco ativo: VHD ${state.currentVHD}
                </div>
            </aside>

            <div class="bios-body">
                <section id="${p}boot" data-section="boot" class="bios-section active">
                    <h2 class="bios-section-title">Inicialização</h2>
                    <p class="bios-section-desc">Escolha o dispositivo de boot, idioma e comportamento ao ligar o Quinzuo OS.</p>
                    <div class="bios-form">
                        ${select(p, 'bootDevice', 'Dispositivo de boot', [
                            ['vhd1', 'VHD 1 — Partição principal'], ['vhd2', 'VHD 2'], ['vhd3', 'VHD 3'], ['vhd4', 'VHD 4'],
                            ['flop', 'FLOP — Pacote removível'], ['recovery', 'Modo Recuperação']
                        ], s.bootDevice)}
                        ${select(p, 'language', 'Idioma do sistema', [['pt-BR', 'Português (Brasil)'], ['en-US', 'English (United States)']], s.language)}
                        <div class="bios-toggle-group">
                            ${checkbox(p, 'audio', 'Áudio de interface (HQAudio)', s.audio)}
                            ${checkbox(p, 'autoBoot', 'Inicialização rápida (pular tela DEL)', s.autoBoot)}
                        </div>
                    </div>
                </section>

                <section id="${p}cortex" data-section="cortex" class="bios-section">
                    <h2 class="bios-section-title">Córtex Pré-Frontal</h2>
                    <p class="bios-section-desc">Ajuste frequência neural, alocação de memória e modos de desempenho cognitivo.</p>
                    <div class="bios-form">
                        ${range(p, 'cortexFreq', 'Frequência do córtex', s.cortexFreq, 800, 5800, 100, 'MHz')}
                        ${range(p, 'memory', 'Memória neural', s.memory, 512, 16384, 512, 'MB')}
                        <div class="bios-toggle-group">
                            ${checkbox(p, 'vmq', 'Virtualização de maturidade precoce (VM-Q)', s.vmq)}
                            ${checkbox(p, 'decisao', 'Otimização de tomada de decisão', s.decisao)}
                            ${checkbox(p, 'overclock', 'Overclock cognitivo', s.overclock)}
                            ${checkbox(p, 'maturityOverclock', 'Overclock na Maturidade (92% / +1.8 cap)', s.maturityOverclock)}
                            ${checkbox(p, 'supremo', 'Modo cognitivo supremo (10.0)', s.supremo)}
                        </div>
                    </div>
                </section>

                <section id="${p}seguranca" data-section="seguranca" class="bios-section">
                    <h2 class="bios-section-title">Segurança e Perfil</h2>
                    <p class="bios-section-desc">Configure proteção de inicialização, tema da área de trabalho e papel de parede.</p>
                    <div class="bios-form">
                        ${select(p, 'theme', 'Perfil de desktop', [['valsa', 'Modo Valsa (USER)'], ['funk', 'Baile Funk (Autonomia Total)']], s.theme)}
                        ${select(p, 'wallpaper', 'Papel de parede', [['nebula', 'Nebulosa'], ['grid', 'Grade neural'], ['plain', 'Sólido']], s.wallpaper)}
                        <div class="bios-toggle-group">
                            ${checkbox(p, 'secureBoot', 'Boot seguro do córtex (Secure Boot)', s.secureBoot)}
                        </div>
                    </div>
                </section>

                <section id="${p}memoria" data-section="memoria" class="bios-section">
                    <h2 class="bios-section-title">Memória e Armazenamento</h2>
                    <p class="bios-section-desc">Gerencie partições VHD, serviços do Quinzeta DB e capacidade neural disponível.</p>
                    <div class="bios-form">
                        <div class="bios-toggle-group">
                            ${checkbox(p, 'implanol', 'Implanol Virtual (bloqueia novas partições)', s.implanol)}
                            ${checkbox(p, 'quinzetaDB', 'Habilitar serviços do Quinzeta DB (Excel / Access)', s.quinzetaDB)}
                        </div>
                        <div class="full bios-info-card">
                            <div class="bios-info-meta">
                                <span>Memória neural alocada</span>
                                <strong id="${p}memLabel">${s.memory} MB</strong>
                            </div>
                            <div class="bios-memory-bar"><div id="${p}memBar" style="width:${Math.min(100, s.memory / 16384 * 100)}%"></div></div>
                            <div class="bios-submeta">
                                VHD montado: ${state.totalVHDs} partição(ões) · Arquivos indexados: ${state.files.length}
                            </div>
                        </div>
                    </div>
                </section>

                <section id="${p}diag" data-section="diag" class="bios-section">
                    <h2 class="bios-section-title">Diagnóstico do Sistema</h2>
                    <p class="bios-section-desc">Execute verificações de integridade no barramento neural, VHD SQLite e Cognitive-VM.</p>
                    <div class="bios-form">
                        <div class="full">
                            <button type="button" class="w10-btn" id="${p}runDiag">Executar teste de integridade</button>
                            <div class="bios-log" id="${p}diagLog">BelaNovaEFI v5.8.0 · Diagnóstico do Sistema
Pronto. Clique em "Executar teste de integridade" para iniciar.</div>
                        </div>
                    </div>
                </section>
            </div>
        </div>

        <div class="bios-foot">
            <button type="button" class="w10-btn w10-btn-primary" id="${p}bootBtn">Salvar e Iniciar</button>
            ${onSetup ? `<button type="button" class="w10-btn" id="${p}setupBtn">Assistente de instalação</button>` : ''}
            <button type="button" class="w10-btn" id="${p}resetBtn">Restaurar padrões</button>
            <span class="bios-hint">Enter · Iniciar &nbsp;|&nbsp; Esc · Fechar</span>
        </div>`;

    const collect = () => {
        const patch = {};
        container.querySelectorAll('[data-bios-key]').forEach((input) => {
            const key = input.dataset.biosKey;
            if (input.type === 'checkbox') patch[key] = input.checked;
            else if (input.type === 'range' || input.type === 'number') patch[key] = Number(input.value);
            else patch[key] = input.value;
        });
        return patch;
    };

    const navButtons = container.querySelectorAll('.bios-nav button');
    const sections = container.querySelectorAll('.bios-section');
    navButtons.forEach((btn) => {
        btn.onclick = () => {
            const targetName = btn.dataset.goto;
            navButtons.forEach((b) => b.classList.toggle('active', b === btn));
            sections.forEach((sec) => sec.classList.toggle('active', sec.dataset.section === targetName));
            const body = container.querySelector('.bios-body');
            if (body) body.scrollTop = 0;
            HQAudio.uiClick();
        };
    });

    container.querySelectorAll('.bios-toggle-control input[type="checkbox"]').forEach((cb) => {
        const stateEl = cb.parentElement.querySelector('.bios-toggle-state');
        cb.onchange = () => {
            if (stateEl) stateEl.textContent = cb.checked ? 'Ativado' : 'Desativado';
            HQAudio.uiClick();
        };
    });

    const freqRange = container.querySelector('[data-bios-key="cortexFreq"]');
    if (freqRange) freqRange.oninput = () => {
        const out = container.querySelector(`#${p}cortexFreqVal`);
        if (out) out.textContent = `${freqRange.value} MHz`;
    };

    const memRange = container.querySelector('[data-bios-key="memory"]');
    if (memRange) memRange.oninput = () => {
        const out = container.querySelector(`#${p}memoryVal`);
        if (out) out.textContent = `${memRange.value} MB`;
        container.querySelector(`#${p}memLabel`).textContent = `${memRange.value} MB`;
        container.querySelector(`#${p}memBar`).style.width = `${Math.min(100, Number(memRange.value) / 16384 * 100)}%`;
    };

    container.querySelector(`#${p}runDiag`).onclick = () => {
        HQAudio.uiClick();
        const log = container.querySelector(`#${p}diagLog`);
        const lines = [
            '[OK] Barramento neural ............ 5.8 GHz',
            '[OK] Córtex pré-frontal ........... sincronizado',
            '[OK] Amígdala ..................... monitorando',
            `[OK] Memória ....................... ${collect().memory} MB`,
            `[OK] VHD SQLite .................... ${state.files.length} entradas`,
            '[OK] WebAssembly .................. Cognitive-VM pronta'
        ];
        let i = 0;
        log.textContent = '';
        const timer = setInterval(() => {
            log.textContent += lines[i++] + '\n';
            if (i >= lines.length) clearInterval(timer);
        }, 110);
    };

    const triggerBoot = async () => {
        HQAudio.uiClick();
        cleanup();
        await saveSettings(collect());
        if (onBoot) onBoot();
    };

    container.querySelector(`#${p}bootBtn`).onclick = triggerBoot;
    const titleBoot = container.querySelector(`#${p}titleBoot`);
    if (titleBoot) titleBoot.onclick = triggerBoot;

    if (onSetup) container.querySelector(`#${p}setupBtn`).onclick = () => { HQAudio.uiClick(); cleanup(); onSetup(); };
    container.querySelector(`#${p}resetBtn`).onclick = async () => {
        if (!confirm('Restaurar todas as configurações da BIOS?')) return;
        await resetSettings();
        renderBiosForm(container, { embedded, onBoot, onSetup });
    };

    const onKey = (e) => {
        if (!container.isConnected) { cleanup(); return; }
        if (!embedded && document.getElementById('biosScreen')?.classList.contains('hidden')) { cleanup(); return; }
        if (e.key === 'Enter' && !['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(document.activeElement?.tagName)) {
            triggerBoot();
        }
        if (e.key === 'Escape' && embedded) {
            cleanup();
            const win = container.closest('.window');
            if (win && win.querySelector('.win-close')) win.querySelector('.win-close').click();
        }
    };

    function cleanup() {
        document.removeEventListener('keydown', onKey);
    }

    container._biosCleanup = cleanup;
    document.addEventListener('keydown', onKey);

    return { collect };
}

function checkbox(prefix, key, label, value) {
    return `
        <label class="bios-toggle-row">
            <span class="bios-toggle-title">${label}</span>
            <span class="bios-toggle-control">
                <input type="checkbox" data-bios-key="${key}" ${value ? 'checked' : ''}>
                <span class="bios-toggle-state">${value ? 'Ativado' : 'Desativado'}</span>
            </span>
        </label>`;
}

function select(prefix, key, label, options, value) {
    return `
        <label class="bios-field">
            <span class="bios-field-label">${label}</span>
            <select data-bios-key="${key}">${options.map(([v, t]) => `<option value="${v}" ${v === value ? 'selected' : ''}>${t}</option>`).join('')}</select>
        </label>`;
}

function range(prefix, key, label, value, min, max, step, unit = '') {
    return `
        <label class="bios-field">
            <span class="bios-field-head">
                <span class="bios-field-label">${label}</span>
                <span class="bios-field-value" id="${prefix}${key}Val">${value}${unit ? ' ' + unit : ''}</span>
            </span>
            <input type="range" data-bios-key="${key}" value="${value}" min="${min}" max="${max}" step="${step}">
        </label>`;
}

export function openBiosApp(containerId) {
    renderBiosForm(document.getElementById(containerId), {
        embedded: true,
        onBoot: () => import('./boot.js').then((m) => m.startBootSequence()),
        onSetup: () => import('./boot.js').then((m) => m.showSetup())
    });
}

export { DEFAULT_SETTINGS };
