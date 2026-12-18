// @vitest-environment jsdom
import React from "react";
import "@testing-library/jest-dom/vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RollDraftPreview, RollStylePicker } from "./RollMotion.jsx";
import { ROLL_FRAME_MS } from "./rollMotion.js";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("Roll Motion preview", () => {
  it("offers three explicit playback styles", () => {
    const onChange = vi.fn();
    render(<RollStylePicker value="classic" onChange={onChange} />);
    expect(screen.getByRole("button", { name: /Classic/ })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: /Echo/ }));
    expect(onChange).toHaveBeenCalledWith("echo");
    expect(screen.getByRole("button", { name: /Cinema/ })).toBeInTheDocument();
  });

  it("waits for a loaded photo, advances once, nests the preceding photo, and revokes local URLs", async () => {
    vi.useFakeTimers();
    let next = 0;
    const create = vi.fn(() => `blob:local-${next++}`);
    const revoke = vi.fn();
    class PreviewURL extends URL { static createObjectURL = create; static revokeObjectURL = revoke; }
    vi.stubGlobal("URL", PreviewURL);
    const files = [new File(["a"], "a.jpg"), new File(["b"], "b.jpg")];
    const { container, unmount } = render(<RollDraftPreview files={files} style="echo" />);
    const first = screen.getByRole("img", { name: "Roll frame 1" });
    fireEvent.click(screen.getByRole("button", { name: "Play motion" }));
    act(() => vi.advanceTimersByTime(ROLL_FRAME_MS));
    expect(first).toBeInTheDocument();
    fireEvent.load(first);
    act(() => vi.advanceTimersByTime(ROLL_FRAME_MS));
    const second = screen.getByRole("img", { name: "Roll frame 2" });
    expect(second).toBeInTheDocument();
    expect(container.querySelector(".roll-echo-inset img")).toHaveAttribute("src", "blob:local-0");
    fireEvent.load(second);
    act(() => vi.advanceTimersByTime(ROLL_FRAME_MS));
    expect(screen.getByRole("button", { name: "Play motion" })).toBeInTheDocument();
    expect(second).toBeInTheDocument();
    unmount();
    expect(create).toHaveBeenCalledTimes(2);
    expect(revoke.mock.calls.flat()).toEqual(["blob:local-0", "blob:local-1"]);
  });
});
