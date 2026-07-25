import { dispatchCliOpenPaths } from "../cliOpenPaths";
import { fetchDirectoryForTab, addTab } from "../tabsSlice";

jest.mock("../tabsSlice", () => ({
  fetchDirectoryForTab: jest.fn((payload) => ({
    type: "tabs/fetchDirectoryForTab",
    payload,
  })),
  addTab: jest.fn((payload) => ({ type: "tabs/addTab", payload })),
}));

const mockFetchDirectoryForTab = fetchDirectoryForTab as unknown as jest.Mock;
const mockAddTab = addTab as unknown as jest.Mock;

describe("dispatchCliOpenPaths", () => {
  const dispatch = jest.fn();

  beforeEach(() => {
    dispatch.mockClear();
    mockFetchDirectoryForTab.mockClear();
    mockAddTab.mockClear();
  });

  it("opens single path in focused pane", () => {
    dispatchCliOpenPaths(["/tmp/a"], dispatch, 1);
    expect(mockFetchDirectoryForTab).toHaveBeenCalledWith({
      paneIndex: 1,
      path: "/tmp/a",
    });
  });

  it("opens two paths in left and right panes", () => {
    dispatchCliOpenPaths(["/tmp/a", "/tmp/b"], dispatch, 1);
    expect(mockFetchDirectoryForTab).toHaveBeenCalledWith({
      paneIndex: 0,
      path: "/tmp/a",
    });
    expect(mockFetchDirectoryForTab).toHaveBeenCalledWith({
      paneIndex: 1,
      path: "/tmp/b",
    });
  });

  it("opens extra paths as new tabs on focused pane", () => {
    dispatchCliOpenPaths(["/tmp/a", "/tmp/b", "/tmp/c"], dispatch, 0);
    expect(mockAddTab).toHaveBeenCalledWith({ paneIndex: 0, path: "/tmp/c" });
    expect(mockFetchDirectoryForTab).toHaveBeenCalledWith({
      paneIndex: 0,
      path: "/tmp/c",
    });
  });
});
