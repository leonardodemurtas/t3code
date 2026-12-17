import { useGT } from "gt-react";
import { Columns2Icon, XIcon } from "lucide-react";
import { type MouseEvent, type PointerEvent, use } from "react";

import { cn } from "~/lib/utils";
import { type PaneSide, usePaneSide, useSplitPaneActions } from "../../splitPanes";
import type { ThreadRouteTarget } from "../../threadRoutes";
import { Button } from "../ui/button";
import { SharedTooltipTrigger } from "../ui/shared-tooltip";
import { PANE_LINE_CLASS, ThreadPaneContext } from "./threadPane";

/** A tiny two-pane window with this chat's half filled, so the side does not rely on colour. */
export function PaneMarker({
  side,
  tone = side,
}: {
  readonly side: PaneSide;
  /** The side of the chat it belongs to, whose colour it takes. */
  readonly tone?: PaneSide;
}) {
  const gt = useGT();
  return (
    <span
      role="img"
      aria-label={side === "left" ? gt`Open on the left` : gt`Open on the right`}
      className={cn(
        "flex h-2.5 w-3.5 shrink-0 overflow-hidden rounded-xs border",
        side === "right" && "justify-end",
        tone === "left" ? "border-pane-left" : "border-pane-right",
      )}
    >
      <span className={cn("h-full w-1/2", PANE_LINE_CLASS[tone])} />
    </span>
  );
}

export function ThreadPaneHeaderMarker() {
  const side = use(ThreadPaneContext)?.side;
  return side ? (
    <span className="me-2 flex items-center">
      <PaneMarker side={side} />
    </span>
  ) : null;
}

/** Opens a chat beside this one, or closes this pane when two are open. */
export function ThreadPaneControl() {
  const gt = useGT();
  const pane = use(ThreadPaneContext);
  const actions = useSplitPaneActions();
  if (!pane || (pane.side && !pane.closable)) return null;
  const label = pane.side ? gt`Close this side` : gt`Open a chat beside this one`;
  const Icon = pane.side ? XIcon : Columns2Icon;
  return (
    <SharedTooltipTrigger
      label={label}
      side="bottom"
      render={
        <Button
          className="shrink-0 [-webkit-app-region:no-drag]"
          variant="ghost"
          size="icon-sm"
          aria-label={label}
          onClick={() => (pane.side ? void actions.close(pane.id) : actions.openBeside(null))}
        />
      }
    >
      <Icon className="size-4" />
    </SharedTooltipTrigger>
  );
}

/** Links a sidebar row to the pane that shows its chat: the same colour as the pane's top line. */
export function SidebarPaneLine({ target }: { readonly target: ThreadRouteTarget }) {
  const side = usePaneSide(target);
  return side ? (
    <span
      aria-hidden
      data-sidebar-pane-line={side}
      className={cn(
        "pointer-events-none absolute inset-x-2 bottom-0 z-20 h-[3px] rounded-full",
        PANE_LINE_CLASS[side],
      )}
    />
  ) : null;
}

export function SidebarPaneMarker({ target }: { readonly target: ThreadRouteTarget }) {
  const side = usePaneSide(target);
  return side ? <PaneMarker side={side} /> : null;
}

export function OpenBesideButton(props: {
  readonly onClick: (event: MouseEvent) => void;
  readonly onPointerDown: (event: PointerEvent) => void;
}) {
  const gt = useGT();
  const label = gt`Open beside`;
  return (
    <SharedTooltipTrigger
      side="right"
      label={label}
      render={
        <button
          type="button"
          aria-label={label}
          className="inline-flex cursor-pointer items-center rounded-md bg-transparent px-1.5 text-xs text-muted-foreground hover:text-foreground"
          {...props}
        />
      }
    >
      <Columns2Icon className="size-3.5" />
    </SharedTooltipTrigger>
  );
}
