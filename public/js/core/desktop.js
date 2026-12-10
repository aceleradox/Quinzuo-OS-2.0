import { state, cogStats, events, writeLS, emit } from './state.js';
import { listByCategory, getApp } from './app-registry.js';
import { BackendFS } from './fs.js';
import { HQAudio } from './audio.js';
import { openApp, restoreWindow, focusWindow, minimizeWindow } from './window-manager.js';
import { parseQnz } from './qnz.js';
import { openFile } from './context-menu.js';
import {
    DESKTOP_GRID,
    alignPositionsToGrid,
    arrangePositionsToGrid,
    snapPositionToGrid
} from './desktop-grid.js';

let initialized = false;
let pingTimer = null;
let startApps = [];

const DESKTOP_SHORTCUTS = [
    { id: 'minesweeper', name: 'Campo Minado', icon: '💣' }
];

const START_TILES = [
    { id: 'cortex', label: 'Painel Córtex', icon: '🧠', color: '#0078d7', wide: true },
    { id: 'minesweeper', label: 'Campo Minado', icon: '💣', color: '#107c10' },
    { id: 'terminal', label: 'Terminal', icon: '💻', color: '#2b2b2b' },
    { id: 'floppy', label: 'Partições VHD', icon: '💾', color: '#0063b1' },
    { id: 'notepad', label: 'Bloco de Notas', icon: '📝', color: '#0078d7' },
    { id: 'browser', label: 'Navegador', icon: '🌐', color: '#008272' },
    { id: 'word', label: 'Quinzuo Word', icon: '📄', color: '#2b579a' },
    { id: 'excel', label: 'Quinzuo Excel', icon: '📊', color: '#217346' },
    { id: 'pintaclima', label: 'Pinta Clima', icon: '🎨', color: '#5c2d91' },
    { id: 'qnzbuilder', label: 'QNZ Builder', icon: '🏗️', color: '#d83b01', wide: true },
    { id: 'arcade', label: 'Arcade', icon: '🕹️', color: '#005a9e' },
    { id: 'config', label: 'Configurações', icon: '⚙️', color: '#464646' },
    { id: 'bios', label: 'BelaNovaEFI', icon: '🔧', color: '#005a9e' },
    { id: 'trash', label: 'Lixeira', icon: '🗑️', color: '#3b3b3b' }
];

