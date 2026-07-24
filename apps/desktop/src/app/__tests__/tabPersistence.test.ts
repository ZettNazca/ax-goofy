import {
  TAB_STORAGE_KEY,
  buildPersistedTabsState,
  buildTabsPersistenceFingerprint,
  loadPersistedTabs,
  saveTabsToLocalStorage,
} from "../tabPersistence";
import { createDefaultTab, type PaneTabState } from "../tabsSlice";

const leftPane = (path: string): PaneTabState => ({
  tabs: [{ ...createDefaultTab(path), entries: [{ name: "a.txt", isDirectory: false }] }],
  activeTabIndex: 0,
});

const rightPane = (path: string): PaneTabState => ({
  tabs: [createDefaultTab(path)],
  activeTabIndex: 0,
});

describe("tabPersistence", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("saves and loads per-pane active tab paths", () => {
    const panes: [PaneTabState, PaneTabState] = [
      leftPane("/Users/alice/Documents"),
      rightPane("/Users/alice/Downloads"),
    ];

    saveTabsToLocalStorage(panes);

    const loaded = loadPersistedTabs();
    expect(loaded?.leftPane.tabs[0].path).toBe("/Users/alice/Documents");
    expect(loaded?.rightPane.tabs[0].path).toBe("/Users/alice/Downloads");
    expect(localStorage.getItem(TAB_STORAGE_KEY)).toContain("Documents");
  });

  it("fingerprint ignores volatile entries", () => {
    const panesA: [PaneTabState, PaneTabState] = [
      leftPane("/tmp"),
      rightPane("/var"),
    ];
    const panesB: [PaneTabState, PaneTabState] = [
      {
        ...panesA[0],
        tabs: [
          {
            ...panesA[0].tabs[0],
            entries: [{ name: "changed.txt", isDirectory: false }],
          },
        ],
      },
      panesA[1],
    ];

    expect(buildTabsPersistenceFingerprint(panesA)).toBe(
      buildTabsPersistenceFingerprint(panesB)
    );
  });

  it("fingerprint changes when a pane path changes", () => {
    const before = buildTabsPersistenceFingerprint([
      leftPane("/tmp"),
      rightPane("/var"),
    ]);
    const after = buildTabsPersistenceFingerprint([
      leftPane("/tmp/next"),
      rightPane("/var"),
    ]);

    expect(before).not.toBe(after);
  });

  it("returns null for invalid persisted payload", () => {
    localStorage.setItem(TAB_STORAGE_KEY, JSON.stringify({ version: 2 }));
    expect(loadPersistedTabs()).toBeNull();
  });

  it("buildPersistedTabsState keeps sort and lock metadata", () => {
    const panes: [PaneTabState, PaneTabState] = [
      {
        tabs: [
          {
            ...createDefaultTab("/locked"),
            sortColumn: "size",
            sortDirection: "desc",
            isLocked: true,
          },
        ],
        activeTabIndex: 0,
      },
      rightPane("/open"),
    ];

    const persisted = buildPersistedTabsState(panes);
    expect(persisted.leftPane.tabs[0]).toMatchObject({
      path: "/locked",
      sortColumn: "size",
      sortDirection: "desc",
      isLocked: true,
    });
  });
});
