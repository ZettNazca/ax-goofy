import { pathBasename, pathDirname, pathJoin } from "../pathUtils";

describe("pathUtils", () => {
  it("pathDirname extracts parent directory", () => {
    expect(pathDirname("/a/b/c.txt")).toBe("/a/b");
    expect(pathDirname("C:\\Users\\a\\b.txt")).toBe("C:/Users/a");
  });

  it("pathBasename extracts file name", () => {
    expect(pathBasename("/a/b/c.txt")).toBe("c.txt");
  });

  it("pathJoin joins dir and name", () => {
    expect(pathJoin("/a/b", "c.txt")).toBe("/a/b/c.txt");
    expect(pathJoin("/a/b/", "c.txt")).toBe("/a/b/c.txt");
  });
});
