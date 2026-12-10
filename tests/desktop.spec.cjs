const { test: base, expect } = require('@playwright/test');
const { startTestServer } = require('./test-server.cjs');

const test = base.extend({
    os: async ({ page }, use) => {
        const server = await startTestServer();
        try {
            await use({
                async boot({ reload = false } = {}) {
                    if (reload) await page.reload();
                    else await page.goto(server.url);
                    await page.getByRole('button', { name: 'Salvar e Iniciar', exact: true }).click();
                    await expect(page.locator('#desktop')).toBeVisible({ timeout: 40_000 });
                    await expect(page.locator('#topBar')).toBeVisible();
                },
                async openNotepad() {
                    await page.locator('#btnStart').click();
                    await page.locator('#startTiles').getByRole('button', { name: /Bloco de Notas/ }).click();
                },
                async seed(route, data) {
                    const response = await page.request.post(server.url + '/api/' + route, { data });
                    await expect(response).toBeOK();
                }
            });
        } finally {
            await server.stop();
        }
    }
});

test('inicia, salva uma nota e reabre o arquivo após recarregar', async ({ page, os }) => {
    await os.boot();
    await os.openNotepad();
    await page.locator('#np_name').fill('teste.txt');
    await page.locator('#np_editor').fill('Minha nota\nSegunda linha');
    await page.locator('#np_save').click();
    await expect(page.locator('#np_status')).toContainText('criado no VHD');

    await os.boot({ reload: true });
    await page.locator('#desktop .desktop-file[data-name="teste.txt"]').dblclick();
    await expect(page.locator('#np_name')).toHaveValue('teste.txt');
    await expect(page.locator('#np_editor')).toHaveValue('Minha nota\nSegunda linha');
});

test('minimiza, restaura pelo dock e fecha o Bloco de Notas', async ({ page, os }) => {
    await os.boot();
    await os.openNotepad();
    const window = page.locator('.window').filter({ has: page.locator('#np_editor') });
    const tile = page.locator('#dockRunning .dock-item').filter({ hasText: 'Bloco de Notas' });
    await expect(window).toBeVisible();
    await expect(tile).toBeVisible();
    await window.locator('button.win-min').click();
    await expect(window).toBeHidden();
    await tile.locator('.dock-icon').click();
    await expect(window).toBeVisible();
    await window.locator('button.win-close').click();
    await expect(window).toHaveCount(0);
    await expect(tile).toHaveCount(0);
});

test('exibe somente os arquivos da partição selecionada', async ({ page, os }) => {
    await os.seed('fs', { name: 'disco-um.txt', partitionId: 1 });
    await os.seed('fs', { name: 'disco-dois.txt', partitionId: 2 });
    await os.boot();
    await page.locator('#btnVhd').click();
    const list = page.locator('#flp_list');
    await expect(list).toContainText('disco-um.txt');
    await expect(list).not.toContainText('disco-dois.txt');
    await page.locator('#flp_new').click();
    await expect(list).toContainText('disco-dois.txt');
    await page.locator('#flp_prev').click();
    await expect(list).toContainText('disco-um.txt');
    await page.locator('#flp_next').click();
    await expect(page.locator('#flp_vhd')).toContainText('VHD 2 / 2');
    await expect(list).toContainText('disco-dois.txt');
    await expect(list).not.toContainText('disco-um.txt');
});

test('mantém o texto e permite salvar novamente após uma falha', async ({ page, os }) => {
    await os.boot();
    await os.openNotepad();
    const editor = page.locator('#np_editor');
    const status = page.locator('#np_status');
    await editor.fill('Texto que precisa ser preservado');
    await page.route('**/api/fs', (route) => route.fulfill({ status: 503 }), { times: 1 });
    await page.locator('#np_save').click();
    await expect(status).toContainText('Falha ao criar');
    await expect(editor).toHaveValue('Texto que precisa ser preservado');
    await page.locator('#np_save').click();
    await expect(status).toContainText('criado no VHD');
});

test('aplica o wallpaper escolhido imediatamente e após recarregar', async ({ page, os }) => {
    await os.boot();
    await page.locator('#btnConfig').click();
    await page.locator('[data-cfg-key="wallpaper"]').selectOption('grid');
    await page.locator('#cfg_save').click();
    const desktop = page.locator('#desktop');
    await expect(desktop).toHaveCSS('background-size', '28px 28px, 28px 28px, cover');
    await expect(page.locator('#cfg_status')).toContainText('Configurações salvas');
    await page.reload();
    await expect(page.getByRole('button', { name: 'Salvar e Iniciar', exact: true })).toBeVisible();
    await expect(desktop).toHaveCSS('background-size', '28px 28px, 28px 28px, cover');
});

