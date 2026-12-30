import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useAnimationFrame } from "./useAnimationFrame";

let frames: FrameRequestCallback[] = [];
const cancel = vi.fn();

/** Runs the pending frame at `time`. */
function frame(time: number) {
  const pending = frames;
  frames = [];
  act(() => {
    pending.forEach((callback) => {
      callback(time);
    });
  });
}

beforeEach(() => {
  frames = [];
  cancel.mockClear();
  vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) =>
    frames.push(callback),
  );
  vi.spyOn(window, "cancelAnimationFrame").mockImplementation(cancel);
});

describe("useAnimationFrame", () => {
  it("NH-11: reports the time between frames, capped after a pause", () => {
    const onFrame = vi.fn();
    renderHook(() => {
      useAnimationFrame(onFrame, true);
    });

    frame(1000);
    expect(onFrame).not.toHaveBeenCalled();
    frame(1016);
    frame(9000);

    expect(onFrame.mock.calls).toEqual([[16], [50]]);
  });

  it("NH-11: runs only while active and stops on unmount", () => {
    const { rerender, unmount } = renderHook(
      ({ active }) => {
        useAnimationFrame(vi.fn(), active);
      },
      { initialProps: { active: false } },
    );
    expect(frames).toHaveLength(0);

    rerender({ active: true });
    expect(frames).toHaveLength(1);
    unmount();
    expect(cancel).toHaveBeenCalledTimes(1);
  });
});
