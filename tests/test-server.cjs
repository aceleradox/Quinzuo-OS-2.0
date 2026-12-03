const { spawn } = require('node:child_process');
const { mkdtemp, rm } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const path = require('node:path');

async function startTestServer() {
    const directory = await mkdtemp(path.join(tmpdir(), 'quinzuo-test-'));
    const child = spawn(process.execPath, [path.resolve(__dirname, '../server.js')], {
        env: {
            ...process.env,
            PORT: '0',
            QUINZUO_HOST: '127.0.0.1',
            QUINZUO_VHD_PATH: path.join(directory, 'vhd.sqlite')
        },
        stdio: ['ignore', 'pipe', 'pipe']
    });
    const closed = new Promise((resolve) => child.once('close', resolve));
    let output = '';
    child.stderr.on('data', (chunk) => { output += chunk; });

    async function stop() {
        child.kill();
        await closed;
        await rm(directory, { recursive: true, force: true });
    }

    try {
        const port = await new Promise((resolve, reject) => {
            const timeout = setTimeout(() => reject(new Error(output || 'Servidor de teste não iniciou')), 10_000);
            const fail = (error) => {
                clearTimeout(timeout);
                reject(error);
            };
            child.once('error', fail);
            closed.then((code) => fail(new Error(`Servidor de teste encerrou (${code})\n${output}`)));
            let stdout = '';
            child.stdout.on('data', (chunk) => {
                stdout += chunk;
                const match = stdout.match(/http:\/\/localhost:(\d+)/);
                if (match) {
                    clearTimeout(timeout);
                    resolve(match[1]);
                }
            });
        });
        return { url: `http://127.0.0.1:${port}`, stop };
    } catch (error) {
        await stop();
        throw error;
    }
}

module.exports = { startTestServer };
