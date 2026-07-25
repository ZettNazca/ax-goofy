import { effectiveDir } from "../effectiveDir";

describe("effectiveDir", () => {
  it("returns trimmed activeTabPath when non-empty", () => {
    expect(effectiveDir("/Users/test/docs", "/Users/test")).toBe("/Users/test/docs");
    expect(effectiveDir("  /var/log  ", "/Users/test")).toBe("/var/log");
  });

  it("falls back to homeDir when activeTabPath is empty or whitespace", () => {
    expect(effectiveDir("", "/Users/test")).toBe("/Users/test");
    expect(effectiveDir("   ", "/Users/test")).toBe("/Users/test");
    expect(effectiveDir(null, "/Users/test")).toBe("/Users/test");
    expect(effectiveDir(undefined, "/Users/test")).toBe("/Users/test");
  });

  it("falls back to '/' when both activeTabPath and homeDir are empty or missing", () => {
    expect(effectiveDir("", "")).toBe("/");
    expect(effectiveDir(null, null)).toBe("/");
    expect(effectiveDir(undefined, undefined)).toBe("/");
  });
});
