import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import CreateDirDialog from "../CreateDirDialog";

describe("CreateDirDialog", () => {
  it("calls onCreate with trimmed name", () => {
    const onCreate = jest.fn();
    render(
      <CreateDirDialog
        currentPath="/Users/test"
        onCreate={onCreate}
        onCancel={jest.fn()}
      />
    );
    fireEvent.change(screen.getByPlaceholderText("输入文件夹名称"), {
      target: { value: "  new-folder  " },
    });
    fireEvent.click(screen.getByRole("button", { name: "创建" }));
    expect(onCreate).toHaveBeenCalledWith("new-folder");
  });

  it("rejects empty name", () => {
    const onCreate = jest.fn();
    render(
      <CreateDirDialog
        currentPath="/Users/test"
        onCreate={onCreate}
        onCancel={jest.fn()}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: "创建" }));
    expect(onCreate).not.toHaveBeenCalled();
    expect(screen.getByText("文件夹名称不能为空")).toBeInTheDocument();
  });

  it("rejects invalid characters", () => {
    const onCreate = jest.fn();
    render(
      <CreateDirDialog
        currentPath="/Users/test"
        onCreate={onCreate}
        onCancel={jest.fn()}
      />
    );
    fireEvent.change(screen.getByPlaceholderText("输入文件夹名称"), {
      target: { value: "bad:name" },
    });
    fireEvent.click(screen.getByRole("button", { name: "创建" }));
    expect(onCreate).not.toHaveBeenCalled();
    expect(screen.getByText("名称包含非法字符")).toBeInTheDocument();
  });

  it("calls onCancel", () => {
    const onCancel = jest.fn();
    render(
      <CreateDirDialog
        currentPath="/Users/test"
        onCreate={jest.fn()}
        onCancel={onCancel}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: "取消" }));
    expect(onCancel).toHaveBeenCalled();
  });
});