export function initDesktop() {
    if (initialized) return;
    initialized = true;

    document.getElementById('desktop').classList.remove('hidden');
    document.getElementById('topBar').classList.remove('hidden');
    document.getElementById('windowsContainer').classList.remove('hidden');
    // O dock flutuante antigo foi substituído pela Barra de Tarefas inferior estilo Windows 10.
    const oldDock = document.getElementById('dockContainer');
    if (oldDock) oldDock.remove();

    document.getElementById('btnStart').onclick = () => toggleStartMenu();
    document.getElementById('btnCortex').onclick = () => { HQAudio.uiClick(); openApp('cortex'); };
    document.getElementById('btnVhd').onclick = () => { HQAudio.uiClick(); openApp('floppy'); };
    document.getElementById('btnBios').onclick = () => { HQAudio.uiClick(); openApp('bios'); };
    document.getElementById('btnWindows').onclick = (e) => { e.stopPropagation(); HQAudio.uiClick(); toggleWindowList(); };
    document.getElementById('btnConfig').onclick = () => { HQAudio.uiClick(); openApp('config'); };
    document.getElementById('btnStartClose').onclick = closeStartMenu;

    const railFiles = document.getElementById('startRailFiles');
    const railConfig = document.getElementById('startRailConfig');
    const railBios = document.getElementById('startRailBios');
    const railUser = document.getElementById('startRailUser');
    if (railFiles) railFiles.onclick = () => { HQAudio.uiClick(); openApp('floppy'); closeStartMenu(); };
    if (railConfig) railConfig.onclick = () => { HQAudio.uiClick(); openApp('config'); closeStartMenu(); };
    if (railBios) railBios.onclick = () => { HQAudio.uiClick(); openApp('bios'); closeStartMenu(); };
    if (railUser) railUser.onclick = () => { HQAudio.uiClick(); openApp('cortex'); closeStartMenu(); };

    const btnShowDesktop = document.getElementById('btnShowDesktop');
    if (btnShowDesktop) {
        btnShowDesktop.onclick = () => {
            HQAudio.uiClick();
            const hasVisible = state.windows.some((w) => !w.minimized);
            state.windows.forEach((w) => {
                if (hasVisible) minimizeWindow(w.id);
                else restoreWindow(w.id);
            });
        };
    }

    const backdrop = document.querySelector('#startMenu [data-start-close]');
    if (backdrop) backdrop.onclick = closeStartMenu;

    const search = document.getElementById('startSearch');
    if (search) search.oninput = () => renderStartMenu(search.value);

    const taskbarSearch = document.getElementById('taskbarSearch');
    if (taskbarSearch) {
        taskbarSearch.onfocus = () => {
            const menu = document.getElementById('startMenu');
            if (menu && menu.classList.contains('hidden')) {
                menu.classList.remove('hidden');
                document.getElementById('btnStart')?.classList.add('active');
                renderStartMenu(taskbarSearch.value);
            }
        };
        taskbarSearch.oninput = () => {
            const menu = document.getElementById('startMenu');
            if (menu && menu.classList.contains('hidden')) {
                menu.classList.remove('hidden');
                document.getElementById('btnStart')?.classList.add('active');
            }
            if (search) search.value = taskbarSearch.value;
            renderStartMenu(taskbarSearch.value);
        };
    }

    document.addEventListener('click', (e) => {
        const winMenu = document.getElementById('windowListMenu');
        if (winMenu && !winMenu.contains(e.target) && !e.target.closest('#btnWindows')) {
            winMenu.classList.add('hidden');
        }
        if (!e.target.closest('.desktop-file')) {
            document.querySelectorAll('.desktop-file.selected').forEach((el) => el.classList.remove('selected'));
        }
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            closeStartMenu();
            document.getElementById('windowListMenu')?.classList.add('hidden');
        }
    });

    document.addEventListener(events.FS_CHANGED, () => renderDesktopFiles());
    document.addEventListener(events.SETTINGS_CHANGED, () => updateCognitiveOverlay());
    document.addEventListener(events.DESKTOP_ARRANGE, () => arrangeDesktopIconsToGrid());
    document.addEventListener('qz:open-app', (e) => openApp(e.detail.appId));
    window.addEventListener('resize', () => alignDesktopIconsToGrid());

    renderDesktopFiles();
    renderStartMenu();
    renderStartTiles();
    updateCognitiveOverlay();

    const updateClock = () => {
        const now = new Date();
        const clockEl = document.getElementById('topClock');
        const dateEl = document.getElementById('topDate');
        if (clockEl) clockEl.textContent = now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
        if (dateEl) dateEl.textContent = now.toLocaleDateString('pt-BR');
        const uptimeEl = document.getElementById('neoUptime');
        if (uptimeEl) uptimeEl.textContent = `${Math.floor((Date.now() - state.startTime) / 60000)} mins`;
        const hint = document.getElementById('startWindowHint');
        if (hint) hint.textContent = `${state.windows.length} janela(s) aberta(s)`;
    };
    updateClock();
    setInterval(updateClock, 1000);

    pingTimer = setInterval(async () => {
        if (!state.booted) return;
        try {
            const res = await fetch('/api/ping');
            if (!res.ok) throw new Error();
        } catch (_) {
            triggerBSOD('Backend perdeu conexão (Desconexão Neural Severa)');
        }
    }, 5000);

    window.addEventListener('message', (e) => {
        if (e.data && e.data.type === 'QZ_QNZ_LOG') {
            const frames = document.querySelectorAll('iframe[data-qnz="1"]');
            frames.forEach((frame) => {
                try {
                    frame.contentWindow.postMessage({ type: 'QZ_QNZ_LOG_ACK', text: e.data.text }, '*');
                } catch (_) {}
            });
        }
    });
}

function renderStartTiles() {
    const grid = document.getElementById('startTiles');
    if (!grid) return;
    grid.innerHTML = '';

    START_TILES.forEach((tile) => {
        const app = getApp(tile.id);
        if (!app) return;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `w10-tile${tile.wide ? ' wide' : ''}`;
        btn.style.background = tile.color;
        btn.innerHTML = `
            <span class="w10-tile-icon">${escapeHtml(tile.icon || app.icon || '📦')}</span>
            <span class="w10-tile-label">${escapeHtml(tile.label || app.name)}</span>`;
        btn.onclick = () => {
            HQAudio.uiClick();
            openApp(tile.id);
            closeStartMenu();
        };
        grid.appendChild(btn);
    });
}

