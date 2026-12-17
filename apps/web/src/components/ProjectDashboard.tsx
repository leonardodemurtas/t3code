import {
  scopedProjectKey,
  scopedThreadKey,
  scopeProjectRef,
  scopeThreadRef,
} from "@t3tools/client-runtime/environment";
import { effectiveSnoozed } from "@t3tools/client-runtime/state/thread-settled";
import { AuthOrchestrationOperateScope, isListedThreadLineage } from "@t3tools/contracts";
import { useGT } from "gt-react";
import { PlusIcon } from "lucide-react";
import { useState } from "react";
import { openCommandPalette } from "../commandPaletteBus";
import { useNewThreadHandler } from "../hooks/useHandleNewThread";
import { useNowMinute } from "../hooks/useNowMinute";
import { useProjectPin } from "../hooks/useProjectGroupUpdate";
import { useSidebarProjectGroups } from "../hooks/useSidebarProjectGroups";
import {
  readProject,
  useAllEnvironmentProjectSnapshotsReady,
  useQuietThreadShells,
} from "../state/entities";
import { useConnectedEnvironmentIds } from "../state/environments";
import { useEnvironmentsWithScope } from "../state/session";
import { useUiStateStore } from "../uiStateStore";
import { ActivityHeatmaps } from "./dashboard/ActivityHeatmaps";
import { resolveDashboardActivity } from "./dashboard/agentActivity";
import { AvailableTokens } from "./dashboard/AvailableTokens";
import {
  type DashboardChat,
  DashboardStatusLine,
  ResumeWork,
  threadActivityTime,
} from "./dashboard/DashboardOverview";
import { type DashboardProject, ProjectTable, ProjectTile } from "./dashboard/ProjectViews";
import { resolveThreadLastVisitedAt } from "./Sidebar.logic";
import { Button } from "./ui/button";
import { Select, SelectItem, SelectPopup, SelectTrigger, SelectValue } from "./ui/select";
import { toastManager } from "./ui/toast";

const MAX_RESUME = 3;

/** The chat that says the most about a project. `chats` is newest first. */
function featuredChat(chats: readonly DashboardChat[]): DashboardChat | null {
  const first = (category: string) => chats.find(({ activity }) => activity?.category === category);
  return first("attention") ?? first("running") ?? first("completed") ?? chats[0] ?? null;
}

