import { scopedThreadKey } from "@t3tools/client-runtime/environment";
import type { PreviewSessionSnapshot, ScopedThreadRef } from "@t3tools/contracts";
import { type AnyRouter, useRouter } from "@tanstack/react-router";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { figmaFileKey } from "./figmaFiles";
import { resolveStorage } from "./lib/storage";
import { randomUUID } from "./lib/utils";
import { buildThreadRouteParams, type ThreadRouteTarget } from "./threadRoutes";

export type PaneSide = "left" | "right";

/** A Figma file beside a chat, in a browser tab of that chat. It is never the app's route. */
export interface FigmaPaneTarget {
  readonly kind: "figma";
  readonly threadRef: ScopedThreadRef;
  readonly url: string;
  /** Null until its tab has opened. */
  readonly tabId: string | null;
}

export type PaneTarget = ThreadRouteTarget | FigmaPaneTarget;

export interface SplitPane {
  readonly id: string;
  /** Null while the user picks what the pane shows. */
  readonly target: PaneTarget | null;
}

export function isChatTarget(target: PaneTarget | null): target is ThreadRouteTarget {
  return target !== null && target.kind !== "figma";
}

/**
 * The chats side by side: one pane, or two in visual order. The app's route always names the active
 * pane's chat, so everything that acts on the current chat acts on that pane.
 */
export interface SplitPanes {
  readonly panes: readonly SplitPane[];
  readonly activeId: string;
}

function targetKey(target: ThreadRouteTarget): string {
  return target.kind === "server" ? scopedThreadKey(target.threadRef) : `draft:${target.draftId}`;
}

function paneOf(state: SplitPanes, target: ThreadRouteTarget): SplitPane | undefined {
  const key = targetKey(target);
  return state.panes.find((pane) => isChatTarget(pane.target) && targetKey(pane.target) === key);
}

function withTarget(state: SplitPanes, id: string, target: ThreadRouteTarget): SplitPanes {
  return {
    panes: state.panes.map((pane) => (pane.id === id ? { ...pane, target } : pane)),
    activeId: id,
  };
}

/** A route to an open chat activates its pane. Any other chat fills the empty or active pane. */
export function followRoute(state: SplitPanes, route: ThreadRouteTarget): SplitPanes {
  const open = paneOf(state, route);
  if (open) return open.id === state.activeId ? state : { ...state, activeId: open.id };
  const empty = state.panes.find((pane) => pane.target === null);
  return withTarget(state, empty?.id ?? state.activeId, route);
}

/** Puts a chat, or the chat picker, on one side. An open chat keeps its pane. */
export function placeBeside(
  state: SplitPanes,
  target: ThreadRouteTarget | null,
  side: PaneSide,
  newId: string,
): SplitPanes {
  const open = target && paneOf(state, target);
  if (open) return { ...state, activeId: open.id };
  const [first, second] = state.panes;
  if (second) {
    const pane = side === "left" ? first! : second;
    return target ? withTarget(state, pane.id, target) : state;
  }
  const added = { id: newId, target };
  return {
    panes: side === "left" ? [added, first!] : [first!, added],
    activeId: target ? newId : state.activeId,
  };
}

export function withoutPane(state: SplitPanes, id: string): SplitPanes {
  const panes = state.panes.filter((pane) => pane.id !== id);
  if (panes.length === 0 || panes.length === state.panes.length) return state;
  return { panes, activeId: state.activeId === id ? panes[0]!.id : state.activeId };
}

export function paneSide(state: SplitPanes, id: string): PaneSide | null {
  if (state.panes.length < 2) return null;
  return state.panes[0]!.id === id ? "left" : "right";
}

const MIN_LEFT_FRACTION = 0.3;

export const useSplitPanesStore = create<
  SplitPanes & {
    readonly leftFraction: number;
    readonly setLeftFraction: (fraction: number) => void;
  }
