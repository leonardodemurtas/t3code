import { createContext } from "react";

import type { PaneSide } from "../../splitPanes";

export interface ThreadPaneInfo {
  readonly id: string;
  /** Null while the chat is alone. */
  readonly side: PaneSide | null;
  readonly active: boolean;
  /** Whether another chat is open to go to. */
  readonly closable: boolean;
  /** Spans both panes, so a widened panel can leave its own. Null while the chat is alone. */
  readonly panelHost: HTMLElement | null;
}

/** The main window's pane around a chat. Pop-outs have none. */
export const ThreadPaneContext = createContext<ThreadPaneInfo | null>(null);

/** A colour says where a chat is. Status keeps blue, amber and green. */
export const PANE_LINE_CLASS: Record<PaneSide, string> = {
  left: "bg-pane-left",
  right: "bg-pane-right",
};