async function getIconPos(locator) {
    return locator.evaluate((el) => ({
        left: Math.round(parseFloat(el.style.left) || 0),
        top: Math.round(parseFloat(el.style.top) || 0)
    }));
}

async function dragIconTo(page, locator, targetLeft, targetTop) {
    const gridBox = await page.locator('#desktopFilesGrid').boundingBox();
    const box = await locator.boundingBox();
    const startX = box.x + box.width / 2;
    const startY = box.y + box.height / 2;
    const endX = gridBox.x + targetLeft + box.width / 2;
    const endY = gridBox.y + targetTop + box.height / 2;

    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.mouse.move(endX, endY, { steps: 6 });
    await page.mouse.up();
}

function rectsOverlap(a, b) {
    return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

test('mantém o alinhamento em grade ativo por padrão sem opção de desativar e corrige posições salvas fora da grade', async ({ page, os }) => {
    await os.seed('fs', { name: 'alfa.txt', content: 'A' });
    await os.seed('fs', { name: 'beta.txt', content: 'B' });
    await page.addInitScript(() => {
        if (!localStorage.getItem('quinzuoIconPos')) {
            localStorage.setItem('quinzuoIconPos', JSON.stringify({
                'app:minesweeper': { left: 18, top: 16 },
                '1': { left: 20, top: 18 },
                '2': { left: 237, top: 179 }
            }));
        }
    });
    await os.boot();

    const mines = page.locator('#desktop .desktop-file[data-name="Campo Minado"]');
    const alfa = page.locator('#desktop .desktop-file[data-name="alfa.txt"]');
    const beta = page.locator('#desktop .desktop-file[data-name="beta.txt"]');

    await expect(page.locator('#desktopFilesGrid')).toHaveAttribute('data-align-grid', 'true');

    // Menu de contexto não oferece opção para desativar a grade, apenas organizar
    await page.locator('#desktopFilesGrid').click({ button: 'right', position: { x: 600, y: 300 } });
    await expect(page.locator('#contextMenu [data-action="toggle-grid"]')).toHaveCount(0);
    await expect(page.locator('#contextMenu [data-action="arrange-grid"]')).toBeVisible();
    await page.locator('#desktopFilesGrid').click({ position: { x: 400, y: 300 } });

    // Todos os ícones devem estar alinhados à grade (origin 12, passo 92x94) e sem sobreposição
    const icons = [mines, alfa, beta];
    const boxes = [];
    for (const icon of icons) {
        const pos = await getIconPos(icon);
        expect((pos.left - 12) % 92).toBe(0);
        expect((pos.top - 12) % 94).toBe(0);
        boxes.push(await icon.boundingBox());
    }
    for (let i = 0; i < boxes.length; i += 1) {
        for (let j = i + 1; j < boxes.length; j += 1) {
            expect(rectsOverlap(boxes[i], boxes[j])).toBe(false);
        }
    }
});

test('alinha automaticamente ao arrastar, impede sobreposição e permite organizar ícones na grade', async ({ page, os }) => {
    await os.seed('fs', { name: 'um.txt', content: '1' });
    await os.seed('fs', { name: 'dois.txt', content: '2' });
    await os.boot();

    const mines = page.locator('#desktop .desktop-file[data-name="Campo Minado"]');
    const um = page.locator('#desktop .desktop-file[data-name="um.txt"]');
    const dois = page.locator('#desktop .desktop-file[data-name="dois.txt"]');

    // Arrasta "um.txt" para uma posição fora da grade e verifica encaixe automático
    await dragIconTo(page, um, 210, 195);
    const umSnapped = await getIconPos(um);
    expect(umSnapped).toEqual({ left: 196, top: 200 });

    // Tenta arrastar "dois.txt" exatamente sobre "Campo Minado" e verifica ausência de sobreposição
    const minesPos = await getIconPos(mines);
    await dragIconTo(page, dois, minesPos.left, minesPos.top);
    const doisSnapped = await getIconPos(dois);
    expect((doisSnapped.left - 12) % 92).toBe(0);
    expect((doisSnapped.top - 12) % 94).toBe(0);
    expect(doisSnapped).not.toEqual(minesPos);
    expect(rectsOverlap(await mines.boundingBox(), await dois.boundingBox())).toBe(false);

    // Usa "Organizar ícones na grade" para compactar com espaçamento uniforme
    await page.locator('#desktopFilesGrid').click({ button: 'right', position: { x: 600, y: 300 } });
    await page.locator('#contextMenu [data-action="arrange-grid"]').click();
    expect(await getIconPos(mines)).toEqual({ left: 12, top: 12 });
    expect(await getIconPos(um)).toEqual({ left: 12, top: 106 });
    expect(await getIconPos(dois)).toEqual({ left: 12, top: 200 });
});
