import {
  getLastSessionPath,
  resolveBootstrapPath,
  STARTUP_MODE_CUSTOM,
  STARTUP_MODE_HOME,
  STARTUP_MODE_LAST,
  type SessionTabsSnapshot,
} from "../startupDir";

describe("resolveBootstrapPath", () => {
  const base = {
    homeDir: "/Users/me",
    customStartupPath: "/custom",
    lastSessionPath: "/last/session",
  };

  it("prefers non-empty active tab path", () => {
    expect(
      resolveBootstrapPath("/active/path", {
        ...base,
        startupMode: STARTUP_MODE_HOME,
      })
    ).toBe("/active/path");
  });

  it("uses home when mode is home and tab path empty", () => {
    expect(
      resolveBootstrapPath("", {
        ...base,
        startupMode: STARTUP_MODE_HOME,
      })
    ).toBe("/Users/me");
  });

  it("uses custom path when mode is custom", () => {
    expect(
      resolveBootstrapPath("", {
        ...base,
        startupMode: STARTUP_MODE_CUSTOM,
      })
    ).toBe("/custom");
  });

  it("falls back to home when custom path blank", () => {
    expect(
      resolveBootstrapPath("", {
        ...base,
        startupMode: STARTUP_MODE_CUSTOM,
        customStartupPath: "  ",
      })
    ).toBe("/Users/me");
  });

  it("uses last session path when mode is last", () => {
    expect(
      resolveBootstrapPath("", {
        ...base,
        startupMode: STARTUP_MODE_LAST,
      })
    ).toBe("/last/session");
  });

  it("falls back to / when home unavailable", () => {
    expect(
      resolveBootstrapPath("", {
        ...base,
        homeDir: null,
        startupMode: STARTUP_MODE_HOME,
        lastSessionPath: null,
      })
    ).toBe("/");
  });
});

describe("getLastSessionPath", () => {
  const persisted: SessionTabsSnapshot = {
    leftPane: {
      tabs: [{ path: "" }],
      activeTabIndex: 0,
    },
    rightPane: {
      tabs: [{ path: "/right/active" }],
      activeTabIndex: 0,
    },
  };

  it("returns active tab path from any pane", () => {
    expect(getLastSessionPath(persisted)).toBe("/right/active");
  });

  it("returns null when no persisted data", () => {
    expect(getLastSessionPath(null)).toBeNull();
  });
});
