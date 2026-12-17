import { useGT } from "gt-react";
import { type CSSProperties, Fragment, type ReactNode, useEffect, useRef, useState } from "react";

import { cn } from "~/lib/utils";
import {
  followRoute,
  isChatTarget,
  type PaneSide,
  paneSide,
  type SplitPane,
  useSplitPaneActions,
  useSplitPanesStore,
} from "../../splitPanes";
import { readThreadShell } from "../../state/entities";
import type { ThreadRouteTarget } from "../../threadRoutes";
import { Button } from "../ui/button";
import { figmaFileKey, figmaFileName } from "../../figmaFiles";
import { scopedThreadKey } from "@t3tools/client-runtime/environment";
import { FigmaPane, useCloseRemovedFigmaTabs } from "./FigmaPane";
import { PaneMarker } from "./PaneMarker";
import { PanePicker } from "./PanePicker";
import { SplitDropZones } from "./SplitDropZones";
import { PANE_LINE_CLASS, ThreadPaneContext } from "./threadPane";

const COMPOSER_SELECTOR = '[data-workspace-area="composer"] [contenteditable="true"]';

/** One chat, or two live chats side by side. `renderChat` draws the chat of a pane. */
export function SplitView({
  route,
  background,
  renderChat,
}: {
  readonly route: ThreadRouteTarget;
  readonly background: boolean;
  readonly renderChat: (pane: SplitPane, target: ThreadRouteTarget, active: boolean) => ReactNode;
}) {
  const stored = useSplitPanesStore();
  const { leftFraction } = stored;
  const actions = useSplitPaneActions();
  const [shown, setShown] = useState({ id: "", activeId: "" });
  const [container, setContainer] = useState<HTMLDivElement | null>(null);
  // Derived in render, so the first frame of a navigation already shows the right chat.
  const split = followRoute(stored, route);
  const { panes, activeId } = split;
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- saves where the router's navigation put the chat, for the sidebar and the next visit
  useEffect(() => {
    useSplitPanesStore.setState({ panes, activeId });
  }, [panes, activeId]);
  const alone = panes.length === 1;
  useCloseRemovedFigmaTabs(panes);
  // In a narrow window one pane shows: the active chat, or the Figma pane once its tab is picked.
  const shownId =
    shown.activeId === activeId && panes.some((pane) => pane.id === shown.id) ? shown.id : activeId;
  const chatSide = paneSide(split, activeId) ?? "left";
  const openPicker = () => actions.openBeside(null);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- window keydown listener for opening a chat beside this one
  useEffect(() => {
    if (background || !alone) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== "Backslash" || !event.ctrlKey || !(event.metaKey || event.altKey)) return;
      event.preventDefault();
      openPicker();
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [alone, background, openPicker]);
  return (
    <div className="@container/split flex min-h-0 min-w-0 flex-1 flex-col">
      {alone ? null : (
        <NarrowTabs
          panes={panes}
          shownId={shownId}
          tone={chatSide}
          onShow={(id) => {
            setShown({ id, activeId });
            actions.activate(id);
          }}
        />
      )}
      <div
        ref={setContainer}
        className="relative flex min-h-0 min-w-0 flex-1 overflow-hidden"
        data-split-view={alone ? "one" : "two"}
      >
        {panes.map((pane, index) => (
          <Fragment key={pane.id}>
            {index === 1 ? <SplitHandle container={container} fraction={leftFraction} /> : null}
            <PaneFrame
              pane={pane}
              side={paneSide(split, pane.id)}
              tone={pane.target?.kind === "figma" ? chatSide : undefined}
              active={pane.id === activeId}
              shown={pane.id === shownId}
              closable={panes.some((other) => other.id !== pane.id && isChatTarget(other.target))}
              leftFraction={leftFraction}
            >
              {pane.target?.kind === "figma" ? (
                <FigmaPane
                  key={`${scopedThreadKey(pane.target.threadRef)}:${figmaFileKey(pane.target.url)}`}
                  paneId={pane.id}
                  target={pane.target}
                  side={paneSide(split, pane.id) ?? "right"}
                  tone={chatSide}
                  visible={!background}
                />
              ) : pane.target ? (
                renderChat(pane, pane.target, pane.id === activeId)
              ) : null}
            </PaneFrame>
          </Fragment>
        ))}
        <SplitDropZones container={container} />
      </div>
    </div>
  );
}

