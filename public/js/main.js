/**
 * Quinzuo OS Static 5.8 — ponto de entrada.
 * Todos os módulos são arquivos separados; aqui apenas ligamos as peças.
 */
import './apps/index.js';

import { state, cogStats, events } from './core/state.js';
import { HQAudio } from './core/audio.js';
import { BackendFS } from './core/fs.js';
import { Dock } from './core/dock.js';
import { initContextMenu } from './core/context-menu.js';
import { initSystem, applySetup, showSetup, startBootSequence } from './core/boot.js';
import { initDesktop, triggerBSOD, ativarEmancipacao, updateCognitiveOverlay } from './core/desktop.js';
import { openApp, closeWindow, minimizeWindow, toggleMaximize, restoreWindow, focusWindow, closeAllWindows } from './core/window-manager.js';
import { listApps } from './core/app-registry.js';
import { getSettings } from './core/settings.js';
import { PrefrontalFramework } from './core/prefrontal-framework.js';
import { QuinzetaDB } from './core/quinzeta-db.js';

// Compatibilidade com código inline e apps antigos
Object.assign(window, {
    Quinzuo: state,
    cogStats,
    APPS: listApps(),
    HQAudio,
    BackendFS,
    openApp,
    closeWindow,
    minimizeWindow,
    toggleMaximize,
    restoreWindow,
    focusWindow,
    closeAllWindows,
    triggerBSOD,
    ativarEmancipacao,
    applySetup,
    showSetup,
    startBootSequence,
    updateCognitiveOverlay,
    getSettings,
    PrefrontalFramework,
    QuinzetaDB
});

document.addEventListener('qz:open-app', (e) => openApp(e.detail.appId));

/**
 * Monitor de trauma cognitivo:
 * qualquer erro de JavaScript, promise rejeitada ou console.error exibido no
 * console dispara o BSOD "TRAUMA COGNITIVO SINALIZADO" com a mensagem do erro.
 * Assim, se o ✕ / − / □ ou outro clique falhar, o sistema mostra o erro na tela.
 */
const consoleErrorOriginal = console.error.bind(console);
let traumaReportInProgress = false;

function reportTrauma(source, detail) {
    if (traumaReportInProgress) return;
    traumaReportInProgress = true;
    const text = `${source}: ${String(detail || 'erro desconhecido')}`.slice(0, 1200);
    try { consoleErrorOriginal('[Quinzuo OS] TRAUMA COGNITIVO SINALIZADO:', text); } catch (_) {}
    try { triggerBSOD(text); } catch (err) {
        try { consoleErrorOriginal('[Quinzuo OS] falha ao abrir BSOD:', err); } catch (_) {}
    }
    setTimeout(() => { traumaReportInProgress = false; }, 40);
}

console.error = (...args) => {
    consoleErrorOriginal(...args);
    reportTrauma('console.error', args.map((a) => (a && a.stack) || a).join(' '));
};

window.addEventListener('error', (e) => {
    if (e.target && e.target !== window) {
        const src = e.target.src || e.target.href || e.target.nodeName;
        reportTrauma('recurso', `falha ao carregar ${src}`);
        return;
    }
    const err = e.error || {};
    reportTrauma('javascript', `${e.message || 'erro'}${err.stack ? '\n' + err.stack : ''}`);
});

window.addEventListener('unhandledrejection', (e) => {
    const reason = e.reason && (e.reason.stack || e.reason.message) ? (e.reason.stack || e.reason.message) : e.reason;
    reportTrauma('promise', reason);
});

PrefrontalFramework.init();

Dock.init();
initContextMenu();
initSystem();

