import {
  hasUnseenCompletion,
  resolveThreadListRowStatus,
  resolveThreadListStatus,
} from "@t3tools/client-runtime/state/thread-status";
import { msg } from "gt-react";

import type { SidebarThreadSummary } from "../../types";

export const AGENT_CATEGORIES = {
  running: { label: msg("Running"), color: "text-sky-600 dark:text-sky-300" },
  attention: { label: msg("Needs attention"), color: "text-amber-700 dark:text-amber-300" },
  completed: { label: msg("Completed today"), color: "text-emerald-700 dark:text-emerald-300" },
};
export type AgentCategory = keyof typeof AGENT_CATEGORIES;

export const AGENT_STATUS_LABELS = {
  approval: msg("Pending Approval"),
  input: msg("Awaiting Input"),
  request: msg("Guest Request"),
  offline: msg("Offline"),
  connecting: msg("Connecting"),
  reconnecting: msg("Reconnecting"),
  failed: msg("Failed"),
  limited: msg("Usage limit"),
  preparing: msg("Preparing"),
  working: msg("Running"),
  waiting: msg("Waiting"),
  completed: msg("Completed"),
};

/** The thread's latest run as the Agents page and the Dashboard count it, or null when neither lists it. */
export function resolveAgentActivity(thread: SidebarThreadSummary, midnight: number) {
  const status = resolveThreadListStatus(thread);
  const run = thread.latestRun;
  if (
    status === "approval" ||
    status === "input" ||
    status === "request" ||
    status === "offline" ||
    status === "reconnecting" ||
    status === "limited"
  ) {
    return { category: "attention", status } as const;
  }
  if (
    status === "working" ||
    status === "preparing" ||
    status === "connecting" ||
    (status === "waiting" && thread.runtime?.activeRunId)
  ) {
    return { category: "running", status } as const;
  }
  if (!run?.completedAt || Date.parse(run.completedAt) < midnight) return null;
  if (run.status === "failed") return { category: "attention", status: "failed" } as const;
  if (run.status === "completed") return { category: "completed", status: "completed" } as const;
  return null;
}

/**
 * What a chat wants from the user on the Dashboard. Unlike the Agents page it has no midnight cut:
 * a failure or a result stays until the chat is opened. Null when there is nothing new.
 */
export function resolveDashboardActivity(
  thread: SidebarThreadSummary,
  lastVisitedAt: string | undefined,
  open: boolean,
) {
  const visited = { ...thread, lastVisitedAt };
  if (open) {
    const status = resolveThreadListRowStatus(visited);
    switch (status) {
      case "approval":
      case "input":
      case "request":
      case "offline":
      case "reconnecting":
      case "limited":
      case "failed":
        return { category: "attention", status } as const;
      case "working":
      case "preparing":
      case "connecting":
        return { category: "running", status } as const;
      case "waiting":
        if (thread.runtime?.activeRunId) return { category: "running", status } as const;
    }
  }
  return thread.latestRun?.status === "completed" && hasUnseenCompletion(visited)
    ? ({ category: "completed", status: "completed" } as const)
    : null;
}
export type DashboardActivity = NonNullable<ReturnType<typeof resolveDashboardActivity>>;
