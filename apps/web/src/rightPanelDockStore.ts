import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { resolveStorage } from "./lib/storage";

/** Whether the right panel sits beside the chat as a column. It floats over the chat otherwise. */
export const useRightPanelDockStore = create<{
  readonly docked: boolean;
  readonly setDocked: (docked: boolean) => void;
}>()(
  persist((set) => ({ docked: false, setDocked: (docked) => set({ docked }) }), {
    name: "t3code:right-panel-dock:v1",
    storage: createJSONStorage(() =>
      resolveStorage(typeof window === "undefined" ? undefined : window.localStorage),
    ),
    partialize: ({ docked }) => ({ docked }),
  }),
);
