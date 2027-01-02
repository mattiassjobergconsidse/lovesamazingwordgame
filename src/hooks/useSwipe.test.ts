import { renderHook } from "@testing-library/react";
import type { PointerEvent } from "react";
import { describe, expect, it, vi } from "vitest";
import { useSwipe } from "./useSwipe";

const at = (clientX: number, clientY: number) =>
  ({ clientX, clientY }) as PointerEvent;

describe("useSwipe", () => {
  it.each([
    ["right", 130, 105],
    ["left", 70, 95],
    ["down", 105, 130],
    ["up", 95, 70],
  ] as const)("NH-20: recognises a swipe to the %s", (direction, x, y) => {
    const onSwipe = vi.fn();
    const { result } = renderHook(() => useSwipe(onSwipe));
    result.current.onPointerDown(at(100, 100));
    result.current.onPointerMove(at(x, y));
    expect(onSwipe).toHaveBeenCalledExactlyOnceWith(direction);
  });

  it("NH-20: ignores short movements and a finger that is not down", () => {
    const onSwipe = vi.fn();
    const { result } = renderHook(() => useSwipe(onSwipe));
    result.current.onPointerMove(at(300, 0));
    result.current.onPointerDown(at(100, 100));
    result.current.onPointerMove(at(110, 110));
    result.current.onPointerUp();
    result.current.onPointerMove(at(300, 100));
    expect(onSwipe).not.toHaveBeenCalled();
  });

  it("NH-20: one long movement can turn a corner", () => {
    const onSwipe = vi.fn();
    const { result } = renderHook(() => useSwipe(onSwipe));
    result.current.onPointerDown(at(100, 100));
    result.current.onPointerMove(at(140, 100));
    result.current.onPointerMove(at(140, 140));
    expect(onSwipe.mock.calls).toEqual([["right"], ["down"]]);
  });
});
