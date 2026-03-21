// Jest + ts-jest 下 JSON 的 ESM 默认导入不稳定，使用 require 读取配置
// eslint-disable-next-line @typescript-eslint/no-require-imports -- Jest 环境显式读取 JSON
const desktopDevPort = require("../../../config/desktop-dev-port.json") as {
    port: number;
};

/**
 * 约束 `config/desktop-dev-port.json` 与 Tauri `devUrl`、Vite server.port 同源；
 * 修改端口时请同步更新 `apps/desktop/src-tauri/tauri.conf.json` 的 `devUrl`。
 */
describe("desktop-dev-port 配置", () => {
    it("端口为合法 TCP 端口", () => {
        expect(typeof desktopDevPort.port).toBe("number");
        expect(desktopDevPort.port).toBeGreaterThan(0);
        expect(desktopDevPort.port).toBeLessThan(65536);
    });

    it("当前与文档约定的桌面开发端口一致", () => {
        expect(desktopDevPort.port).toBe(1420);
    });
});
