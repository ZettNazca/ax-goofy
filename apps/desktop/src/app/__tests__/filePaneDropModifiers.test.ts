import {
  isShiftHeldAtDrop,
  dropModifierSourceFromEvent,
} from "../filePaneDropModifiers";

describe("filePaneDropModifiers", () => {
  it("isShiftHeldAtDrop false when no shift at drop", () => {
    expect(
      isShiftHeldAtDrop({ shiftKey: false, getModifierState: () => false }, false),
    ).toBe(false);
  });

  it("isShiftHeldAtDrop true from pointer release (mouseup)", () => {
    expect(
      isShiftHeldAtDrop({ shiftKey: false, getModifierState: () => false }, true),
    ).toBe(true);
  });

  it("isShiftHeldAtDrop true from getModifierState on drop event", () => {
    expect(
      isShiftHeldAtDrop(
        { shiftKey: false, getModifierState: (k) => k === "Shift" },
        false,
      ),
    ).toBe(true);
  });

  it("isShiftHeldAtDrop true from shiftKey on drop event", () => {
    expect(
      isShiftHeldAtDrop({ shiftKey: true, getModifierState: () => false }, false),
    ).toBe(true);
  });

  it("pointer release wins over false drop event", () => {
    expect(
      isShiftHeldAtDrop(
        { shiftKey: false, getModifierState: () => false },
        true,
      ),
    ).toBe(true);
  });

  it("dropModifierSourceFromEvent reads React nativeEvent", () => {
    const src = dropModifierSourceFromEvent({
      shiftKey: false,
      nativeEvent: {
        shiftKey: true,
        getModifierState: () => false,
      },
    });
    expect(src.shiftKey).toBe(true);
  });
});
