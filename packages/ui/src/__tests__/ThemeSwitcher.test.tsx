import React from "react";
import { render, screen } from "@testing-library/react";
import ThemeSwitcher from "../ThemeSwitcher";

describe("ThemeSwitcher", () => {
  it("renders children inside radix theme provider", () => {
    render(
      <ThemeSwitcher activeThemeId="dark">
        <div data-testid="app-content">App Content</div>
      </ThemeSwitcher>
    );

    expect(screen.getByTestId("app-content")).toBeInTheDocument();
    expect(document.documentElement.classList.contains("dark")).toBe(true);
  });
});
