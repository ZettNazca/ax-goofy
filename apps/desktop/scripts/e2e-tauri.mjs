#!/usr/bin/env node
/**
 * RFC-023 Tauri 文件操作回归：
 * 1. Rust 单测（含 F5/F7 fixture 等价 + 回收站恢复）
 * 2. Playwright Web 壳冒烟
 */
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const desktopRoot = join(__dirname, "..");
const tauriManifest = join(desktopRoot, "src-tauri", "Cargo.toml");

function run(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, {
    cwd: desktopRoot,
    stdio: "inherit",
    shell: false,
    ...opts,
  });
  if (r.status !== 0) {
    process.exit(r.status ?? 1);
  }
}

console.log("== RFC-023 e2e:tauri — Rust file_ops + trash_restore ==");
run("cargo", ["test", "--manifest-path", tauriManifest, "file_ops", "--", "--nocapture"]);
run("cargo", ["test", "--manifest-path", tauriManifest, "trash_restore", "--", "--nocapture"]);

console.log("== RFC-023 e2e:tauri — Playwright web shell smoke ==");
run("pnpm", ["exec", "playwright", "test", "e2e/smoke.spec.ts"], {
  env: { ...process.env, E2E_TEST: "1" },
});

console.log("== e2e:tauri — file ops (keyboard + menu-command bridge) ==");
run("pnpm", [
  "exec",
  "playwright",
  "test",
  "e2e/file-ops-keyboard.spec.ts",
  "e2e/file-pane-menu-command.spec.ts",
], {
  env: { ...process.env, E2E_TEST: "1" },
});

console.log("== RFC-019 e2e:tauri — archive VFS J1–J7 (mock shell) ==");
run("pnpm", ["exec", "playwright", "test", "e2e/archive-virtual-path.spec.ts"], {
  env: { ...process.env, E2E_TEST: "1" },
});

console.log("e2e:tauri OK");
