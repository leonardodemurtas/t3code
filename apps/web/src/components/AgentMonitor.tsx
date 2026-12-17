import { useRouter } from "@tanstack/react-router";
import { toServerClock } from "@t3tools/client-runtime/clock";
import {
  scopedProjectKey,
  scopedThreadKey,
  scopeThreadRef,
} from "@t3tools/client-runtime/environment";
import { AuthOrchestrationOperateScope } from "@t3tools/contracts";
import { formatModelSlugName } from "@t3tools/shared/model";
import { formatDuration } from "@t3tools/shared/orchestrationTimingCopy";
import { T, useGT, useMessages } from "gt-react";
import { useState } from "react";
import { useNowMinute } from "../hooks/useNowMinute";
import { useNowSecond } from "../hooks/useNowSecond";
import { deriveCanInterruptRunningThread } from "../session-logic";
import {
  useAllEnvironmentProjectSnapshotsReady,
  useProjects,
  useQuietThreadShells,
} from "../state/entities";
import { useEnvironmentIdentities } from "../state/environments";
import { useEnvironmentScope } from "../state/session";
import { threadEnvironment } from "../state/threads";
import { useOrchestrationCommand } from "../state/use-orchestration-command";
import { buildThreadRouteParams } from "../threadRoutes";
import type { SidebarThreadSummary } from "../types";
import {
  AGENT_CATEGORIES,
  AGENT_STATUS_LABELS,
  type AgentCategory,
  resolveAgentActivity,
} from "./dashboard/agentActivity";
import { Button } from "./ui/button";
import { Select, SelectItem, SelectPopup, SelectTrigger, SelectValue } from "./ui/select";

const groups = ["running", "attention", "completed"] as const;
const filters = ["all", ...groups] as const;
function LiveDuration({ thread, start }: { thread: SidebarThreadSummary; start: number }) {
  const m = useMessages();
  const now = useNowSecond();
  return formatDuration(Math.max(0, toServerClock(thread.environmentId, now) - start), m);
}

function RunDuration({ thread }: { thread: SidebarThreadSummary }) {
  const m = useMessages();
  const run = thread.latestRun;
  const start = run?.startedAt ?? run?.requestedAt;
  if (!start) return "–";
  if (run?.completedAt) return formatDuration(Date.parse(run.completedAt) - Date.parse(start), m);
  if (!thread.runtime?.activeRunId || thread.runtime.activeRunId !== run?.runId) return "–";
  return <LiveDuration thread={thread} start={Date.parse(start)} />;
}

function RunActions({
  thread,
  category,
}: {
  thread: SidebarThreadSummary;
  category: AgentCategory;
}) {
  const router = useRouter();
  const gt = useGT();
  const allowed = useEnvironmentScope(thread.environmentId, AuthOrchestrationOperateScope);
  const interrupt = useOrchestrationCommand(threadEnvironment.interruptTurn);
  const [stopping, setStopping] = useState(false);
  const runId = thread.runtime?.activeRunId;
  const canStop =
    category === "running" &&
    allowed &&
    runId &&
    deriveCanInterruptRunningThread(true, thread.runtime);
  return (
    <div className="flex flex-wrap gap-2">
      <Button
        size="xs"
        variant={category === "attention" ? "default" : "outline"}
        onClick={() =>
          void router.navigate({
            to: "/$environmentId/$threadId",
            params: buildThreadRouteParams(scopeThreadRef(thread.environmentId, thread.id)),
          })
        }
      >
        {category === "attention"
          ? gt`Review`
          : category === "completed"
            ? gt`View result`
            : gt`Open thread`}
      </Button>
      {canStop && runId && (
        <Button
          size="xs"
          variant="outline"
          disabled={stopping}
          onClick={async () => {
            setStopping(true);
            await interrupt({
              environmentId: thread.environmentId,
              input: { threadId: thread.id, runId },
            });
            setStopping(false);
          }}
        >
          <T>Stop</T>
        </Button>
      )}
    </div>
  );
}

