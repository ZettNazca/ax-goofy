import { readFileSync } from "node:fs";
import type { PlaywrightTestConfig } from "@playwright/test";
import { defineConfig } from "@playwright/test";

const { port: devPort } = JSON.parse(
    readFileSync(new URL("./config/desktop-dev-port.json", import.meta.url), "utf8"),
) as { port: number };

const E2E_BASE_URL = `http://localhost:${devPort}`;

/**
 * Read environment variables from file.
 * https://github.com/motdotla/dotenv
 */
// require('dotenv').config();

/**
 * See https://playwright.dev/docs/test-configuration.
 */
const config: PlaywrightTestConfig = {
    testDir: "./e2e",
    /* Maximum time one test can run for. */
    timeout: 30 * 1000,
    expect: {
        /**
         * Maximum time expect() should wait for the condition to be met.
         * For example in `await expect(locator).toHaveText();`
         */
        timeout: 5000,
    },
    /* Run tests in files in parallel */
    fullyParallel: true,
    /* Fail the build on CI if you accidentally left test.only in the source code. */
    forbidOnly: !!process.env.CI,
    /* Retry on CI only */
    retries: process.env.CI ? 2 : 0,
    /* Opt out of parallel tests on CI. */
    workers: process.env.CI ? 1 : undefined,
    /* Reporter to use. See https://playwright.dev/docs/test-reporters */
    reporter: "list",
    /* Shared settings for all the projects below. See https://playwright.dev/docs/api/class-testoptions. */
    use: {
        actionTimeout: 0,
        baseURL: E2E_BASE_URL,
        trace: "on-first-retry",
    },

    webServer: {
        command: "VITE_E2E_MOCK=true pnpm run dev",
        url: E2E_BASE_URL,
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
    },
};

export default config;
