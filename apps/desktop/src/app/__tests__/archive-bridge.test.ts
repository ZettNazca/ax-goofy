import {
  ARCHIVE_EXTENSIONS,
  isArchiveFile,
  parseVirtualPath,
} from "../../api/archive-bridge";

describe("ARCHIVE_EXTENSIONS", () => {
  it("lists longer tar suffixes before .tar", () => {
    const tarIndex = ARCHIVE_EXTENSIONS.indexOf(".tar");
    expect(ARCHIVE_EXTENSIONS.indexOf(".tar.bz2")).toBeLessThan(tarIndex);
    expect(ARCHIVE_EXTENSIONS.indexOf(".tar.xz")).toBeLessThan(tarIndex);
    expect(ARCHIVE_EXTENSIONS.indexOf(".tar.gz")).toBeLessThan(tarIndex);
  });
});

describe("isArchiveFile", () => {
  it.each([
    "backup.zip",
    "data.tar.gz",
    "archive.tgz",
    "plain.tar",
    "pkg.tar.bz2",
    "pkg.tar.xz",
  ])("returns true for %s", (name) => {
    expect(isArchiveFile(name)).toBe(true);
  });

  it("returns false for non-archives", () => {
    expect(isArchiveFile("readme.txt")).toBe(false);
    expect(isArchiveFile("evil.zip.exe")).toBe(false);
  });
});

describe("parseVirtualPath", () => {
  it("parses zip inner path", () => {
    expect(
      parseVirtualPath("/home/u/docs/archive.zip/folder/file.txt")
    ).toEqual({
      isArchive: true,
      archivePath: "/home/u/docs/archive.zip",
      innerDir: "folder/file.txt",
    });
  });

  it("parses tar.bz2 inner path", () => {
    expect(parseVirtualPath("/tmp/pkg.tar.bz2/inner")).toEqual({
      isArchive: true,
      archivePath: "/tmp/pkg.tar.bz2",
      innerDir: "inner",
    });
  });

  it("parses tar.xz inner path", () => {
    expect(parseVirtualPath("/data/a.tar.xz/sub/dir")).toEqual({
      isArchive: true,
      archivePath: "/data/a.tar.xz",
      innerDir: "sub/dir",
    });
  });

  it("returns non-archive for plain paths", () => {
    expect(parseVirtualPath("/home/u/file.txt")).toEqual({
      isArchive: false,
      archivePath: "",
      innerDir: "",
    });
  });
});
