import {
  FILE_PANE_DRAG_MIME,
  FILE_PANE_DRAG_PLAIN_PREFIX,
  canAcceptFilePaneDrop,
  clearActiveFilePaneDragSession,
  dataTransferHasFilePaneDrag,
  readFilePaneDragPayloadFromDataTransfer,
  serializeFilePaneDragPayload,
  setActiveFilePaneDragSession,
  writeFilePaneDragData,
} from "../filePaneDragDrop";

describe("filePaneDragDrop", () => {
  const payload = { sourcePaneIndex: 0 as const, paths: ["/a/b.txt"] };

  afterEach(() => {
    clearActiveFilePaneDragSession();
  });

  it("serializes and parses payload", () => {
    const raw = serializeFilePaneDragPayload(payload);
    expect(readFilePaneDragPayloadFromDataTransfer({
      getData: (type: string) =>
        type === FILE_PANE_DRAG_MIME ? raw : "",
      types: [FILE_PANE_DRAG_MIME],
    } as unknown as DataTransfer)).toEqual(payload);
  });

  it("reads payload from text/plain fallback", () => {
    const raw = serializeFilePaneDragPayload(payload);
    expect(
      readFilePaneDragPayloadFromDataTransfer({
        getData: (type: string) =>
          type === "text/plain" ? `${FILE_PANE_DRAG_PLAIN_PREFIX}${raw}` : "",
        types: ["text/plain"],
      } as unknown as DataTransfer),
    ).toEqual(payload);
  });

  it("reads payload from active drag session when getData is empty", () => {
    const raw = serializeFilePaneDragPayload(payload);
    setActiveFilePaneDragSession(raw);
    expect(
      readFilePaneDragPayloadFromDataTransfer({
        getData: () => "",
        types: [],
      } as unknown as DataTransfer),
    ).toEqual(payload);
  });

  it("reads payload from active drag payload object when session string missing", () => {
    writeFilePaneDragData(
      {
        types: [],
        setData: () => {},
        getData: () => "",
      } as unknown as DataTransfer,
      payload,
    );
    setActiveFilePaneDragSession(null);
    expect(
      readFilePaneDragPayloadFromDataTransfer({
        getData: () => "",
        types: [],
      } as unknown as DataTransfer),
    ).toEqual(payload);
  });

  it("writes drag data and marks active session", () => {
    const store = new Map<string, string>();
    const dt = {
      types: [] as string[],
      setData: (type: string, value: string) => {
        store.set(type, value);
        (dt.types as string[]).push(type);
      },
      getData: (type: string) => store.get(type) ?? "",
    } as unknown as DataTransfer;

    writeFilePaneDragData(dt, payload);
    expect(dataTransferHasFilePaneDrag(dt)).toBe(true);
    expect(readFilePaneDragPayloadFromDataTransfer(dt)).toEqual(payload);
  });

  it("accepts cross-pane drop when enabled", () => {
    expect(
      canAcceptFilePaneDrop(payload, { paneIndex: 1, enabled: true }),
    ).toBe(true);
  });

  it("rejects same-pane drop", () => {
    expect(
      canAcceptFilePaneDrop(payload, { paneIndex: 0, enabled: true }),
    ).toBe(false);
  });

  it("rejects drop when target disabled", () => {
    expect(
      canAcceptFilePaneDrop(payload, { paneIndex: 1, enabled: false }),
    ).toBe(false);
  });
});