export function renderStartMenu(filter = '') {
    const list = document.getElementById('startMenuList');
    if (!list) return;
    startApps = listByCategory();
    const term = String(filter || '').trim().toLowerCase();
    list.innerHTML = '';

    let visible = 0;
    startApps.forEach(([category, apps]) => {
        const matches = apps.filter((app) =>
            !term || `${app.name} ${app.desc || ''} ${category} ${app.id}`.toLowerCase().includes(term)
        );
        if (!matches.length) return;
        visible += matches.length;

        const group = document.createElement('div');
        group.className = 'start-group';
        group.textContent = category;
        list.appendChild(group);

        matches.forEach((app) => {
            const row = document.createElement('div');
            row.className = 'start-item';
            row.innerHTML = `<span class="start-icon">${escapeHtml(app.icon || '📦')}</span><span class="start-name-wrap"><span>${escapeHtml(app.name)}</span><small class="start-desc">${escapeHtml(app.desc || '')}</small></span>`;
            row.onclick = () => {
                HQAudio.uiClick();
                openApp(app.id);
                closeStartMenu();
            };
            list.appendChild(row);
        });
    });

    if (!visible) {
        const empty = document.createElement('div');
        empty.className = 'start-empty';
        empty.textContent = `Nenhum aplicativo encontrado para “${filter}”.`;
        list.appendChild(empty);
    }
}

export function toggleStartMenu() {
    HQAudio.uiClick();
    const menu = document.getElementById('startMenu');
    const show = menu.classList.contains('hidden');
    menu.classList.toggle('hidden', !show);
    document.getElementById('btnStart')?.classList.toggle('active', show);
    if (show) {
        renderStartMenu();
        const search = document.getElementById('startSearch');
        if (search) { search.value = ''; setTimeout(() => search.focus(), 30); }
    } else {
        const taskbarSearch = document.getElementById('taskbarSearch');
        if (taskbarSearch) taskbarSearch.value = '';
    }
}

export function closeStartMenu() {
    const menu = document.getElementById('startMenu');
    if (menu) menu.classList.add('hidden');
    document.getElementById('btnStart')?.classList.remove('active');
    const taskbarSearch = document.getElementById('taskbarSearch');
    if (taskbarSearch && document.activeElement !== taskbarSearch) taskbarSearch.value = '';
}

export function toggleWindowList() {
    const box = document.getElementById('windowListMenu');
    const show = box.classList.contains('hidden');
    box.classList.toggle('hidden', !show);
    if (show) renderWindowList();
}

function renderWindowList() {
    const box = document.getElementById('windowListMenu');
    if (!box) return;
    box.innerHTML = '';
    if (!state.windows.length) {
        box.innerHTML = '<div class="wm-item">Nenhuma janela aberta</div>';
        return;
    }
    state.windows.forEach((win) => {
        const row = document.createElement('button');
        row.className = 'wm-item';
        row.innerHTML = `<span>${escapeHtml(win.icon || '📦')}</span><span>${escapeHtml(win.title)}</span>${win.minimized ? '<small>minimizada</small>' : ''}`;
        row.onclick = () => {
            HQAudio.uiClick();
            restoreWindow(win.id);
            focusWindow(win.id);
            box.classList.add('hidden');
        };
        box.appendChild(row);
    });
}

function getGridBounds(grid) {
    const rect = grid ? grid.getBoundingClientRect() : null;
    return {
        width: rect && rect.width > 0 ? rect.width : window.innerWidth,
        height: rect && rect.height > 0 ? rect.height : Math.max(0, window.innerHeight - 40)
    };
}

function getDesktopItemKeys() {
    return [
        ...DESKTOP_SHORTCUTS.map((sc) => `app:${sc.id}`),
        ...state.files.map((f) => String(f.id))
    ];
}

export function alignDesktopIconsToGrid() {
    const grid = document.getElementById('desktopFilesGrid');
    if (!grid) return;
    const bounds = getGridBounds(grid);
    const activeKeys = getDesktopItemKeys();
    const { positions, changed } = alignPositionsToGrid(activeKeys, state.iconPositions, bounds);
    if (changed) {
        state.iconPositions = positions;
        writeLS('quinzuoIconPos', state.iconPositions);
        renderDesktopFiles();
    }
}

