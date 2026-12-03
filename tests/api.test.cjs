const assert = require('node:assert/strict');
const { test } = require('node:test');
const { startTestServer } = require('./test-server.cjs');

async function testApi(t) {
    const server = await startTestServer();
    t.after(server.stop);
    return async (route, method = 'GET', body) => {
        const response = await fetch(server.url + '/api/' + route, {
            method,
            headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
            body: body === undefined ? undefined : JSON.stringify(body)
        });
        const result = await response.json();
        assert.equal(response.status, 200, JSON.stringify(result));
        return result;
    };
}

test('VHD cria, renomeia, envia à lixeira, restaura e exclui uma nota', async (t) => {
    const api = await testApi(t);
    const content = 'Olá, Quinzuo!\nSegunda linha.';
    const { id } = await api('fs', 'POST', { name: 'nota.txt', content, partitionId: 2 });
    assert.equal((await api('fs')).find((file) => file.id === id).content, content);

    await api(`fs/${id}`, 'PUT', { name: 'renomeada.txt' });
    await api(`fs/${id}/trash`, 'PUT');
    assert.deepEqual(await api('fs'), []);
    const [trashed] = await api('fs/trash');
    assert.equal(trashed.id, id);
    assert.equal(trashed.name, 'renomeada.txt');

    await api(`fs/${id}/restore`, 'PUT');
    assert.deepEqual(await api('fs/trash'), []);
    const [restored] = await api('fs');
    assert.deepEqual(restored, { ...trashed, content, partition_id: 2 });

    await api(`fs/${id}`, 'PUT', { content: 'Texto atualizado' });
    assert.equal((await api('fs'))[0].content, 'Texto atualizado');
    await api(`fs/${id}/trash`, 'PUT');
    await api(`fs/${id}`, 'DELETE');
    assert.deepEqual(await api('fs/trash'), []);
});

test('API salva e carrega as preferências do usuário', async (t) => {
    const api = await testApi(t);
    const preferences = { wallpaper: 'grid', audio: false };
    assert.deepEqual(await api('settings'), {});
    await api('settings', 'POST', preferences);
    assert.deepEqual(await api('settings'), preferences);
    await api('settings', 'DELETE');
    assert.deepEqual(await api('settings'), {});
});