export function ProjectDashboard() {
  const gt = useGT();
  const groups = useSidebarProjectGroups();
  const ready = useAllEnvironmentProjectSnapshotsReady();
  const threads = useQuietThreadShells();
  const visitedAt = useUiStateStore((state) => state.threadLastVisitedAtById);
  const connected = useConnectedEnvironmentIds();
  const writable = useEnvironmentsWithScope(
    connected.map((environmentId) => ({ environmentId })),
    AuthOrchestrationOperateScope,
  );
  const { canPinProjectGroup, toggleProjectGroupPin } = useProjectPin();
  const start = useNewThreadHandler();
  const [pending, setPending] = useState(false);
  const [alphabetical, setAlphabetical] = useState(false);
  const now = Date.parse(useNowMinute() + ":00Z");
  const nowIso = new Date(now).toISOString();

  async function launch(ref: ReturnType<typeof scopeProjectRef>) {
    const project = readProject(ref);
    if (pending || !project || project.archivedAt) return;
    setPending(true);
    const failure = await start(ref).then(
      (draft) => (draft ? null : {}),
      (error: unknown) => ({ description: String(error) }),
    );
    setPending(false);
    if (failure) toastManager.add({ type: "error", title: gt`Failed to start chat`, ...failure });
  }

  const chats = threads
    .filter(
      (thread) =>
        !thread.archivedAt && !thread.delegatedFrom && isListedThreadLineage(thread.lineage),
    )
    .map((thread) => {
      const key = scopedThreadKey(scopeThreadRef(thread.environmentId, thread.id));
      const lastVisitedAt = resolveThreadLastVisitedAt(thread.lastVisitedAt, visitedAt[key]);
      const open =
        thread.settledOverride !== "settled" && !effectiveSnoozed(thread, { now: nowIso });
      return { thread, open, activity: resolveDashboardActivity(thread, lastVisitedAt, open) };
    })
    .sort(
      (a, b) =>
        threadActivityTime(b.thread).localeCompare(threadActivityTime(a.thread)) ||
        a.thread.id.localeCompare(b.thread.id),
    );
  const byProject = new Map<string, typeof chats>();
  for (const chat of chats) {
    const key = scopedProjectKey(chat.thread);
    const own = byProject.get(key);
    if (own) own.push(chat);
    else byProject.set(key, [chat]);
  }
  const projects = groups
    .flatMap((group) =>
      group.memberProjects
        .filter((project) => !project.archivedAt)
        .map((project) => {
          const ref = scopeProjectRef(project.environmentId, project.id);
          const key = scopedProjectKey(ref);
          const own = byProject.get(key) ?? [];
          const item: DashboardProject = {
            key,
            project,
            threads: own.map(({ thread }) => thread),
            chat: featuredChat(own),
            connected: connected.includes(project.environmentId),
            canStart: writable.has(project.environmentId) && !pending,
            onPin: canPinProjectGroup(group) ? () => toggleProjectGroupPin(group) : null,
            onStart: () => void launch(ref),
          };
          return {
            item,
            pinned: group.pinned,
            recent: own[0] ? threadActivityTime(own[0].thread) : "",
          };
        }),
    )
    .sort(
      (a, b) =>
        b.recent.localeCompare(a.recent) ||
        a.item.project.title.localeCompare(b.item.project.title) ||
        a.item.key.localeCompare(b.item.key),
    );
  const pinned = projects.filter((row) => row.pinned).map(({ item }) => item);
  const others = projects.filter((row) => !row.pinned).map(({ item }) => item);
  if (alphabetical) others.sort((a, b) => a.project.title.localeCompare(b.project.title));
  const projectNames = new Map(projects.map(({ item }) => [item.key, item.project.title] as const));
  const shown = new Set(projects.map(({ item }) => item.chat?.thread));
  const resumable = chats
    .filter(({ thread, open, activity }) => open && !activity && !shown.has(thread))
    .slice(0, MAX_RESUME)
    .map(({ thread }) => thread);

  return (
    <div className="min-h-0 flex-1 overflow-y-auto scrollbar-gutter-both">
      <div className="mx-auto max-w-[1140px] [--primary-foreground:white] [--primary:#714bca] px-4 py-6 sm:px-8 sm:py-9">
        <div className="@container space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-3xl font-semibold tracking-tight">{gt`Dashboard`}</h1>
            {ready && <DashboardStatusLine chats={chats} projectNames={projectNames} now={now} />}
          </div>
          <AvailableTokens threads={threads} now={now} />
          <ResumeWork threads={resumable} projectNames={projectNames} now={now} />
          <section>
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold">{gt`Pinned projects`}</h2>
              <Button
                size="compact"
                variant="outline"
                onClick={() => openCommandPalette({ open: "add-project" })}
              >
                <PlusIcon />
                {gt`Add project`}
              </Button>
            </div>
            {pinned.length ? (
              <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,12rem),1fr))] gap-3">
                {pinned.map((item) => (
                  <ProjectTile key={item.key} item={item} now={now} />
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                {!ready
                  ? gt`Loading…`
                  : projects.length
                    ? gt`Pin a project from the list below to keep it here.`
                    : gt`No projects yet`}
              </p>
            )}
          </section>
          <ActivityHeatmaps now={now} />
          {others.length > 0 && (
            <section>
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold">
                  {pinned.length ? gt`Other projects` : gt`All projects`}
                </h2>
                <div className="w-36">
                  <Select
                    value={alphabetical ? "name" : "recent"}
                    onValueChange={(value) => setAlphabetical(value === "name")}
                  >
                    <SelectTrigger size="compact" aria-label={gt`Sort projects`}>
                      <SelectValue>{alphabetical ? gt`Name` : gt`Recently active`}</SelectValue>
                    </SelectTrigger>
                    <SelectPopup>
                      <SelectItem value="recent">{gt`Recently active`}</SelectItem>
                      <SelectItem value="name">{gt`Name`}</SelectItem>
                    </SelectPopup>
                  </Select>
                </div>
              </div>
              <ProjectTable items={others} now={now} />
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