function PaneFrame({
  pane,
  side,
  tone,
  active,
  shown,
  closable,
  leftFraction,
  children,
}: {
  readonly pane: SplitPane;
  readonly side: PaneSide | null;
  readonly tone: PaneSide | undefined;
  readonly active: boolean;
  readonly shown: boolean;
  readonly closable: boolean;
  readonly leftFraction: number;
  readonly children: ReactNode;
}) {
  const actions = useSplitPaneActions();
  const frameRef = useRef<HTMLDivElement | null>(null);
  const [panelHost, setPanelHost] = useState<HTMLDivElement | null>(null);
  const activate = active ? undefined : () => actions.activate(pane.id);
  const wasActive = useRef(active);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- moves DOM focus to the chat a sidebar click activated; a click inside the pane already put it there
  useEffect(() => {
    const activated = active && !wasActive.current;
    wasActive.current = active;
    const focused = document.activeElement;
    if (!activated || frameRef.current?.contains(focused) || panelHost?.contains(focused)) return;
    // The editor flushes React when it takes focus, which React refuses inside an effect.
    queueMicrotask(() => frameRef.current?.querySelector<HTMLElement>(COMPOSER_SELECTOR)?.focus());
  }, [active, panelHost]);
  const fraction = side === "right" ? 1 - leftFraction : leftFraction;
  return (
    <ThreadPaneContext value={{ id: pane.id, side, active, closable, panelHost }}>
      <div
        ref={frameRef}
        data-thread-pane={active ? "active" : "inactive"}
        data-thread-pane-side={side ?? undefined}
        onPointerDownCapture={activate}
        onKeyDownCapture={activate}
        className={cn(
          "flex min-h-0 min-w-0 flex-col",
          // Layout containment keeps the chat's window-fixed controls inside its pane.
          side && "contain-layout [--workspace-controls-top:--spacing(1)]",
          side &&
            active &&
            (side === "left"
              ? "[&_[data-chat-composer-main-surface]]:ring-1 [&_[data-chat-composer-main-surface]]:ring-pane-left"
              : "[&_[data-chat-composer-main-surface]]:ring-1 [&_[data-chat-composer-main-surface]]:ring-pane-right"),
          !shown && "@max-[46rem]/split:hidden",
        )}
        style={{ flex: side ? `${fraction * 100} 1 0` : "1 1 0" } as CSSProperties}
      >
        {side ? (
          <div aria-hidden className={cn("h-1 shrink-0", PANE_LINE_CLASS[tone ?? side])} />
        ) : null}
        {pane.target ? children : side ? <PanePicker paneId={pane.id} side={side} /> : null}
      </div>
      {side ? (
        <div
          ref={setPanelHost}
          className={cn(
            "pointer-events-none absolute top-1 bottom-0 has-data-[preview-panel-maximized=true]:inset-x-0! @max-[46rem]/split:inset-x-0!",
            !shown && "@max-[46rem]/split:hidden",
          )}
          style={
            side === "left"
              ? { left: 0, right: `${(1 - leftFraction) * 100}%` }
              : { left: `${leftFraction * 100}%`, right: 0 }
          }
        />
      ) : null}
    </ThreadPaneContext>
  );
}

function SplitHandle({
  container,
  fraction,
}: {
  readonly container: HTMLElement | null;
  readonly fraction: number;
}) {
  const gt = useGT();
  const setFraction = useSplitPanesStore((state) => state.setLeftFraction);
  return (
    <div
      role="separator"
      tabIndex={0}
      aria-orientation="vertical"
      aria-label={gt`Resize the two chats`}
      aria-valuenow={Math.round(fraction * 100)}
      aria-valuemin={30}
      aria-valuemax={70}
      className="relative z-10 w-px shrink-0 cursor-col-resize touch-none bg-border outline-none before:absolute before:inset-y-0 before:-inset-x-1.5 focus-visible:bg-ring @max-[46rem]/split:hidden"
      onPointerDown={(event) => event.currentTarget.setPointerCapture(event.pointerId)}
      onPointerMove={(event) => {
        if (!container || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
        const bounds = container.getBoundingClientRect();
        setFraction((event.clientX - bounds.left) / bounds.width);
      }}
      onDoubleClick={() => setFraction(0.5)}
      onKeyDown={(event) => {
        if (event.key === "ArrowLeft") setFraction(fraction - 0.05);
        if (event.key === "ArrowRight") setFraction(fraction + 0.05);
      }}
    />
  );
}

/** With no room for two chats, the panes become two tabs. */
function NarrowTabs({
  panes,
  shownId,
  tone,
  onShow,
}: {
  readonly panes: readonly SplitPane[];
  readonly shownId: string;
  readonly tone: PaneSide;
  readonly onShow: (id: string) => void;
}) {
  const gt = useGT();
  return (
    <div className="hidden shrink-0 gap-1 border-b border-border p-1 @max-[46rem]/split:flex">
      {panes.map((pane, index) => {
        const title =
          pane.target?.kind === "server"
            ? (readThreadShell(pane.target.threadRef)?.title ?? gt`Chat`)
            : pane.target?.kind === "figma"
              ? figmaFileName(pane.target.url)
              : pane.target
                ? gt`New chat`
                : gt`Open beside`;
        return (
          <div key={pane.id} className="flex min-w-0 flex-1">
            <Button
              className="w-full min-w-0 justify-start"
              size="sm"
              variant={pane.id === shownId ? "secondary" : "ghost"}
              aria-pressed={pane.id === shownId}
              onClick={() => onShow(pane.id)}
            >
              <PaneMarker
                side={index === 0 ? "left" : "right"}
                {...(pane.target?.kind === "figma" ? { tone } : {})}
              />
              <span className="truncate">{title}</span>
            </Button>
          </div>
        );
      })}
    </div>
  );
}
