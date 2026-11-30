import { defineApp } from '../core/app-registry.js';
import { HQAudio } from '../core/audio.js';
import { readLS, writeLS } from '../core/state.js';

const DIFFICULTIES = {
    easy: { label: 'Iniciante', rows: 9, cols: 9, mines: 10 },
    medium: { label: 'Intermediário', rows: 16, cols: 16, mines: 40 },
    hard: { label: 'Especialista', rows: 16, cols: 30, mines: 99 }
};

const NUM_COLORS = {
    1: '#4cc2ff',
    2: '#6ccb5f',
    3: '#ff5c5c',
    4: '#a78bfa',
    5: '#f59e0b',
    6: '#2dd4bf',
    7: '#e5e7eb',
    8: '#9ca3af'
};

defineApp('minesweeper', {
    render(containerId) {
        const el = document.getElementById(containerId);
        if (!el) return;

        let diffKey = 'easy';
        let rows = 9;
        let cols = 9;
        let totalMines = 10;
        let board = [];
        let started = false;
        let gameOver = false;
        let won = false;
        let revealedCount = 0;
        let flagCount = 0;
        let seconds = 0;
        let timerId = null;
        let flagMode = false;
        const bestTimes = readLS('qz_minesweeper_best', {}) || {};

        el.innerHTML = `
            <div class="ms-app">
                <div class="ms-topbar">
                    <div class="ms-diff-group" role="group" aria-label="Dificuldade">
                        <button type="button" class="ms-diff-btn active" data-diff="easy">Iniciante (9×9)</button>
                        <button type="button" class="ms-diff-btn" data-diff="medium">Intermediário (16×16)</button>
                        <button type="button" class="ms-diff-btn" data-diff="hard">Especialista (30×16)</button>
                    </div>
                    <button type="button" class="ms-flag-toggle" id="ms_flag_mode" title="Alternar modo bandeira para clique esquerdo">🚩 Bandeira: OFF</button>
                </div>

                <div class="ms-hud">
                    <div class="ms-led" id="ms_mines" title="Minas restantes">010</div>
                    <button type="button" class="ms-face" id="ms_face" title="Novo jogo">🙂</button>
                    <div class="ms-led" id="ms_timer" title="Tempo (segundos)">000</div>
                </div>

                <div class="ms-status-bar">
                    <span id="ms_status">Clique esquerdo revela · Clique direito marca 🚩</span>
                    <span id="ms_best"></span>
                </div>

                <div class="ms-board-wrap">
                    <div class="ms-board" id="ms_board"></div>
                </div>
            </div>`;

        const boardEl = el.querySelector('#ms_board');
        const minesEl = el.querySelector('#ms_mines');
        const timerEl = el.querySelector('#ms_timer');
        const faceEl = el.querySelector('#ms_face');
        const statusEl = el.querySelector('#ms_status');
        const bestEl = el.querySelector('#ms_best');
        const flagModeBtn = el.querySelector('#ms_flag_mode');
        const diffBtns = [...el.querySelectorAll('.ms-diff-btn')];

        const pad3 = (n) => {
            const clamped = Math.max(-99, Math.min(999, n));
            return clamped < 0 ? '-' + String(Math.abs(clamped)).padStart(2, '0') : String(clamped).padStart(3, '0');
        };

        function stopTimer() {
            if (timerId) {
                clearInterval(timerId);
                timerId = null;
            }
        }

        function startTimer() {
            stopTimer();
            timerId = setInterval(() => {
                if (!el.isConnected || gameOver) {
                    stopTimer();
                    return;
                }
                seconds = Math.min(999, seconds + 1);
                timerEl.textContent = pad3(seconds);
            }, 1000);
        }

        function updateBestLabel() {
            const best = bestTimes[diffKey];
            bestEl.textContent = best != null ? `🏆 Recorde: ${best}s` : '🏆 Sem recorde ainda';
        }

        function neighbors(r, c) {
            const list = [];
            for (let dr = -1; dr <= 1; dr++) {
                for (let dc = -1; dc <= 1; dc++) {
                    if (dr === 0 && dc === 0) continue;
                    const nr = r + dr;
                    const nc = c + dc;
                    if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) list.push([nr, nc]);
                }
            }
            return list;
        }

        function placeMines(safeR, safeC) {
            const forbidden = new Set();
            forbidden.add(`${safeR},${safeC}`);
            for (const [nr, nc] of neighbors(safeR, safeC)) forbidden.add(`${nr},${nc}`);

            const candidates = [];
            for (let r = 0; r < rows; r++) {
                for (let c = 0; c < cols; c++) {
                    if (!forbidden.has(`${r},${c}`)) candidates.push([r, c]);
                }
            }

            // Fisher-Yates shuffle
            for (let i = candidates.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
            }

            const count = Math.min(totalMines, candidates.length);
            for (let i = 0; i < count; i++) {
                const [r, c] = candidates[i];
                board[r][c].mine = true;
            }

            for (let r = 0; r < rows; r++) {
                for (let c = 0; c < cols; c++) {
                    if (board[r][c].mine) continue;
                    board[r][c].adj = neighbors(r, c).reduce((acc, [nr, nc]) => acc + (board[nr][nc].mine ? 1 : 0), 0);
                }
            }
        }

        function renderCell(r, c) {
            const cell = board[r][c];
            const btn = cell.el;
            if (!btn) return;

            btn.className = 'ms-cell';
            btn.style.color = '';
            btn.textContent = '';

            if (cell.revealed) {
                btn.classList.add('revealed');
                if (cell.exploded) {
                    btn.classList.add('exploded');
                    btn.textContent = '💥';
                } else if (cell.mine) {
                    btn.classList.add('mine');
                    btn.textContent = '💣';
                } else if (cell.adj > 0) {
                    btn.textContent = String(cell.adj);
                    btn.style.color = NUM_COLORS[cell.adj] || '#ffffff';
                }
            } else if (cell.wrongFlag) {
                btn.classList.add('revealed', 'wrong-flag');
                btn.textContent = '❌';
            } else if (cell.flagged) {
                btn.classList.add('flagged');
                btn.textContent = '🚩';
            } else if (cell.question) {
                btn.classList.add('question');
                btn.textContent = '?';
            }
        }

        function checkVictory() {
            const safeTotal = rows * cols - totalMines;
            if (revealedCount < safeTotal) return;

            gameOver = true;
            won = true;
            stopTimer();
            faceEl.textContent = '😎';

            for (let r = 0; r < rows; r++) {
                for (let c = 0; c < cols; c++) {
                    const cell = board[r][c];
                    if (cell.mine && !cell.flagged) {
                        cell.flagged = true;
                        flagCount++;
                        renderCell(r, c);
                    }
                }
            }
            minesEl.textContent = pad3(0);

            const prevBest = bestTimes[diffKey];
            if (prevBest == null || seconds < prevBest) {
                bestTimes[diffKey] = seconds;
                writeLS('qz_minesweeper_best', bestTimes);
                updateBestLabel();
                statusEl.textContent = `🎉 Vitória! Novo recorde em ${seconds}s!`;
            } else {
                statusEl.textContent = `🎉 Você venceu em ${seconds}s!`;
            }
            HQAudio.appOpen();
        }

        function triggerLoss(hitR, hitC) {
            gameOver = true;
            won = false;
            stopTimer();
            faceEl.textContent = '😵';
            board[hitR][hitC].exploded = true;

            for (let r = 0; r < rows; r++) {
                for (let c = 0; c < cols; c++) {
                    const cell = board[r][c];
                    if (cell.mine && !cell.flagged) {
                        cell.revealed = true;
                    } else if (!cell.mine && cell.flagged) {
                        cell.wrongFlag = true;
                    }
                    renderCell(r, c);
                }
            }
            statusEl.textContent = '💥 Boom! Você acertou uma mina. Clique na carinha para tentar de novo.';
            try { HQAudio.appClose(); } catch (_) {}
        }

        function revealCell(startR, startC) {
            if (gameOver) return;
            const start = board[startR][startC];
            if (start.flagged) return;

            if (!started) {
                started = true;
                placeMines(startR, startC);
                startTimer();
            }

            // Chord-click em número já revelado com todas as bandeiras ao redor marcadas
            if (start.revealed && start.adj > 0) {
                const adjList = neighbors(startR, startC);
                const flaggedAround = adjList.filter(([nr, nc]) => board[nr][nc].flagged).length;
                if (flaggedAround === start.adj) {
                    for (const [nr, nc] of adjList) {
                        if (!board[nr][nc].revealed && !board[nr][nc].flagged) {
                            revealCell(nr, nc);
                            if (gameOver) return;
                        }
                    }
                }
                return;
            }

            if (start.revealed) return;

            if (start.mine) {
                start.revealed = true;
                triggerLoss(startR, startC);
                return;
            }

            const queue = [[startR, startC]];
            while (queue.length) {
                const [r, c] = queue.shift();
                const cell = board[r][c];
                if (cell.revealed || cell.flagged || cell.mine) continue;
                cell.revealed = true;
                cell.question = false;
                revealedCount++;
                renderCell(r, c);

                if (cell.adj === 0) {
                    for (const [nr, nc] of neighbors(r, c)) {
                        if (!board[nr][nc].revealed && !board[nr][nc].flagged) queue.push([nr, nc]);
                    }
                }
            }

            HQAudio.uiClick();
            checkVictory();
        }

        function toggleFlag(r, c) {
            if (gameOver) return;
            const cell = board[r][c];
            if (cell.revealed) return;

            if (!cell.flagged && !cell.question) {
                cell.flagged = true;
                flagCount++;
            } else if (cell.flagged) {
                cell.flagged = false;
                cell.question = true;
                flagCount--;
            } else {
                cell.question = false;
            }
            minesEl.textContent = pad3(totalMines - flagCount);
            renderCell(r, c);
            HQAudio.uiClick();
        }

        function newGame(key = diffKey) {
            diffKey = key;
            const cfg = DIFFICULTIES[diffKey] || DIFFICULTIES.easy;
            rows = cfg.rows;
            cols = cfg.cols;
            totalMines = cfg.mines;
            started = false;
            gameOver = false;
            won = false;
            revealedCount = 0;
            flagCount = 0;
            seconds = 0;
            stopTimer();

            diffBtns.forEach((b) => b.classList.toggle('active', b.dataset.diff === diffKey));
            minesEl.textContent = pad3(totalMines);
            timerEl.textContent = pad3(0);
            faceEl.textContent = '🙂';
            statusEl.textContent = 'Clique esquerdo revela · Clique direito marca 🚩';
            updateBestLabel();

            board = [];
            boardEl.innerHTML = '';
            const cellSize = diffKey === 'easy' ? 32 : (diffKey === 'medium' ? 26 : 24);
            boardEl.style.gridTemplateColumns = `repeat(${cols}, ${cellSize}px)`;
            boardEl.style.setProperty('--ms-cell-size', `${cellSize}px`);

            for (let r = 0; r < rows; r++) {
                const row = [];
                for (let c = 0; c < cols; c++) {
                    const btn = document.createElement('button');
                    btn.type = 'button';
                    btn.className = 'ms-cell';
                    btn.setAttribute('aria-label', `Célula ${r + 1}, ${c + 1}`);

                    btn.onmousedown = (e) => {
                        if (e.button === 0 && !gameOver) faceEl.textContent = '😮';
                    };
                    btn.onmouseup = () => {
                        if (!gameOver) faceEl.textContent = '🙂';
                    };
                    btn.onmouseleave = () => {
                        if (!gameOver) faceEl.textContent = '🙂';
                    };
                    btn.onclick = (e) => {
                        e.stopPropagation();
                        if (flagMode && !board[r][c].revealed) toggleFlag(r, c);
                        else revealCell(r, c);
                    };
                    btn.oncontextmenu = (e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        toggleFlag(r, c);
                    };

                    const cell = { mine: false, adj: 0, revealed: false, flagged: false, question: false, exploded: false, wrongFlag: false, el: btn };
                    row.push(cell);
                    boardEl.appendChild(btn);
                }
                board.push(row);
            }
        }

        diffBtns.forEach((btn) => {
            btn.onclick = () => {
                HQAudio.uiClick();
                newGame(btn.dataset.diff);
            };
        });

        faceEl.onclick = () => {
            HQAudio.uiClick();
            newGame(diffKey);
        };

        flagModeBtn.onclick = () => {
            HQAudio.uiClick();
            flagMode = !flagMode;
            flagModeBtn.classList.toggle('active', flagMode);
            flagModeBtn.textContent = flagMode ? '🚩 Bandeira: ON' : '🚩 Bandeira: OFF';
        };

        newGame('easy');
    }
});
