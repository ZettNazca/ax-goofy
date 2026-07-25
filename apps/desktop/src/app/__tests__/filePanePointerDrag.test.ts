import { resolveFilePaneIndexFromElement } from "../filePaneDropAction";

describe("filePaneDropTarget", () => {
  it("resolves pane index from data-testid", () => {
    const pane0 = document.createElement("div");
    pane0.setAttribute("data-testid", "file-pane-0");
    const pane1 = document.createElement("div");
    pane1.setAttribute("data-testid", "file-pane-1");
    const child = document.createElement("span");
    pane1.appendChild(child);

    expect(resolveFilePaneIndexFromElement(pane0)).toBe(0);
    expect(resolveFilePaneIndexFromElement(child)).toBe(1);
    expect(resolveFilePaneIndexFromElement(null)).toBeNull();
  });
});
