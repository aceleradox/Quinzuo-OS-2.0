const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { test } = require('node:test');

async function loadGridModule() {
    const modPath = path.resolve(__dirname, '..', 'public', 'js', 'core', 'desktop-grid.js');
    return import(pathToFileURL(modPath).href);
}

test('cellToPosition e positionToCell mantêm espaçamento uniforme dentro dos limites', async () => {
    const { DESKTOP_GRID, cellToPosition, positionToCell } = await loadGridModule();
    const bounds = { width: 1440, height: 860 };

    const c00 = cellToPosition(0, 0);
    const c10 = cellToPosition(1, 0);
    const c01 = cellToPosition(0, 1);

    assert.deepEqual(c00, { left: DESKTOP_GRID.originX, top: DESKTOP_GRID.originY });
    assert.equal(c10.left - c00.left, DESKTOP_GRID.cellWidth);
    assert.equal(c01.top - c00.top, DESKTOP_GRID.cellHeight);

    assert.deepEqual(positionToCell(c10.left + 18, c01.top - 15, bounds), { col: 1, row: 1 });
    assert.deepEqual(positionToCell(-200, -100, bounds), { col: 0, row: 0 });

    const farCell = positionToCell(9999, 9999, bounds);
    const farPos = cellToPosition(farCell.col, farCell.row);
    assert.ok(farPos.left + DESKTOP_GRID.iconWidth <= bounds.width);
    assert.ok(farPos.top + DESKTOP_GRID.iconHeight <= bounds.height);
});

test('snapPositionToGrid encaixa na célula mais próxima e impede sobreposição', async () => {
    const { cellToPosition, snapPositionToGrid } = await loadGridModule();
    const bounds = { width: 1024, height: 720 };
    const activeKeys = ['app:minesweeper', '1', '2'];
    const positions = {
        'app:minesweeper': cellToPosition(0, 0),
        '1': cellToPosition(0, 1),
        '2': cellToPosition(2, 2)
    };

    const freeTarget = cellToPosition(3, 1);
    const snappedFree = snapPositionToGrid(
        '2',
        { left: freeTarget.left + 14, top: freeTarget.top - 12 },
        activeKeys,
        positions,
        bounds
    );
    assert.deepEqual(snappedFree, freeTarget);

    const occupiedTarget = cellToPosition(0, 0);
    const snappedNoOverlap = snapPositionToGrid(
        '2',
        { left: occupiedTarget.left + 4, top: occupiedTarget.top + 3 },
        activeKeys,
        positions,
        bounds
    );
    assert.notDeepEqual(snappedNoOverlap, positions['app:minesweeper']);
    assert.notDeepEqual(snappedNoOverlap, positions['1']);
    assert.deepEqual(snappedNoOverlap, cellToPosition(1, 0));
});

test('alignPositionsToGrid alinha ícones soltos e resolve colisões preservando outras partições', async () => {
    const { DESKTOP_GRID, alignPositionsToGrid } = await loadGridModule();
    const bounds = { width: 1024, height: 720 };
    const activeKeys = ['app:minesweeper', '1', '2', '3'];
    const initial = {
        'app:minesweeper': { left: 15, top: 17 },
        '1': { left: 20, top: 19 },
        '2': { left: 210, top: 205 },
        '99': { left: 333, top: 222 }
    };

    const { positions, changed } = alignPositionsToGrid(activeKeys, initial, bounds);
    assert.equal(changed, true);

    const coords = new Set();
    for (const key of activeKeys) {
        const pos = positions[key];
        assert.equal((pos.left - DESKTOP_GRID.originX) % DESKTOP_GRID.cellWidth, 0);
        assert.equal((pos.top - DESKTOP_GRID.originY) % DESKTOP_GRID.cellHeight, 0);
        const id = `${pos.left},${pos.top}`;
        assert.equal(coords.has(id), false, `Ícone ${key} sobreposto em ${id}`);
        coords.add(id);
    }

    assert.deepEqual(positions['99'], initial['99']);
    assert.equal(alignPositionsToGrid(activeKeys, positions, bounds).changed, false);
});

test('arrangePositionsToGrid organiza ícones sequencialmente com espaçamento uniforme e sem sobreposição', async () => {
    const { cellToPosition, arrangePositionsToGrid } = await loadGridModule();
    const bounds = { width: 320, height: 220 };
    const activeKeys = ['app:minesweeper', '1', '2', '3'];
    const initial = {
        'app:minesweeper': { left: 240, top: 150 },
        '1': { left: 50, top: 45 },
        '2': { left: 50, top: 45 },
        '3': { left: 180, top: 90 }
    };

    const { positions, changed } = arrangePositionsToGrid(activeKeys, initial, bounds);
    assert.equal(changed, true);
    assert.deepEqual(positions['app:minesweeper'], cellToPosition(0, 0));
    assert.deepEqual(positions['1'], cellToPosition(0, 1));
    assert.deepEqual(positions['2'], cellToPosition(1, 0));
    assert.deepEqual(positions['3'], cellToPosition(1, 1));
});
