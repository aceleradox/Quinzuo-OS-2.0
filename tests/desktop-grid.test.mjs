import test from 'node:test';
import assert from 'node:assert/strict';
import { DESKTOP_GRID, cellToPos, posToCell, snapToGrid, gridCapacity, findFreeCell, arrangeInGrid, resolveGridDrop } from '../public/js/core/desktop-grid.js';

test('snapToGrid alinha para a célula mais próxima', () => {
  const p = snapToGrid(100, 110, DESKTOP_GRID);
  assert.deepEqual({ left: p.left, top: p.top }, { left: 108, top: 116 });
});

test('posToCell/cellToPos são consistentes', () => {
  const cell = posToCell(204, 220, DESKTOP_GRID);
  const pos = cellToPos(cell.col, cell.row, DESKTOP_GRID);
  assert.equal(pos.col, 2);
  assert.equal(pos.row, 2);
  assert.equal(pos.left, 204);
  assert.equal(pos.top, 220);
});

test('findFreeCell pula células ocupadas e escolhe a livre mais próxima', () => {
  const occupied = new Set(['0:0', '1:0']);
  const free = findFreeCell(occupied, 0, 0, 4, 10);
  // (0,1) está a distância Manhattan 1 de (0,0); (2,0) está a distância 2.
  assert.deepEqual(free, { col: 0, row: 1 });
});

test('arrangeInGrid não sobrepõe ícones', () => {
  const ids = ['a', 'b', 'c', 'd'];
  const existing = {
    a: { left: 12, top: 12 },
    b: { left: 12, top: 12 }, // colisão proposital
    c: { left: 108, top: 12 }
  };
  const pos = arrangeInGrid(ids, existing, { cols: 3, grid: DESKTOP_GRID });
  const keys = Object.values(pos).map((p) => `${p.left},${p.top}`);
  assert.equal(new Set(keys).size, ids.length);
});

test('resolveGridDrop evita sobreposição ao soltar', () => {
  const ids = ['a', 'b'];
  const positions = {
    a: { left: 12, top: 12 },
    b: { left: 108, top: 12 }
  };
  // tenta soltar "b" em cima de "a" (0,0 ocupada por "a"); a célula livre mais próxima é (1,0)
  const resolved = resolveGridDrop({ id: 'b', left: 14, top: 10, ids, positions, cols: 4, grid: DESKTOP_GRID });
  assert.notDeepEqual({ left: resolved.left, top: resolved.top }, { left: 12, top: 12 });
  assert.deepEqual({ left: resolved.left, top: resolved.top }, { left: 108, top: 12 });
});

test('gridCapacity calcula colunas/linhas', () => {
  const cap = gridCapacity(800, 600, DESKTOP_GRID);
  assert.equal(cap.cols, 8);
  assert.equal(cap.rows, 5);
});