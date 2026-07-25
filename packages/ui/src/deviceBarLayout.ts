export const DEVICE_BAR_BUTTON_WIDTH = 120;
export const DEVICE_BAR_MORE_BUTTON_WIDTH = 40;

/** 根据容器宽度与右侧工具区预留计算可见设备 pill 数量 */
export const computeDeviceBarMaxVisible = (
  containerWidth: number,
  deviceMountCount: number,
  reservedEndWidth = 0
): number => {
  const available = Math.max(
    0,
    containerWidth - reservedEndWidth - DEVICE_BAR_MORE_BUTTON_WIDTH
  );
  const max = Math.max(1, Math.floor(available / DEVICE_BAR_BUTTON_WIDTH));
  return Math.min(deviceMountCount, max);
};
