import { create } from 'zustand';

interface ProgressStore {
  active: boolean;
  progress: number;       // 0–100
  visible: boolean;       // controls opacity (stays true briefly after done for fade-out)
  start: () => void;
  set: (n: number) => void;
  done: () => void;
  reset: () => void;
}

export const useProgressStore = create<ProgressStore>((set, get) => ({
  active: false,
  progress: 0,
  visible: false,

  start() {
    // If already active just bump it a bit
    if (get().active) {
      set((s) => ({ progress: Math.min(s.progress + 10, 60) }));
      return;
    }
    set({ active: true, visible: true, progress: 8 });
  },

  set(n: number) {
    set({ progress: Math.min(n, 99) });
  },

  done() {
    set({ progress: 100 });
    // Keep visible briefly so the CSS transition completes, then fade out
    setTimeout(() => set({ visible: false }), 400);
    setTimeout(() => set({ active: false, progress: 0 }), 700);
  },

  reset() {
    set({ active: false, progress: 0, visible: false });
  },
}));
