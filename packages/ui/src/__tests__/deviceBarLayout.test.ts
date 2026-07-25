import { computeDeviceBarMaxVisible } from "../deviceBarLayout";

describe("computeDeviceBarMaxVisible", () => {
  it("reserves end toolbar width when computing visible devices", () => {
    expect(computeDeviceBarMaxVisible(300, 4, 0)).toBe(2);
    expect(computeDeviceBarMaxVisible(300, 4, 80)).toBe(1);
  });
});