>()(
  persist(
    (set) => ({
      panes: [{ id: "pane-1", target: null }],
      activeId: "pane-1",
      leftFraction: 0.5,
      setLeftFraction: (fraction) =>
        set({
          leftFraction: Math.min(1 - MIN_LEFT_FRACTION, Math.max(MIN_LEFT_FRACTION, fraction)),
        }),
    }),
    {
      name: "t3code:split-panes:v1",
      storage: createJSONStorage(() =>
        resolveStorage(typeof window === "undefined" ? undefined : window.localStorage),
      ),
      partialize: ({ panes, activeId, leftFraction }) => ({ panes, activeId, leftFraction }),
    },
  ),
);

/** The side a chat is shown on, or null when it is not one of two open chats. */
export function usePaneSide(target: ThreadRouteTarget): PaneSide | null {
  return useSplitPanesStore((state) => {
    if (state.panes.length < 2) return null;
    const pane = paneOf(state, target);
    return pane ? paneSide(state, pane.id) : null;
  });
}

/** Whether a pane shows this browser tab, so the chat's own panel and floating browser leave it out. */
export function isFigmaPaneTab(session: PreviewSessionSnapshot): boolean {
  return useSplitPanesStore.getState().panes.some(({ target }) => {
    if (target?.kind !== "figma" || target.threadRef.threadId !== session.threadId) return false;
    if (target.tabId !== null) return target.tabId === session.tabId;
    return session.navStatus._tag !== "Idle" && figmaFileKey(session.navStatus.url) !== null;
  });
}

/** The thread open beside the route's, which the sidebar keeps listed like the route's. */
export function useInactivePaneThreadKey(): string | null {
  return useSplitPanesStore((state) => {
    const target = state.panes.find((pane) => pane.id !== state.activeId)?.target;
    return target?.kind === "server" ? scopedThreadKey(target.threadRef) : null;
  });
}

function navigateTo(router: AnyRouter, target: ThreadRouteTarget, replace: boolean) {
  return target.kind === "server"
    ? router.navigate({
        to: "/$environmentId/$threadId",
        params: buildThreadRouteParams(target.threadRef),
        replace,
      })
    : router.navigate({ to: "/draft/$draftId", params: { draftId: target.draftId }, replace });
}

function createSplitPaneActions(router: AnyRouter) {
  const { getState, setState } = useSplitPanesStore;
  return {
    /** Opens a chat on one side, or the picker when no chat is given. */
    openBeside: (target: ThreadRouteTarget | null, side?: PaneSide) => {
      const { panes, activeId } = getState();
      // With two open, the chat in use stays.
      const placed = side ?? (panes.length === 2 && panes[1]!.id === activeId ? "left" : "right");
      // Nothing is open to put it beside yet.
      const alone = panes.length === 1 && panes[0]!.target === null;
      if (!alone) setState((state) => placeBeside(state, target, placed, randomUUID()));
      if (target) void navigateTo(router, target, false);
    },
    activate: (id: string) => {
      const { panes, activeId } = getState();
      const target = panes.find((pane) => pane.id === id)?.target;
      // Moving between two open chats is not a step to go back to.
      if (id !== activeId && target && isChatTarget(target)) void navigateTo(router, target, true);
    },
    /** Hides a pane. Its chat keeps working. */
    close: async (id: string) => {
      const { panes, activeId } = getState();
      const other = panes.find((pane) => pane.id !== id);
      if (!other) return;
      if (!isChatTarget(other.target)) return setState((state) => withoutPane(state, other.id));
      // The route moves first: a lone pane shows the route's chat, which is still the closing one.
      if (id === activeId) await navigateTo(router, other.target, true);
      setState((state) => withoutPane(state, id));
    },
    retarget: (id: string, target: PaneTarget) =>
      setState((state) => ({
        panes: state.panes.map((pane) => (pane.id === id ? { ...pane, target } : pane)),
      })),
  };
}

export function useSplitPaneActions() {
  return createSplitPaneActions(useRouter());
}
