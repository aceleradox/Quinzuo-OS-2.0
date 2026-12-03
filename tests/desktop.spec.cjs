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
