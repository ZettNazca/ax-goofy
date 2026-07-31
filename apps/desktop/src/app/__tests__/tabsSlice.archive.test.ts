import { listVfs, vfsEntryToFileEntry } from "../../api/vfs-bridge";

jest.mock("../../api/vfs-bridge", () => {
  const actual = jest.requireActual("../../api/vfs-bridge");
  return {
    ...actual,
    listVfs: jest.fn(),
  };
});

const mockListVfs = listVfs as jest.MockedFunction<typeof listVfs>;

describe("tabsSlice listVfs integration", () => {
  beforeEach(() => {
    mockListVfs.mockReset();
  });

  it("maps vfs rows for archive root path", async () => {
    mockListVfs.mockResolvedValue([
      {
        name: "hello.txt",
        isDirectory: false,
        size: 11,
        mtime: 1,
        childPath: "/tmp/pkg.tar.bz2/hello.txt",
        archiveInner: "hello.txt",
      },
    ]);

    const rows = await listVfs("/tmp/pkg.tar.bz2");
    const entries = rows.map(vfsEntryToFileEntry);
    expect(entries).toHaveLength(1);
    expect(entries[0].childPath).toBe("/tmp/pkg.tar.bz2/hello.txt");
    expect(entries[0].archiveInner).toBe("hello.txt");
  });
});
