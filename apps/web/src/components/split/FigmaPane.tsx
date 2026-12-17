import {
  scopedProjectKey,
  scopedThreadKey,
  scopeProjectRef,
} from "@t3tools/client-runtime/environment";
import {
  isAtomCommandInterrupted,
  squashAtomCommandFailure,
} from "@t3tools/client-runtime/state/runtime";
import { thrownErrorMessage } from "@t3tools/client-runtime/errors";
import type { ScopedThreadRef } from "@t3tools/contracts";
import * as Option from "effect/Option";
import { T, useGT } from "gt-react";
import { ExternalLinkIcon, FigmaIcon, XIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { usePreviewAvailable } from "../../browser/previewRuntime";
import { figmaFileKey, figmaFileName, figmaLinksIn, useFigmaFilesStore } from "../../figmaFiles";
import { useStableCallback } from "../../hooks/useStableCallback";
import { m } from "../../i18n/messages";
import { readLocalApi } from "../../localApi";
import {
  previewNavStatus,
  readThreadPreviewState,
  useThreadPreviewState,
} from "../../previewStateStore";
import {
  type FigmaPaneTarget,
  type PaneSide,
  type SplitPane,
  useSplitPaneActions,
} from "../../splitPanes";
import { useEnvironmentSupportsServerBrowser, useQuietThreadShell } from "../../state/entities";
import { previewEnvironment } from "../../state/preview";
import { useEnvironmentThread } from "../../state/threads";
import { useAtomCommand } from "../../state/use-atom-command";
import { closePreviewSession } from "../preview/closePreviewSession";
import { openPreviewSession } from "../preview/openPreviewSession";
import { PreviewPanel } from "../preview/PreviewPanel";
import { usePreviewSession } from "../preview/usePreviewSession";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { SharedTooltipTrigger } from "../ui/shared-tooltip";
import { Spinner } from "../ui/spinner";
import { PaneMarker } from "./PaneMarker";

/** A Figma file beside a chat, in the app's own browser, so it keeps the user's Figma login. */
export function FigmaPane({
  paneId,
  target,
  side,
  tone,
  visible,
}: {
  readonly paneId: string;
  readonly target: FigmaPaneTarget;
  readonly side: PaneSide;
  readonly tone: PaneSide;
  readonly visible: boolean;
}) {
  const gt = useGT();
  const actions = useSplitPaneActions();
  const { threadRef, tabId } = target;
  usePreviewSession(threadRef);
  const previews = useThreadPreviewState(threadRef);
  const openPreview = useAtomCommand(previewEnvironment.open, { reportFailure: false });
  // A server that hosts browsers may already have the tab, and says so in its first list.
  const listed =
    !useEnvironmentSupportsServerBrowser(threadRef.environmentId) || previews.listLoaded;
  const session = tabId === null ? undefined : previews.sessions[tabId];
  const [failure, setFailure] = useState<string | null>(null);
  const opening = useRef(false);
  const open = useStableCallback(async () => {
    if (opening.current) return;
    opening.current = true;
    setFailure(null);
    const result = await openPreviewSession({ openPreview, threadRef, url: target.url });
    opening.current = false;
    if (result._tag === "Success") {
      actions.retarget(paneId, { ...target, tabId: result.value.tabId });
    } else if (!isAtomCommandInterrupted(result)) {
      setFailure(thrownErrorMessage(squashAtomCommandFailure(result), m) ?? gt`An error occurred.`);
    }
  });
  const needsTab = listed && !session && failure === null;
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- opens the browser tab on the server, and again after a restart ended it
  useEffect(() => {
    if (needsTab) void open();
  }, [needsTab, open]);

  const navStatus = previewNavStatus(
    session ?? null,
    tabId === null ? null : (previews.desktopByTabId[tabId] ?? null),
  );
  const currentUrl =
    navStatus._tag !== "Idle" && figmaFileKey(navStatus.url) !== null ? navStatus.url : target.url;
  const projectId = useQuietThreadShell(threadRef)?.projectId;
  const projectKey = projectId
    ? scopedProjectKey(scopeProjectRef(threadRef.environmentId, projectId))
    : null;
  const remember = useFigmaFilesStore((state) => state.remember);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- saves where the page navigated itself, for the next time the file opens
  useEffect(() => {
    if (projectKey) remember(projectKey, currentUrl);
  }, [currentUrl, projectKey, remember]);

  const buttons = [
    {
      label: gt`Open in Figma`,
      icon: ExternalLinkIcon,
      run: () => void readLocalApi()?.shell.openExternal(currentUrl),
    },
    { label: gt`Close Figma`, icon: XIcon, run: () => void actions.close(paneId) },
  ];
  return (
    <section aria-label={gt`Figma file`} className="flex min-h-0 min-w-0 flex-1 flex-col">
      <header className="flex h-(--workspace-topbar-height) shrink-0 items-center gap-2 ps-5 pe-3">
        <PaneMarker side={side} tone={tone} />
        <FigmaIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
        <h2 className="min-w-0 flex-1 truncate text-sm font-medium">{figmaFileName(currentUrl)}</h2>
        {buttons.map(({ label, icon: Icon, run }) => (
          <SharedTooltipTrigger
            key={label}
            label={label}
            side="bottom"
            render={<Button variant="ghost" size="icon-sm" aria-label={label} onClick={run} />}
          >
            <Icon className="size-4" />
          </SharedTooltipTrigger>
        ))}
      </header>
      {session && tabId !== null ? (
        <div className="min-h-0 flex-1 border-t border-border">
          <PreviewPanel mode="embedded" threadRef={threadRef} tabId={tabId} visible={visible} />
        </div>
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center text-sm text-muted-foreground">
          {failure === null ? (
            <Spinner />
          ) : (
            <>
              <p>{gt`Could not open the Figma file. ${{ reason: failure }}`}</p>
              <Button variant="outline" size="sm" onClick={() => void open()}>
                <T>Try again</T>
              </Button>
            </>
          )}
        </div>
      )}
    </section>
  );
}

/** Ends the browser tab of a Figma pane that closed or now shows something else. */
export function useCloseRemovedFigmaTabs(panes: readonly SplitPane[]) {
  const closePreview = useAtomCommand(previewEnvironment.close, "preview close");
  const open = panes.flatMap(({ target }) =>
    target?.kind === "figma" && target.tabId !== null
      ? [{ threadRef: target.threadRef, tabId: target.tabId }]
      : [],
  );
  const keyOf = (tab: { threadRef: ScopedThreadRef; tabId: string }) =>
    `${scopedThreadKey(tab.threadRef)}:${tab.tabId}`;
  const previous = useRef(open);
  const closeRemoved = useStableCallback((openTabs: string) => {
    const kept = new Set(openTabs.split("\n"));
    for (const tab of previous.current) {
      const snapshot = readThreadPreviewState(tab.threadRef).sessions[tab.tabId];
      if (!kept.has(keyOf(tab)) && snapshot)
        void closePreviewSession({ closePreview, snapshot, ...tab });
    }
    previous.current = open;
  });
  const openKey = open.map(keyOf).join("\n");
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- closes the server's browser tab once no pane shows it
  useEffect(() => {
    closeRemoved(openKey);
  }, [closeRemoved, openKey]);
}

export function FigmaPicker({
  paneId,
  threadRef,
  projectKey,
}: {
  readonly paneId: string;
  readonly threadRef: ScopedThreadRef;
  readonly projectKey: string;
}) {
  const gt = useGT();
  const actions = useSplitPaneActions();
  const available = usePreviewAvailable(threadRef.environmentId);
  const [link, setLink] = useState("");
  const thread = useEnvironmentThread(threadRef.environmentId, threadRef.threadId);
  const lastUrl = useFigmaFilesStore((state) => state.lastUrlByProject[projectKey]);
  if (!available) return null;
  const messages = Option.getOrNull(thread.data)?.messages ?? [];
  const linked = figmaLinksIn(messages.map((message) => message.text).join("\n"));
  const linkedKeys = new Set(linked.map(figmaFileKey));
  const files = [
    ...linked.slice(0, 3).map((url) => ({ url, detail: gt`Linked in this chat` })),
    ...(lastUrl && !linkedKeys.has(figmaFileKey(lastUrl))
      ? [{ url: lastUrl, detail: gt`Last used in this project` }]
      : []),
  ];
  const open = (url: string) =>
    actions.retarget(paneId, { kind: "figma", threadRef, url: url.trim(), tabId: null });
  const invalid = link.trim() !== "" && figmaFileKey(link) === null;
  return (
    <section>
      {/* oxlint-disable-next-line t3code/no-untranslated-copy -- product name */}
      <h3 className="mb-1 px-2 text-xs text-muted-foreground">Figma</h3>
      <ul className="flex flex-col">
        {files.map(({ url, detail }) => (
          <li key={url}>
            <button
              type="button"
              className="flex w-full cursor-pointer items-center gap-3 rounded-lg px-2 py-2 text-start outline-none hover:bg-foreground/5 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
              onClick={() => open(url)}
            >
              <FigmaIcon aria-hidden className="size-4 text-muted-foreground" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm">{figmaFileName(url)}</span>
                <span className="block truncate text-xs text-muted-foreground">{detail}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-1 px-2">
        <Input
          value={link}
          placeholder={gt`Paste a Figma link`}
          aria-label={gt`Paste a Figma link`}
          aria-invalid={invalid}
          onChange={(event) => setLink(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && figmaFileKey(link) !== null) open(link);
          }}
        />
        {invalid ? (
          <p className="mt-1 text-xs text-muted-foreground">
            <T>This is not a link to a Figma file.</T>
          </p>
        ) : null}
      </div>
    </section>
  );
}
