import {
  scopedProjectKey,
  scopedThreadKey,
  scopeThreadRef,
} from "@t3tools/client-runtime/environment";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import { part, plural, useGT, useMessages } from "gt-react";
import { useNavigate } from "@tanstack/react-router";
import { ArrowRightIcon } from "lucide-react";

import { buildThreadRouteParams } from "../../threadRoutes";
import { formatRelativeTimeLabel } from "../../timestampFormat";
import { Button } from "../ui/button";
import { Popover, PopoverPopup, PopoverTrigger } from "../ui/popover";
import {
  AGENT_CATEGORIES,
  AGENT_STATUS_LABELS,
  type AgentCategory,
  type DashboardActivity,
} from "./agentActivity";

export interface DashboardChat {
  readonly thread: EnvironmentThreadShell;
  readonly activity: DashboardActivity | null;
}

const CATEGORIES = ["attention", "running", "completed"] as const;

export function threadActivityTime(thread: EnvironmentThreadShell) {
  return thread.latestUserAuthoredMessageAt ?? thread.latestUserMessageAt ?? thread.createdAt;
}

export function useOpenThread() {
  const navigate = useNavigate();
  return (thread: EnvironmentThreadShell) =>
    void navigate({
      to: "/$environmentId/$threadId",
      params: buildThreadRouteParams(scopeThreadRef(thread.environmentId, thread.id)),
    });
}

const threadKey = (thread: EnvironmentThreadShell) =>
  scopedThreadKey(scopeThreadRef(thread.environmentId, thread.id));

/** A chat that needs the user, is running, or has a new result; otherwise when it was last used. */
export function ChatStatus({ chat, now }: { chat: DashboardChat; now: number }) {
  const m = useMessages();
  return chat.activity ? (
    <span className={AGENT_CATEGORIES[chat.activity.category].color}>
      {m(AGENT_STATUS_LABELS[chat.activity.status])}
    </span>
  ) : (
    <span className="text-muted-foreground">
      {formatRelativeTimeLabel(threadActivityTime(chat.thread), now, m)}
    </span>
  );
}

/** How many chats are in each state. Each count opens the chats it counts. */
export function DashboardStatusLine({
  chats,
  projectNames,
  now,
}: {
  chats: readonly DashboardChat[];
  projectNames: ReadonlyMap<string, string>;
  now: number;
}) {
  const gt = useGT();
  const openThread = useOpenThread();
  const label = (category: AgentCategory, count: number) =>
    category === "attention"
      ? gt`${plural({ count }, { one: part`${{ count }} needs you`, other: part`${{ count }} need you` })}`
      : category === "running"
        ? gt`${{ count }} running`
        : gt`${{ count }} finished`;
  const groups = CATEGORIES.map((category) => ({
    category,
    rows: chats.filter(({ activity }) => activity?.category === category),
  })).filter(({ rows }) => rows.length > 0);
  if (!groups.length) {
    return <p className="text-sm text-muted-foreground">{gt`Nothing is waiting on you.`}</p>;
  }
  return (
    <div className="flex flex-wrap gap-2">
      {groups.map(({ category, rows }) => (
        <Popover key={category}>
          <PopoverTrigger render={<Button size="sm" variant="outline" />}>
            <span
              aria-hidden
              className={`size-1.5 rounded-full bg-current ${AGENT_CATEGORIES[category].color}`}
            />
            {label(category, rows.length)}
          </PopoverTrigger>
          <PopoverPopup align="end" padding="none" width="md">
            <ul className="max-h-80 overflow-y-auto p-1">
              {rows.map((chat) => (
                <li key={threadKey(chat.thread)}>
                  <button
                    type="button"
                    className="w-full cursor-pointer rounded-md px-2 py-1.5 text-start outline-none hover:bg-accent focus-visible:bg-accent"
                    onClick={() => openThread(chat.thread)}
                  >
                    <div className="truncate text-sm">{chat.thread.title}</div>
                    <div className="flex gap-1 text-xs">
                      <ChatStatus chat={chat} now={now} />
                      <span className="truncate text-muted-foreground">
                        · {projectNames.get(scopedProjectKey(chat.thread))}
                      </span>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          </PopoverPopup>
        </Popover>
      ))}
    </div>
  );
}

/** Recent chats that the status line and the projects below do not already show. */
export function ResumeWork({
  threads,
  projectNames,
  now,
}: {
  threads: readonly EnvironmentThreadShell[];
  projectNames: ReadonlyMap<string, string>;
  now: number;
}) {
  const gt = useGT();
  const m = useMessages();
  const openThread = useOpenThread();
  if (!threads.length) return null;
  return (
    <section>
      <h2 className="mb-2.5 text-base font-semibold">{gt`Resume work`}</h2>
      <div className="grid gap-3.5 @2xl:grid-cols-3">
        {threads.map((thread) => (
          <button
            key={threadKey(thread)}
            type="button"
            aria-label={gt`Resume ${{ title: thread.title }}`}
            className="flex min-w-0 cursor-pointer items-center gap-2.5 rounded-xl border border-border/60 px-3 py-2 text-start outline-none hover:bg-foreground/5 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
            onClick={() => openThread(thread)}
          >
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium">{thread.title}</span>
              <span className="block truncate text-xs text-muted-foreground">
                {[
                  projectNames.get(scopedProjectKey(thread)),
                  formatRelativeTimeLabel(threadActivityTime(thread), now, m),
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            </span>
            <ArrowRightIcon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
          </button>
        ))}
      </div>
    </section>
  );
}
