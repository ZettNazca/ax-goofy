import { readFileSync } from "node:fs";
import type { PlaywrightTestConfig } from "@playwright/test";
import { defineConfig } from "@playwright/test";

const { port: e2ePort } = JSON.parse(
    readFileSync(new URL("./config/desktop-e2e-port.json", import.meta.url), "utf8"),
) as { port: number };

const E2E_BASE_URL = `http://localhost:${e2ePort}`;

/**
 * See https://playwright.dev/docs/test-configuration.
 */
const config: PlaywrightTestConfig = {
    testDir: "./e2e",
    timeout: 30 * 1000,
    expect: {
        timeout: 5000,
    },
    fullyParallel: true,
    forbidOnly: !!process.env.CI,
    retries: process.env.CI ? 2 : 0,
    workers: process.env.CI ? 1 : undefined,
    reporter: "list",
    use: {
        actionTimeout: 0,
        baseURL: E2E_BASE_URL,
        trace: "on-first-retry",
    },

    webServer: {
        /** 仅占用 E2E 端口（4176），永不复用 1422 上的 Tauri / 日常 dev */
        command: "pnpm run dev:e2e",
        url: E2E_BASE_URL,
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
    },
};

export default config;