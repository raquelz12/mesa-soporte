// Decide cuándo recargar al llegar avisos de cambios. Sin React, para poder probarlo.

export const REFRESH_DELAY_MS = 300;

export type RefreshScheduler = {
  notify: () => void; // ha llegado un aviso
  pause: () => void; // empieza un arrastre
  resume: () => void; // termina
  dispose: () => void;
};

// Los avisos seguidos (mover varios tickets a la vez) se agrupan en una recarga.
// En pausa no se recarga: si llega algo, se hace al reanudar.
export function createRefreshScheduler(
  refresh: () => void,
  delay = REFRESH_DELAY_MS,
): RefreshScheduler {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let paused = false;
  let waiting = false;

  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(() => {
      waiting = false;
      refresh();
    }, delay);
  }

  return {
    notify() {
      waiting = true;
      if (!paused) schedule();
    },
    pause() {
      paused = true;
      clearTimeout(timer);
    },
    resume() {
      if (!paused) return;
      paused = false;
      if (waiting) schedule();
    },
    dispose() {
      waiting = false;
      paused = true;
      clearTimeout(timer);
    },
  };
}
