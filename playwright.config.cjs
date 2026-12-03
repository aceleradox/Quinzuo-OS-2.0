const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
    testDir: './tests',
    testMatch: '**/*.spec.cjs',
    fullyParallel: true,
    outputDir: './test-results',
    timeout: 90_000,
    use: {
        channel: process.env.QUINZUO_BROWSER_CHANNEL,
        viewport: { width: 1440, height: 900 }
    }
});