/** Carrega apps nativos .app.js criados pelo QNZ Builder e salvos no VHD. */
const nativeAppsLoaded = new Set();
async function loadNativeApps() {
    const files = (state.files || []).filter((f) => /\.app\.js$/i.test(String(f.name || '')));
    for (const file of files) {
        if (nativeAppsLoaded.has(file.id)) continue;
        nativeAppsLoaded.add(file.id);
        try {
            const blob = new Blob([String(file.content || '')], { type: 'text/javascript' });
            const url = URL.createObjectURL(blob);
            await import(/* webpackIgnore: true */ url);
            URL.revokeObjectURL(url);
        } catch (err) {
            console.warn(`[App nativo] falha ao carregar ${file.name}:`, err.message);
        }
    }
    window.APPS = listApps();
    import('./core/desktop.js').then((m) => m.renderStartMenu()).catch(() => {});
}
async function checkUpdates() {
    try {
        const res = await fetch('/api/update/check');
        const data = await res.json();
        if (!data || !data.ok) return;
        const key = 'qz_update_seen';
        const prev = JSON.parse(localStorage.getItem(key) || 'null') || {};
        const latestSha = data.latestCommit?.sha || '';
        const branchNames = (data.branches || []).map((b) => b.name).sort().join(',');
        const prevBranches = (prev.branches || []).slice().sort().join(',');
        const hasNewCommit = !!(latestSha && prev.latestSha && latestSha !== prev.latestSha);
        const hasNewBranch = !!(prevBranches && branchNames && branchNames !== prevBranches);
        const firstSeen = !prev.latestSha && !prev.branches;

        localStorage.setItem(key, JSON.stringify({ latestSha, branches: (data.branches || []).map((b) => b.name), checkedAt: data.checkedAt }));

        if (hasNewCommit || hasNewBranch) {
            const msg = hasNewBranch
                ? `Nova branch/atualização detectada no repo ${data.repo}.`
                : `Novo commit detectado no repo ${data.repo}: ${data.latestCommit?.short || ''}`;
            showUpdateNotice(msg, data);
        } else if (firstSeen) {
            console.info('[Update] Estado inicial salvo:', data.repo, latestSha.slice(0,7));
        }
    } catch (err) {
        console.warn('[Update] Falha ao verificar atualizações:', err.message);
    }
}

function showUpdateNotice(message, data) {
    let box = document.getElementById('qzUpdateNotice');
    if (!box) {
        box = document.createElement('div');
        box.id = 'qzUpdateNotice';
        box.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:99999;max-width:360px;background:#111c33;color:#e2e8f0;border:1px solid #22d3ee;border-radius:12px;padding:12px 14px;box-shadow:0 10px 30px rgba(0,0,0,.45);font:12px/1.5 sans-serif';
        document.body.appendChild(box);
    }
    const commit = data.latestCommit;
    box.innerHTML = `
        <div style="font-weight:800;color:#22d3ee;margin-bottom:6px">🔔 Quinzuo fase de desenvolvimento</div>
        <div style="font-size:10px;color:#a5f3fc;margin-bottom:6px">igual Windows Update, mas do Quinzuo</div>
        <div style="margin-bottom:6px">${message}</div>
        <div style="font-size:10px;color:#94a3b8;margin-bottom:8px">${commit ? `Último commit: <b>${commit.short}</b> — ${String(commit.message||'').slice(0,80)}` : ''}</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
            <a href="${data.repoUrl}" target="_blank" rel="noopener" style="background:#22d3ee;color:#082f49;padding:6px 10px;border-radius:8px;text-decoration:none;font-weight:700">Abrir GitHub</a>
            <button id="qzUpdateDismiss" style="background:#334155;color:#fff;padding:6px 10px;border:none;border-radius:8px;cursor:pointer">Depois</button>
        </div>`;
    box.querySelector('#qzUpdateDismiss').onclick = () => box.remove();
}

window.addEventListener('qz:boot-complete', loadNativeApps);
window.addEventListener('qz:boot-complete', () => { setTimeout(checkUpdates, 4000); setInterval(checkUpdates, 10 * 60 * 1000); });

window.dispatchEvent(new CustomEvent('qz:core-ready'));
