import type { ScopedThreadRef } from "@t3tools/contracts";

import { selectThreadRightPanelState, useRightPanelStore } from "../rightPanelStore";
import { focusTerminalOnNavigation } from "./terminalFocus";

/** Opens the right panel on a terminal, in the tab that already holds it or in a new one. */
export function showTerminalInPanel(threadRef: ScopedThreadRef, terminalId: string) {
  const panels = useRightPanelStore.getState();
  const surface = selectThreadRightPanelState(panels.byThreadKey, threadRef).surfaces.find(
    (surface) => surface.kind === "terminal" && surface.terminalIds.includes(terminalId),
  );
  if (!surface) return panels.openTerminal(threadRef, terminalId);
  panels.activateTerminal(threadRef, surface.id, terminalId);
  panels.activateSurface(threadRef, surface.id);
}

export function revealThreadTerminal(threadRef: ScopedThreadRef, terminalId: string) {
  showTerminalInPanel(threadRef, terminalId);
  focusTerminalOnNavigation(threadRef, terminalId);
}