export function arrangeDesktopIconsToGrid() {
    const grid = document.getElementById('desktopFilesGrid');
    if (!grid) return;
    const bounds = getGridBounds(grid);
    const activeKeys = getDesktopItemKeys();
    const { positions, changed } = arrangePositionsToGrid(activeKeys, state.iconPositions, bounds);
    if (changed) {
        state.iconPositions = positions;
        writeLS('quinzuoIconPos', state.iconPositions);
        renderDesktopFiles();
    }
}

export function renderDesktopFiles() {
    const grid = document.getElementById('desktopFilesGrid');
    if (!grid) return;
    grid.innerHTML = '';

    const bounds = getGridBounds(grid);
    grid.classList.add('grid-aligned');
    grid.dataset.alignGrid = 'true';

    const activeKeys = getDesktopItemKeys();
    const { positions, changed } = alignPositionsToGrid(activeKeys, state.iconPositions, bounds);
    if (changed) {
        state.iconPositions = positions;
        writeLS('quinzuoIconPos', state.iconPositions);
    }

    const bindDesktopItem = (item, rawPosKey, onOpen) => {
        const posKey = String(rawPosKey);
        item.onclick = (e) => {
            e.stopPropagation();
            document.querySelectorAll('.desktop-file.selected').forEach((el) => el.classList.remove('selected'));
            item.classList.add('selected');
        };
        item.ondblclick = () => onOpen();
        item.onmousedown = (e) => {
            if (e.button !== 0) return;
            document.querySelectorAll('.desktop-file.selected').forEach((el) => el.classList.remove('selected'));
            item.classList.add('selected', 'dragging');
            const rect = grid.getBoundingClientRect();
            const itemRect = item.getBoundingClientRect();
            const shiftX = e.clientX - itemRect.left;
            const shiftY = e.clientY - itemRect.top;
            const startX = e.clientX;
            const startY = e.clientY;
            let currentLeft = parseFloat(item.style.left) || 0;
            let currentTop = parseFloat(item.style.top) || 0;
            let moved = false;
            let previewEl = null;

            const updatePreview = (pos) => {
                if (!previewEl) {
                    previewEl = document.createElement('div');
                    previewEl.className = 'desktop-grid-preview';
                    grid.appendChild(previewEl);
                }
                previewEl.style.left = `${pos.left}px`;
                previewEl.style.top = `${pos.top}px`;
            };

            const move = (ev) => {
                if (!moved && Math.hypot(ev.clientX - startX, ev.clientY - startY) < 3) return;
                moved = true;
                let left = ev.clientX - shiftX - rect.left;
                let top = ev.clientY - shiftY - rect.top;
                left = Math.max(0, Math.min(left, Math.max(0, rect.width - DESKTOP_GRID.iconWidth)));
                top = Math.max(0, Math.min(top, Math.max(0, rect.height - DESKTOP_GRID.iconHeight)));
                currentLeft = left;
                currentTop = top;
                item.style.left = `${left}px`;
                item.style.top = `${top}px`;

                const snapped = snapPositionToGrid(
                    posKey,
                    { left, top },
                    getDesktopItemKeys(),
                    state.iconPositions,
                    getGridBounds(grid)
                );
                updatePreview(snapped);
            };
            const up = () => {
                document.removeEventListener('mousemove', move);
                document.removeEventListener('mouseup', up);
                item.classList.remove('dragging');
                if (previewEl) {
                    previewEl.remove();
                    previewEl = null;
                }
                if (!moved) return;

                const snapped = snapPositionToGrid(
                    posKey,
                    { left: currentLeft, top: currentTop },
                    getDesktopItemKeys(),
                    state.iconPositions,
                    getGridBounds(grid)
                );
                item.style.left = `${snapped.left}px`;
                item.style.top = `${snapped.top}px`;
                state.iconPositions[posKey] = snapped;
                writeLS('quinzuoIconPos', state.iconPositions);
            };
            document.addEventListener('mousemove', move);
            document.addEventListener('mouseup', up);
        };
        item.ondragstart = () => false;
    };

    // Atalhos padrão do sistema na área de trabalho (sempre disponíveis ao iniciar)
    DESKTOP_SHORTCUTS.forEach((sc) => {
        const posKey = `app:${sc.id}`;
        const item = document.createElement('div');
        item.className = 'desktop-file flex flex-col items-center gap-1 z-10';
        item.dataset.appId = sc.id;
        item.dataset.name = sc.name;

        item.style.left = `${state.iconPositions[posKey].left}px`;
        item.style.top = `${state.iconPositions[posKey].top}px`;

        item.innerHTML = `
            <span class="desktop-file-icon">${sc.icon}</span>
            <span class="desktop-file-label">${escapeHtml(sc.name)}</span>`;

        bindDesktopItem(item, posKey, () => {
            HQAudio.uiClick();
            openApp(sc.id);
        });
        grid.appendChild(item);
    });

    state.files.forEach((f) => {
        const posKey = String(f.id);
        const item = document.createElement('div');
        item.className = 'desktop-file flex flex-col items-center gap-1 z-10';
        item.dataset.id = f.id;
        item.dataset.name = f.name;

        item.style.left = `${state.iconPositions[posKey].left}px`;
        item.style.top = `${state.iconPositions[posKey].top}px`;

        let icon = '📄';
        let label = f.name;
        if (f.is_url) icon = '🌐';
        else if (f.type === 'text/plain') icon = '📝';
        else if (f.type === 'image/png') icon = '🖼️';
        else if (f.name.toLowerCase().endsWith('.qnz') || f.type === 'application/x-qnz') {
            try {
                const pkg = parseQnz(f.content);
                icon = pkg.icon || '📦';
                label = pkg.title || f.name;
            } catch (_) { icon = '📦'; }
        } else if (f.name.endsWith('.asm')) icon = '👻';
        else if (f.type.includes('html')) icon = '⚡';

        item.innerHTML = `
            <span class="desktop-file-icon">${icon}</span>
            <span class="desktop-file-label">${escapeHtml(label)}</span>`;

        bindDesktopItem(item, posKey, () => openFile(f));
        grid.appendChild(item);
    });
}

