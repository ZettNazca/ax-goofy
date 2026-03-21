import "@testing-library/jest-dom";
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import PathBreadcrumb from "../PathBreadcrumb";

describe("PathBreadcrumb", () => {
    it("renders each part of the path as a breadcrumb", () => {
        render(<PathBreadcrumb path="/Users/albert.li/Desktop" />);
        // 可见列表在 ol 内；测量层已 aria-hidden，不参与默认查询
        const list = screen.getByRole("list");
        expect(list.textContent).toContain("Users");
        expect(list.textContent).toContain("Desktop");
        expect(document.body.textContent).toContain("albert.li");
    });

    it("calls onClick with correct index and part when a breadcrumb is clicked", () => {
        const handleClick = jest.fn();
        render(
            <PathBreadcrumb path="/Users/albert.li/Desktop" onClick={handleClick} />
        );
        const list = screen.getByRole("list");
        // 中间段可能在「...」菜单内（窄容器时）
        const ellipsisBtn = screen.queryByText("...");
        if (ellipsisBtn) {
            fireEvent.click(ellipsisBtn);
            const menuItem = document.querySelector(
                "div.cursor-pointer.truncate[title=\"albert.li\"]"
            );
            expect(menuItem).toBeTruthy();
            fireEvent.click(menuItem!);
            expect(handleClick).toHaveBeenCalledWith(1, "albert.li");
        } else {
            fireEvent.click(list.querySelector("a[title=\"albert.li\"]")!);
            expect(handleClick).toHaveBeenCalledWith(1, "albert.li");
        }
        fireEvent.click(list.querySelector("a[title=\"Desktop\"]")!);
        expect(handleClick).toHaveBeenCalledWith(2, "Desktop");
    });

    it("shows ellipsis and dropdown when path is long", () => {
        const longPath = "/a/b/c/d/e/f/g";
        render(<PathBreadcrumb path={longPath} minVisible={2} />);
        const list = screen.getByRole("list");
        expect(list.textContent).toMatch(/a/);
        expect(list.textContent).toMatch(/g/);
        expect(screen.getByText("...")).toBeInTheDocument();
    });

    it("dropdown shows hidden segments and triggers onClick", () => {
        const longPath = "/a/b/c/d/e/f/g";
        const handleClick = jest.fn();
        render(
            <PathBreadcrumb path={longPath} minVisible={2} onClick={handleClick} />
        );
        fireEvent.click(screen.getByText("..."));
        const menu = screen.getByTitle("b/c/d/e/f").closest("div");
        expect(menu?.textContent).toContain("b");
        fireEvent.click(screen.getAllByText("c").find((el) => el.className.includes("cursor-pointer"))!);
        expect(handleClick).toHaveBeenCalledWith(2, "c");
    });

    it("shows tooltip for each segment and for ellipsis", () => {
        const longPath = "/a/b/c/d/e/f/g";
        render(<PathBreadcrumb path={longPath} minVisible={2} />);
        const firstSeg = screen.getByRole("list").querySelector("a[title=\"a\"]");
        expect(firstSeg?.getAttribute("title")).toBe("a");
        expect(screen.getByTitle("g")).toBeInTheDocument();
        expect(screen.getByText("...").getAttribute("title")).toContain("b");
    });

    it("breadcrumb nav has full path as title", () => {
        const path = "/a/b/c";
        render(<PathBreadcrumb path={path} />);
        expect(screen.getByLabelText("Breadcrumb").getAttribute("title")).toBe(
            "a/b/c"
        );
    });
});