export function AgentMonitor() {
  const m = useMessages();
  const gt = useGT();
  const projects = useProjects();
  const environments = useEnvironmentIdentities();
  const ready = useAllEnvironmentProjectSnapshotsReady();
  const threads = useQuietThreadShells();
  const minute = useNowMinute();
  const midnight = new Date(minute + "Z").setHours(0, 0, 0, 0);
  const [scope, setScope] = useState("");
  const [filter, setFilter] = useState<(typeof filters)[number]>("all");
  const environmentNames = new Map(environments.map((e) => [e.environmentId, e.label]));
  const options = projects.map((p) => ({
    value: scopedProjectKey({ environmentId: p.environmentId, projectId: p.id }),
    label: [p.title, environmentNames.get(p.environmentId)].filter(Boolean).join(" · "),
  }));
  const names = new Map(options.map((p) => [p.value, p.label]));
  const projectOptions = [{ value: "", label: gt`All projects` }, ...options];
  const rows = threads
    .flatMap((thread) => {
      if (thread.archivedAt || thread.deletedAt) return [];
      const key = scopedProjectKey(thread);
      if (scope && scope !== key) return [];
      const state = resolveAgentActivity(thread, midnight);
      return state
        ? [
            {
              thread,
              project: names.get(key) ?? environmentNames.get(thread.environmentId),
              ...state,
            },
          ]
        : [];
    })
    .sort((a, b) => b.thread.updatedAt.localeCompare(a.thread.updatedAt));
  const counts = { all: rows.length, running: 0, attention: 0, completed: 0 };
  for (const row of rows) counts[row.category]++;
  const visible = rows.filter((row) => filter === "all" || row.category === filter);
  return (
    <div className="min-h-0 flex-1 overflow-y-auto scrollbar-gutter-both">
      <div className="mx-auto max-w-6xl space-y-5 px-4 py-8 sm:px-8 lg:px-14">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold">
              <T>Agents</T>
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              <T>Latest run per chat, including work in progress and results from today.</T>
            </p>
          </div>
          <div className="w-56 max-w-full">
            <Select items={projectOptions} value={scope} onValueChange={(v) => setScope(v ?? "")}>
              <SelectTrigger size="sm" aria-label={gt`Project`}>
                <SelectValue />
              </SelectTrigger>
              <SelectPopup>
                {projectOptions.map((p) => (
                  <SelectItem key={p.value} value={p.value}>
                    {p.label}
                  </SelectItem>
                ))}
              </SelectPopup>
            </Select>
          </div>
        </header>
        <dl className="grid grid-cols-3 gap-3">
          {groups.map((key) => (
            <div key={key} className="rounded-xl border bg-card p-3 sm:p-4">
              <dt className="text-xs text-muted-foreground">{m(AGENT_CATEGORIES[key].label)}</dt>
              <dd
                className={`mt-1 text-xl font-medium tabular-nums ${AGENT_CATEGORIES[key].color}`}
              >
                {counts[key]}
              </dd>
            </div>
          ))}
        </dl>
        <section className="overflow-hidden rounded-xl border bg-card">
          <div className="flex flex-wrap gap-1 border-b p-3">
            {filters.map((key) => (
              <Button
                key={key}
                variant={filter === key ? "secondary" : "ghost"}
                size="sm"
                aria-pressed={filter === key}
                onClick={() => setFilter(key)}
              >
                {key === "all" ? gt`All` : m(AGENT_CATEGORIES[key].label)} {counts[key]}
              </Button>
            ))}
          </div>
          {visible.length === 0 ? (
            <p className="p-8 text-center text-sm text-muted-foreground">
              {ready ? gt`No matching runs` : gt`Loading…`}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] table-fixed text-left text-sm">
                <thead className="text-xs text-muted-foreground">
                  <tr>
                    <th className="w-[40%] px-4 py-3 font-medium">
                      <T>Task</T>
                    </th>
                    <th className="w-[20%] font-medium">
                      <T>Status</T>
                    </th>
                    <th className="w-[14%] font-medium">
                      <T>Elapsed</T>
                    </th>
                    <th className="font-medium">
                      <T>Actions</T>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map(({ thread, status, category, project }) => (
                    <tr
                      key={scopedThreadKey(scopeThreadRef(thread.environmentId, thread.id))}
                      className="border-t"
                    >
                      <td className="px-4 py-4">
                        <div className="break-words font-medium">{thread.title}</div>
                        <div className="mt-1 truncate text-xs text-muted-foreground">
                          {[
                            project,
                            thread.runtime?.providerName,
                            formatModelSlugName(thread.modelSelection.model),
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </div>
                      </td>
                      <td className={AGENT_CATEGORIES[category].color}>
                        {m(AGENT_STATUS_LABELS[status])}
                      </td>
                      <td className="tabular-nums">
                        <RunDuration thread={thread} />
                      </td>
                      <td className="pe-3">
                        <RunActions thread={thread} category={category} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
