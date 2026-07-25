import { triggerFilePaneCommand, FILE_PANE_COMMAND_EVENT } from "../filePaneCommandBridge";

describe("filePaneCommandBridge", () => {
  it("dispatches create-dir to matching pane", () => {
    const handler = jest.fn();
    window.addEventListener(FILE_PANE_COMMAND_EVENT, handler);

    triggerFilePaneCommand(1, "create-dir");

    expect(handler).toHaveBeenCalledTimes(1);
    const event = handler.mock.calls[0][0] as CustomEvent;
    expect(event.detail).toEqual({
      paneIndex: 1,
      command: "create-dir",
      useTrash: true,
    });

    window.removeEventListener(FILE_PANE_COMMAND_EVENT, handler);
  });

  it("dispatches delete with useTrash=false for permanent", () => {
    const handler = jest.fn();
    window.addEventListener(FILE_PANE_COMMAND_EVENT, handler);

    triggerFilePaneCommand(0, "delete", { useTrash: false });

    const event = handler.mock.calls[0][0] as CustomEvent;
    expect(event.detail.useTrash).toBe(false);

    window.removeEventListener(FILE_PANE_COMMAND_EVENT, handler);
  });
});
