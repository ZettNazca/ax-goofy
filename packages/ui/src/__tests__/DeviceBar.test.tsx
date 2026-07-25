import "@testing-library/jest-dom";
import React from "react";
import { render, screen } from "@testing-library/react";
import DeviceBar, { DeviceInfo } from "../DeviceBar";

const devices: DeviceInfo[] = [
  {
    device: "disk1",
    description: "Macintosh HD",
    size: 1000000000,
    mountpoints: [{ path: "/" }],
    isSystem: true,
    isRemovable: false,
  },
  {
    device: "disk2",
    description: "External 1",
    size: 500000000,
    mountpoints: [{ path: "/Volumes/One" }],
    isSystem: false,
    isRemovable: true,
  },
  {
    device: "disk3",
    description: "External 2",
    size: 500000000,
    mountpoints: [{ path: "/Volumes/Two" }],
    isSystem: false,
    isRemovable: true,
  },
  {
    device: "disk4",
    description: "External 3",
    size: 500000000,
    mountpoints: [{ path: "/Volumes/Three" }],
    isSystem: false,
    isRemovable: true,
  },
];

describe("DeviceBar", () => {
  const originalResizeObserver = global.ResizeObserver;

  beforeEach(() => {
    Object.defineProperty(HTMLElement.prototype, "offsetWidth", {
      configurable: true,
      get() {
        return 300;
      },
    });

    global.ResizeObserver = class {
      private readonly cb: ResizeObserverCallback;
      constructor(cb: ResizeObserverCallback) {
        this.cb = cb;
      }
      observe() {
        this.cb([], this as unknown as ResizeObserver);
      }
      unobserve() {}
      disconnect() {}
    } as unknown as typeof ResizeObserver;
  });

  afterEach(() => {
    jest.restoreAllMocks();
    global.ResizeObserver = originalResizeObserver;
  });

  it("renders device buttons and overflow menu", () => {
    render(
      <DeviceBar devices={devices} onDeviceClick={jest.fn()} currentPath="/" />
    );
    expect(screen.getAllByRole("button").length).toBeGreaterThanOrEqual(3);
    expect(screen.getByText("…")).toBeInTheDocument();
  });

  it("honors reservedEndWidth via ResizeObserver layout", () => {
    render(
      <DeviceBar
        devices={devices}
        onDeviceClick={jest.fn()}
        currentPath="/"
        reservedEndWidth={80}
        embedded
      />
    );
    const buttons = screen.getAllByRole("button");
    expect(buttons.length).toBe(2);
  });
});
