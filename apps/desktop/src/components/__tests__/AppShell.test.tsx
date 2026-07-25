import "@testing-library/jest-dom";
import React from "react";
import { render, screen } from "@testing-library/react";
import AppShell from "../AppShell";

describe("AppShell", () => {
  it("renders custom title bar above app content", () => {
    render(
      <AppShell>
        <div data-testid="pane-area">panes</div>
      </AppShell>
    );

    const titleBar = screen.getByTestId("custom-title-bar");
    const paneArea = screen.getByTestId("pane-area");

    expect(titleBar).toBeInTheDocument();
    expect(titleBar.compareDocumentPosition(paneArea)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING
    );
  });
});
