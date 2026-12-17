import {
  scopedThreadKey,
  scopedProjectKey,
  scopeProjectRef,
  scopeThreadRef,
} from "@t3tools/client-runtime/environment";
import { resolveThreadListStatus } from "@t3tools/client-runtime/state/thread-status";
import { isListedThreadLineage } from "@t3tools/contracts";
import { T, useGT, useMessages } from "gt-react";
import { PlusIcon, XIcon } from "lucide-react";
import { useState } from "react";

import { useNewThreadHandler } from "../../hooks/useHandleNewThread";
import { useNowMinute } from "../../hooks/useNowMinute";
import { isChatTarget, useSplitPaneActions, useSplitPanesStore } from "../../splitPanes";
import { readThreadShell, useProjects, useQuietThreadShells } from "../../state/entities";
import { formatRelativeTimeLabel } from "../../timestampFormat";
import type { SidebarThreadSummary } from "../../types";
import { ProjectFavicon } from "../ProjectFavicon";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Menu, MenuItem, MenuPopup, MenuTrigger } from "../ui/menu";
import { FigmaPicker } from "./FigmaPane";
import { PaneMarker } from "./PaneMarker";
import type { PaneSide } from "../../splitPanes";

const MAX_RECENT = 6;

function waitsForUser(thread: SidebarThreadSummary) {
  const status = resolveThreadListStatus(thread);
  return status === "approval" || status === "input" || status === "request";
}

/** What an empty pane shows: the chats that can go there, and a way to start one. */
export function PanePicker({ paneId, side }: { readonly paneId: string; readonly side: PaneSide }) {
  const gt = useGT();
  const m = useMessages();
  const now = Date.parse(useNowMinute() + ":00Z");
  const actions = useSplitPaneActions();
  const startThread = useNewThreadHandler();
  const [query, setQuery] = useState("");
  const threads = useQuietThreadShells();
  const projects = useProjects().filter((project) => !project.archivedAt);
  const openTarget = useSplitPanesStore(
    (state) => state.panes.find((pane) => isChatTarget(pane.target))?.target,
  );
  const openRef = openTarget?.kind === "server" ? openTarget.threadRef : null;
  const openKey = openRef ? scopedThreadKey(openRef) : null;
  const openProjectId = openRef ? readThreadShell(openRef)?.projectId : undefined;
  const projectOf = (thread: SidebarThreadSummary) =>
    projects.find(
      (project) =>
        project.id === thread.projectId && project.environmentId === thread.environmentId,
    );
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const found = threads
    .filter((thread) => {
      if (thread.archivedAt || thread.delegatedFrom || !isListedThreadLineage(thread.lineage))
        return false;
      if (scopedThreadKey(scopeThreadRef(thread.environmentId, thread.id)) === openKey)
        return false;
      const text = `${thread.title} ${projectOf(thread)?.title ?? ""}`.toLowerCase();
      return words.every((word) => text.includes(word));
    })
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const waiting = found.filter(waitsForUser);
  const recent = found.filter((thread) => !waitsForUser(thread)).slice(0, MAX_RECENT);
  const groups = [
    { id: "waiting", label: gt`Needs you`, threads: waiting },
    { id: "recent", label: gt`Recent`, threads: recent },
  ].filter((group) => group.threads.length > 0);
  const first = groups[0]?.threads[0];
  const open = (thread: SidebarThreadSummary) =>
    actions.openBeside(
      { kind: "server", threadRef: scopeThreadRef(thread.environmentId, thread.id) },
      side,
    );
  const defaultProject =
    projects.find(
      (project) => project.id === openProjectId && project.environmentId === openRef?.environmentId,
    ) ?? projects[0];
  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <header className="flex h-(--workspace-topbar-height) shrink-0 items-center gap-2 ps-5 pe-3">
        <PaneMarker side={side} />
        <h2 className="min-w-0 flex-1 truncate text-sm font-medium">{gt`Open beside`}</h2>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={gt`Close this side`}
          onClick={() => void actions.close(paneId)}
        >
          <XIcon className="size-4" />
        </Button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto scrollbar-gutter-both">
        <div className="mx-auto flex max-w-lg flex-col gap-5 px-5 py-6">
          <Input
            autoFocus
            type="search"
            value={query}
            placeholder={gt`Find a chat`}
            aria-label={gt`Find a chat`}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && first) open(first);
              if (event.key === "Escape") void actions.close(paneId);
            }}
          />
          {groups.map((group) => (
            <section key={group.id}>
              <h3 className="mb-1 px-2 text-xs text-muted-foreground">{group.label}</h3>
              <ul className="flex flex-col">
                {group.threads.map((thread) => {
                  const project = projectOf(thread);
                  return (
                    <li key={scopedThreadKey(scopeThreadRef(thread.environmentId, thread.id))}>
                      <button
                        type="button"
                        className="flex w-full cursor-pointer items-center gap-3 rounded-lg px-2 py-2 text-start outline-none hover:bg-foreground/5 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                        onClick={() => open(thread)}
                      >
                        {project ? <ProjectFavicon project={project} className="size-4" /> : null}
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm">{thread.title}</span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {[project?.title, formatRelativeTimeLabel(thread.updatedAt, now, m)]
                              .filter(Boolean)
                              .join(" · ")}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
          {groups.length === 0 ? (
            <p className="px-2 text-sm text-muted-foreground">
              <T>No chats found</T>
            </p>
          ) : null}
          {openRef && defaultProject ? (
            <FigmaPicker
              paneId={paneId}
              threadRef={openRef}
              projectKey={scopedProjectKey(
                scopeProjectRef(defaultProject.environmentId, defaultProject.id),
              )}
            />
          ) : null}
          {defaultProject ? (
            <div className="flex items-center gap-2 border-t border-border pt-5">
              <Button
                variant="outline"
                onClick={() =>
                  void startThread(scopeProjectRef(defaultProject.environmentId, defaultProject.id))
                }
              >
                <PlusIcon />
                {gt`New chat in ${{ title: defaultProject.title }}`}
              </Button>
              {projects.length > 1 ? (
                <Menu>
                  <MenuTrigger render={<Button variant="ghost" />}>
                    <T>Other project</T>
                  </MenuTrigger>
                  <MenuPopup>
                    {projects.map((project) => (
                      <MenuItem
                        key={`${project.environmentId}:${project.id}`}
                        onClick={() =>
                          void startThread(scopeProjectRef(project.environmentId, project.id))
                        }
                      >
                        {project.title}
                      </MenuItem>
                    ))}
                  </MenuPopup>
                </Menu>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