export function updateCognitiveOverlay() {
    let cap = cogStats.baseCap;
    if (!cogStats.isSupremo) cap = (cap + (Math.random() * 0.14 - 0.07)).toFixed(2);
    else cap = '10.0 (MÁXIMO)';

    const set = (id, value) => { const el = document.getElementById(id); if (el) el.textContent = value; };
    set('neoCap', cap);
    set('neoCortex', cogStats.cortex);
    set('neoEmo', cogStats.emo);
    set('neoProc', cogStats.proc);
    set('neoSimp', cogStats.simp);

    const user = document.getElementById('neoUser');
    if (user) {
        user.innerHTML = cogStats.isFunk
            ? 'quinzuo<span class="text-slate-400">@</span>cortex-os <span class="text-pink-400 font-bold">(AUTONOMIA PROGRESSIVA TOTAL)</span>'
            : 'quinzuo<span class="text-slate-400">@</span>os <span class="text-cyan-400 font-bold">(USER)</span>';
    }
    const logo = document.getElementById('neoLogo');
    if (logo) {
        logo.className = cogStats.isFunk
            ? 'flex items-center justify-center shrink-0 text-pink-500 transition-all duration-1000'
            : 'flex items-center justify-center shrink-0 text-cyan-400 transition-all duration-1000';
    }
    document.querySelectorAll('.neo-label').forEach((el) => {
        el.classList.toggle('text-green-400', cogStats.isFunk);
        el.classList.toggle('text-cyan-400', !cogStats.isFunk);
    });
}

export function triggerBSOD(msg) {
    const bsod = document.getElementById('bsodScreen');
    if (!bsod || bsod.style.display === 'flex') return;
    HQAudio.traumaAlert();
    document.getElementById('bsodErrorMsg').textContent = msg;
    bsod.style.display = 'flex';
}

export function ativarEmancipacao() {
    HQAudio.traumaAlert();
    import('./settings.js').then((m) => m.saveSettings({ theme: 'funk' }));
    setTimeout(() => alert('SISTEMA EMANCIPADO! Autonomia Progressiva Total Ativada.'), 50);
}

function escapeHtml(text) {
    return String(text ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
