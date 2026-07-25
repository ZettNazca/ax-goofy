import React from "react";
import { render, screen } from "@testing-library/react";
import ThemeSwitcher from "../ThemeSwitcher";

describe("ThemeSwitcher", () => {
  it("renders theme and settings controls", () => {
    render(
      <ThemeSwitcher onOpenSettings={() => {}}>
        <div data-testid="app-content">App Content</div>
      </ThemeSwitcher>
    );

    expect(screen.getByTestId("app-content")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "切换主题" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "打开设置" })).toBeInTheDocument();
  });
});
