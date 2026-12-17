import { useGT } from "gt-react";
import { useEffect, useEffectEvent, useRef } from "react";

import { cn } from "~/lib/utils";
import { type PaneSide, useSplitPaneActions } from "../../splitPanes";
import {
  THREAD_CONTEXT_DROP_EVENT,
  threadContextDropTargetProps,
  useThreadContextDragGhost,
} from "../chat/threadContextDrag";
import type { ThreadContextDropRef } from "../chat/threadContextDrop.logic";
import { PaneMarker } from "./PaneMarker";

function DropZone({ side }: { readonly side: PaneSide }) {
  const gt = useGT();
  const actions = useSplitPaneActions();
  const ref = useRef<HTMLDivElement | null>(null);
  const onDrop = useEffectEvent((threads: ReadonlyArray<ThreadContextDropRef>) => {
    const thread = threads[0];
    if (!thread) return;
    actions.openBeside(
      {
        kind: "server",
        threadRef: { environmentId: thread.environmentId, threadId: thread.threadId },
      },
      side,
    );
  });
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- subscribes the zone to the DOM event the sidebar drag dispatches on its drop target
  useEffect(() => {
    const zone = ref.current;
    const listener = (event: Event) =>
      onDrop((event as CustomEvent<ReadonlyArray<ThreadContextDropRef>>).detail);
    zone?.addEventListener(THREAD_CONTEXT_DROP_EVENT, listener);
    return () => zone?.removeEventListener(THREAD_CONTEXT_DROP_EVENT, listener);
  }, []);
  return (
    <div
      ref={ref}
      {...threadContextDropTargetProps()}
      data-split-drop-zone={side}
      className={cn(
        "flex flex-1 items-center justify-center gap-2 rounded-xl border border-dashed border-foreground/30 text-sm text-muted-foreground data-[thread-context-over]:border-solid data-[thread-context-over]:text-foreground",
        side === "left"
          ? "data-[thread-context-over]:border-pane-left data-[thread-context-over]:bg-pane-left/15"
          : "data-[thread-context-over]:border-pane-right data-[thread-context-over]:bg-pane-right/15",
      )}
    >
      <PaneMarker side={side} />
      {side === "left" ? gt`Drop to open on the left` : gt`Drop to open on the right`}
    </div>
  );
}

/** Shown while a chat is dragged out of the sidebar. Ends above the message box, which takes drops too. */
export function SplitDropZones({ container }: { readonly container: HTMLElement | null }) {
  const ghost = useThreadContextDragGhost();
  if (!ghost || !container || ghost.x < container.getBoundingClientRect().left) return null;
  return (
    <div className="absolute inset-x-0 top-0 bottom-36 z-60 flex gap-3 bg-background/85 p-3">
      <DropZone side="left" />
      <DropZone side="right" />
    </div>
  );
}
