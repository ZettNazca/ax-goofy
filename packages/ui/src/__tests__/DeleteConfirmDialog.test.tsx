import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import DeleteConfirmDialog, {
  DELETE_PERMANENT,
  DELETE_TO_TRASH,
} from "../DeleteConfirmDialog";

describe("DeleteConfirmDialog", () => {
  const paths = ["/tmp/a.txt", "/tmp/b.txt"];

  it("confirms move to trash", () => {
    const onConfirm = jest.fn();
    render(
      <DeleteConfirmDialog
        paths={paths}
        onConfirm={onConfirm}
        onCancel={jest.fn()}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: "移到回收站" }));
    expect(onConfirm).toHaveBeenCalledWith(DELETE_TO_TRASH);
  });

  it("confirms permanent delete", () => {
    const onConfirm = jest.fn();
    render(
      <DeleteConfirmDialog
        paths={paths}
        preferPermanent
        onConfirm={onConfirm}
        onCancel={jest.fn()}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: "永久删除" }));
    expect(onConfirm).toHaveBeenCalledWith(DELETE_PERMANENT);
  });

  it("cancels without confirming", () => {
    const onCancel = jest.fn();
    const onConfirm = jest.fn();
    render(
      <DeleteConfirmDialog
        paths={paths}
        onConfirm={onConfirm}
        onCancel={onCancel}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: "取消" }));
    expect(onCancel).toHaveBeenCalled();
    expect(onConfirm).not.toHaveBeenCalled();
  });
});
