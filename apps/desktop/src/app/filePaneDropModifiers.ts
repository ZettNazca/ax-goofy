/**
 * 放下时 Shift 检测。
 * 规则：dragstart 不看 Shift；仅在 drop / mouseup（松开）时读修饰键。
 */

export const SHIFT_MODIFIER_KEY = "Shift";

export type DropModifierSource = {
  shiftKey?: boolean;
  getModifierState?: (key: string) => boolean;
};

export function dropModifierSourceFromEvent(
  event: DropModifierSource & { nativeEvent?: DropModifierSource },
): DropModifierSource {
  const native = event.nativeEvent ?? event;
  return {
    shiftKey: native.shiftKey,
    getModifierState: (key) => native.getModifierState?.(key) ?? false,
  };
}

/** 放下瞬间是否按住 Shift（含 mouseup 兜底，Tauri drop.shiftKey 常假） */
export function isShiftHeldAtDrop(
  event?: DropModifierSource,
  pointerReleaseShiftHeld = false,
): boolean {
  if (pointerReleaseShiftHeld) return true;
  if (event?.getModifierState?.(SHIFT_MODIFIER_KEY)) return true;
  if (event?.shiftKey) return true;
  return false;
}
