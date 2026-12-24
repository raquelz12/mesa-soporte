import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createRefreshScheduler } from "@/lib/refresh-scheduler";

const refresh = vi.fn();

beforeEach(() => {
  vi.useFakeTimers();
  refresh.mockClear();
});
afterEach(() => vi.useRealTimers());

describe("createRefreshScheduler", () => {
  it("agrupa los avisos seguidos en una recarga", () => {
    const s = createRefreshScheduler(refresh, 300);
    for (let i = 0; i < 10; i++) {
      s.notify();
      vi.advanceTimersByTime(50);
    }
    expect(refresh).not.toHaveBeenCalled();

    vi.advanceTimersByTime(300);
    expect(refresh).toHaveBeenCalledOnce();
  });

  it("dos avisos separados recargan dos veces", () => {
    const s = createRefreshScheduler(refresh, 300);
    s.notify();
    vi.advanceTimersByTime(300);
    s.notify();
    vi.advanceTimersByTime(300);
    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it("durante un arrastre espera, y recarga al soltar", () => {
    const s = createRefreshScheduler(refresh, 300);
    s.notify(); // llegó justo antes de empezar a arrastrar
    s.pause();
    s.notify();
    vi.advanceTimersByTime(5000);
    expect(refresh).not.toHaveBeenCalled();

    s.resume();
    s.resume(); // drop y dragend llegan los dos
    vi.advanceTimersByTime(300);
    expect(refresh).toHaveBeenCalledOnce();
  });

  it("soltar sin avisos pendientes no recarga", () => {
    const s = createRefreshScheduler(refresh, 300);
    s.pause();
    s.resume();
    vi.advanceTimersByTime(1000);
    expect(refresh).not.toHaveBeenCalled();
  });

  it("al salir de la página se cancela lo pendiente", () => {
    const s = createRefreshScheduler(refresh, 300);
    s.notify();
    s.dispose();
    vi.advanceTimersByTime(1000);
    expect(refresh).not.toHaveBeenCalled();
  });
});
