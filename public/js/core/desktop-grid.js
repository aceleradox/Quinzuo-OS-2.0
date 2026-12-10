/**
 * Utilitários puros para organizar ícones da área de trabalho em grade.
 * Mantém espaçamento uniforme e evita sobreposição quando a grade está ativa.
 */

export const DESKTOP_GRID = Object.freeze({
    cellW: 96,
    cellH: 104,
    originX: 12,
    originY: 12
});

function toInt(value, fallback = 0) {
    const n = Number(value);
    return Number.isFinite(n) ? Math.round(n) : fallback;
}

export function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
}

export function cellToPos(col, row, grid = DESKTOP_GRID) {
    const c = Math.max(0, toInt(col));
    const r = Math.max(0, toInt(row));
    return {
        left: grid.originX + c * grid.cellW,
        top: grid.originY + r * grid.cellH,
        col: c,
        row: r
    };
}

export function posToCell(left, top, grid = DESKTOP_GRID) {
    const x = toInt(left) - grid.originX;
    const y = toInt(top) - grid.originY;
    return {
        col: Math.max(0, Math.round(x / grid.cellW)),
        row: Math.max(0, Math.round(y / grid.cellH))
    };
}

export function snapToGrid(left, top, grid = DESKTOP_GRID) {
    const { col, row } = posToCell(left, top, grid);
    return cellToPos(col, row, grid);
}

export function gridCapacity(containerWidth, containerHeight, grid = DESKTOP_GRID) {
    const cols = Math.max(1, Math.floor((Math.max(0, toInt(containerWidth)) - grid.originX) / grid.cellW));
    const rows = Math.max(1, Math.floor((Math.max(0, toInt(containerHeight)) - grid.originY) / grid.cellH));
    return { cols, rows };
}

function key(col, row) {
    return `${col}:${row}`;
}

/**
 * Encontra a próxima célula livre, priorizando a célula preferida.
 * @param {Set<string>} occupied - conjunto de chaves "col:row"
 * @param {number} preferredCol
 * @param {number} preferredRow
 * @param {number} cols - colunas disponíveis (mín. 1)
 * @param {number} maxRows - limite de busca vertical
 */
export function findFreeCell(occupied, preferredCol = 0, preferredRow = 0, cols = 8, maxRows = 500) {
    const safeCols = Math.max(1, toInt(cols, 8));
    const safeMaxRows = Math.max(1, toInt(maxRows, 500));
    const startCol = clamp(toInt(preferredCol), 0, safeCols - 1);
    const startRow = Math.max(0, toInt(preferredRow));

    if (!occupied.has(key(startCol, startRow))) return { col: startCol, row: startRow };

    // Busca em expansão por distância Manhattan, mantendo determinismo.
    for (let distance = 1; distance <= safeCols + safeMaxRows; distance++) {
        for (let row = Math.max(0, startRow - distance); row <= Math.min(safeMaxRows - 1, startRow + distance); row++) {
            for (let col = 0; col < safeCols; col++) {
                const d = Math.abs(col - startCol) + Math.abs(row - startRow);
                if (d !== distance) continue;
                if (!occupied.has(key(col, row))) return { col, row };
            }
        }
    }

    // Fallback linear (não deve acontecer dentro de maxRows).
    for (let row = 0; row < safeMaxRows; row++) {
        for (let col = 0; col < safeCols; col++) {
            if (!occupied.has(key(col, row))) return { col, row };
        }
    }
    return { col: 0, row: safeMaxRows };
}

/**
 * Organiza ids em grade, preservando posições existentes quando possível.
 * @param {string[]} ids
 * @param {Record<string, {left:number, top:number}>} existing
 * @param {{cols?:number,maxRows?:number,grid?:typeof DESKTOP_GRID}} options
 */
export function arrangeInGrid(ids, existing = {}, options = {}) {
    const grid = options.grid || DESKTOP_GRID;
    const cols = Math.max(1, toInt(options.cols, 8));
    const maxRows = Math.max(1, toInt(options.maxRows, 500));
    const occupied = new Set();
    const positions = {};

    // Primeira passada: fixa itens que já têm posição válida sem colisão.
    for (const id of ids) {
        const pos = existing[id];
        if (!pos || !Number.isFinite(Number(pos.left)) || !Number.isFinite(Number(pos.top))) continue;
        const cell = posToCell(pos.left, pos.top, grid);
        const clampedCol = clamp(cell.col, 0, cols - 1);
        const clampedRow = Math.max(0, cell.row);
        const k = key(clampedCol, clampedRow);
        if (occupied.has(k)) continue;
        occupied.add(k);
        positions[id] = cellToPos(clampedCol, clampedRow, grid);
    }

    // Segunda passada: aloca os restantes em ordem.
    let cursorCol = 0;
    let cursorRow = 0;
    for (const id of ids) {
        if (positions[id]) continue;
        const free = findFreeCell(occupied, cursorCol, cursorRow, cols, maxRows);
        occupied.add(key(free.col, free.row));
        positions[id] = cellToPos(free.col, free.row, grid);
        cursorCol = (free.col + 1) % cols;
        cursorRow = free.col + 1 >= cols ? free.row + 1 : free.row;
    }

    return positions;
}

/**
 * Resolve a posição final de um ícone solto, evitando sobreposição na grade.
 */
export function resolveGridDrop({ id, left, top, ids, positions = {}, cols = 8, maxRows = 500, grid = DESKTOP_GRID }) {
    const safeCols = Math.max(1, toInt(cols, 8));
    const safeMaxRows = Math.max(1, toInt(maxRows, 500));
    const snapped = snapToGrid(left, top, grid);
    const preferredCol = clamp(snapped.col, 0, safeCols - 1);
    const preferredRow = clamp(snapped.row, 0, safeMaxRows - 1);

    const occupied = new Set();
    for (const otherId of ids) {
        if (String(otherId) === String(id)) continue;
        const pos = positions[otherId];
        if (!pos) continue;
        const cell = posToCell(pos.left, pos.top, grid);
        occupied.add(key(clamp(cell.col, 0, safeCols - 1), Math.max(0, cell.row)));
    }

    const free = findFreeCell(occupied, preferredCol, preferredRow, safeCols, safeMaxRows);
    return cellToPos(free.col, free.row, grid);
}
