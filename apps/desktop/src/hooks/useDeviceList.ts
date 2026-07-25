import { useEffect, useState } from "react";
import { listDrives } from "../api/tauri-bridge";
import type { DeviceInfo } from "@explorasa/ui";

const filterLogicalDisks = (raw: DeviceInfo[]): DeviceInfo[] => {
  const mapped = raw
    .map((dev) => ({
      ...dev,
      mountpoints: dev.mountpoints.filter(
        (mp) =>
          (mp.path === "/" || mp.path.startsWith("/Volumes/")) &&
          !/^\/Volumes\/(Preboot|Recovery|VM)$/.test(mp.path) &&
          !mp.path.startsWith("/System/Volumes/")
      ),
    }))
    .filter((dev) => dev.mountpoints.length > 0);

  const seen = new Set<string>();
  return mapped
    .map((dev) => ({
      ...dev,
      mountpoints: dev.mountpoints.filter((mp) => {
        if (seen.has(mp.path)) return false;
        seen.add(mp.path);
        return true;
      }),
    }))
    .filter((dev) => dev.mountpoints.length > 0);
};

/** 应用级 DeviceBar 设备列表（原 FilePane 内逻辑，RFC-032 策略 A） */
export function useDeviceList(): DeviceInfo[] {
  const [devices, setDevices] = useState<DeviceInfo[]>([]);

  useEffect(() => {
    let cancelled = false;
    listDrives()
      .then((data) => {
        if (!cancelled) {
          setDevices(filterLogicalDisks(data));
        }
      })
      .catch(() => {
        if (!cancelled) {
          setDevices([]);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return devices;
}
