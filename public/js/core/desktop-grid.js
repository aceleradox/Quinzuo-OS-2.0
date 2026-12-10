export const DESKTOP_GRID = Object.freeze({
    originX: 12,
    originY: 12,
    cellWidth: 92,
    cellHeight: 94,
    iconWidth: 84,
    iconHeight: 80
});

function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
}

export function cellKey(col, row) {
    return `${col},${row}`;
}

export function getGridDimensions(bounds = {}) {
    const width = Number(bounds.width) > 0 ? Number(bounds.width) : 1024;
    const height = Number(bounds.height) > 0 ? Number(bounds.height) : 720;

    const usableWidth = Math.max(DESKTOP_GRID.iconWidth, width - DESKTOP_GRID.originX);
    const usableHeight = Math.max(DESKTOP_GRID.iconHeight, height - DESKTOP_GRID.originY);

    const cols = Math.max(1, Math.floor((usableWidth - DESKTOP_GRID.iconWidth) / DESKTOP_GRID.cellWidth) + 1);
    const rows = Math.max(1, Math.floor((usableHeight - DESKTOP_GRID.iconHeight) / DESKTOP_GRID.cellHeight) + 1);
    return { cols, rows };
}

export function cellToPosition(col, row) {
    return {
        left: DESKTOP_GRID.originX + col * DESKTOP_GRID.cellWidth,
        top: DESKTOP_GRID.originY + row * DESKTOP_GRID.cellHeight
    };
}

export function positionToCell(left, top, bounds = {}) {
    const { cols, rows } = getGridDimensions(bounds);
    const rawCol = Math.round((Number(left) - DESKTOP_GRID.originX) / DESKTOP_GRID.cellWidth);
    const rawRow = Math.round((Number(top) - DESKTOP_GRID.originY) / DESKTOP_GRID.cellHeight);
    return {
        col: clamp(Number.isFinite(rawCol) ? rawCol : 0, 0, cols - 1),
        row: clamp(Number.isFinite(rawRow) ? rawRow : 0, 0, rows - 1)
    };
}

export function isValidPosition(pos) {
    return Boolean(pos && Number.isFinite(Number(pos.left)) && Number.isFinite(Number(pos.top)));
}

export function findFirstFreeCell(occupied, bounds = {}) {
    const { rows } = getGridDimensions(bounds);
    for (let col = 0; ; col += 1) {
        for (let row = 0; row < rows; row += 1) {
            if (!occupied.has(cellKey(col, row))) {
                return { col, row };
            }
        }
    }
}

export function findNearestFreeCell(targetCell, occupied, bounds = {}) {
    const { cols, rows } = getGridDimensions(bounds);
    const targetCol = clamp(targetCell.col, 0, cols - 1);
    const targetRow = clamp(targetCell.row, 0, rows - 1);

    if (!occupied.has(cellKey(targetCol, targetRow))) {
        return { col: targetCol, row: targetRow };
    }

    let best = null;
    let bestSqDist = Infinity;
    let bestManhattan = Infinity;

    for (let col = 0; col < cols; col += 1) {
        for (let row = 0; row < rows; row += 1) {
            if (occupied.has(cellKey(col, row))) continue;
            const dCol = col - targetCol;
            const dRow = row - targetRow;
            const sqDist = dCol * dCol + dRow * dRow;
            const manhattan = Math.abs(dCol) + Math.abs(dRow);
            if (
                sqDist < bestSqDist ||
                (sqDist === bestSqDist && manhattan < bestManhattan) ||
                (sqDist === bestSqDist && manhattan === bestManhattan && (col < best.col || (col === best.col && row < best.row)))
            ) {
                best = { col, row };
                bestSqDist = sqDist;
                bestManhattan = manhattan;
            }
        }
    }

    return best || findFirstFreeCell(occupied, bounds);
}

export function buildOccupiedCells(activeKeys, positions, bounds = {}, excludeKey = null) {
    const occupied = new Set();
    const exclude = excludeKey === null || excludeKey === undefined ? null : String(excludeKey);
    for (const rawKey of activeKeys) {
        const key = String(rawKey);
        if (exclude !== null && key === exclude) continue;
        const pos = positions[key];
        if (!isValidPosition(pos)) continue;
        const cell = positionToCell(pos.left, pos.top, bounds);
        occupied.add(cellKey(cell.col, cell.row));
    }
    return occupied;
}

export function snapPositionToGrid(key, rawPos, activeKeys, positions, bounds = {}) {
    const occupied = buildOccupiedCells(activeKeys, positions, bounds, key);
    const targetCell = positionToCell(rawPos.left, rawPos.top, bounds);
    const freeCell = findNearestFreeCell(targetCell, occupied, bounds);
    return cellToPosition(freeCell.col, freeCell.row);
}

export function alignPositionsToGrid(activeKeys, positions, bounds = {}) {
    const nextPositions = { ...positions };
    const occupied = new Set();
    const positioned = [];
    const unpositioned = [];

    activeKeys.forEach((rawKey, index) => {
        const key = String(rawKey);
        const pos = positions[key];
        if (isValidPosition(pos)) {
            const left = Number(pos.left);
            const top = Number(pos.top);
            const cell = positionToCell(left, top, bounds);
            positioned.push({ key, left, top, cell, index });
        } else {
            unpositioned.push(key);
        }
    });

    positioned.sort((a, b) => (
        a.cell.col - b.cell.col ||
        a.cell.row - b.cell.row ||
        a.left - b.left ||
        a.top - b.top ||
        a.index - b.index
    ));

    let changed = false;

    for (const entry of positioned) {
        const cell = findNearestFreeCell(entry.cell, occupied, bounds);
        occupied.add(cellKey(cell.col, cell.row));
        const snapped = cellToPosition(cell.col, cell.row);
        if (entry.left !== snapped.left || entry.top !== snapped.top) {
            changed = true;
        }
        nextPositions[entry.key] = snapped;
    }

    for (const key of unpositioned) {
        const cell = findFirstFreeCell(occupied, bounds);
        occupied.add(cellKey(cell.col, cell.row));
        nextPositions[key] = cellToPosition(cell.col, cell.row);
        changed = true;
    }

    return { positions: nextPositions, changed };
}

export function arrangePositionsToGrid(activeKeys, positions, bounds = {}) {
    const nextPositions = { ...positions };
    const { rows } = getGridDimensions(bounds);
    let changed = false;

    activeKeys.forEach((rawKey, index) => {
        const key = String(rawKey);
        const col = Math.floor(index / rows);
        const row = index % rows;
        const target = cellToPosition(col, row);
        const prev = positions[key];
        if (!isValidPosition(prev) || Number(prev.left) !== target.left || Number(prev.top) !== target.top) {
            changed = true;
        }
        nextPositions[key] = target;
    });

    return { positions: nextPositions, changed };
}
