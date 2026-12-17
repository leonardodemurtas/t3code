import { useAtomValue } from "@effect/atom-react";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import { isOlderSettledThreadShell } from "@t3tools/contracts";
import { useGT, useLocale } from "gt-react";
import { Clock2Icon, PinIcon, PinOffIcon, PlusIcon } from "lucide-react";
import { useRef, useState } from "react";

import type { SidebarProjectGroupMember } from "../../sidebarProjectGrouping";
import { olderSettledThreads } from "../../state/threads";
import { ProjectFavicon } from "../ProjectFavicon";
import { Button } from "../ui/button";
import { Popover, PopoverPopup, PopoverTrigger } from "../ui/popover";
import { SharedTooltipTrigger } from "../ui/shared-tooltip";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../ui/table";
import { AGENT_CATEGORIES } from "./agentActivity";
import { ChatStatus, type DashboardChat, useOpenThread } from "./DashboardOverview";
import { ProjectRepositoryStatus } from "./ProjectRepositoryStatus";

const CHART_DAYS = 7;
const EXPAND_DELAY_MS = 600;

export interface DashboardProject {
  readonly key: string;
  readonly project: SidebarProjectGroupMember;
  /** Newest first. */
  readonly threads: readonly EnvironmentThreadShell[];
  /** The chat to show: one that needs the user, else a running one, a new result, or the latest. */
  readonly chat: DashboardChat | null;
  readonly connected: boolean;
  readonly canStart: boolean;
  readonly onPin: (() => void) | null;
  readonly onStart: () => void;
}

function useOlderChats({ project, threads }: DashboardProject) {
  const older = useAtomValue(olderSettledThreads.olderSettledAtom(project.environmentId));
  if (!older) return { missing: 0, exactFrom: 0 };
  // The cut counts even older threads already paged into the sidebar.
  const loaded = threads.filter((thread) =>
    isOlderSettledThreadShell(thread.source, older.beforeMs),
  ).length;
  const missing = Math.max(0, (older.counts.get(project.id) ?? 0) - loaded);
  // Threads the server left out settled before the cut, so only days that start after it are exact.
  return { missing, exactFrom: missing ? older.beforeMs : 0 };
}

function ChatsStarted({ item, now }: { item: DashboardProject; now: number }) {
  const gt = useGT();
  const locale = useLocale();
  const { exactFrom } = useOlderChats(item);
  const today = new Date(now);
  const dayAt = (offset: number) =>
    new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset);
  const days = Array.from({ length: CHART_DAYS }, (_, index) => {
    const start = dayAt(index + 1 - CHART_DAYS);
    const [from, to] = [start.toISOString(), dayAt(index + 2 - CHART_DAYS).toISOString()];
    return {
      start,
      count:
        start.getTime() < exactFrom
          ? null
          : item.threads.filter(({ createdAt }) => createdAt >= from && createdAt < to).length,
    };
  });
  const total = days.reduce((sum, { count }) => sum + (count ?? 0), 0);
  const maximum = Math.max(1, ...days.map(({ count }) => count ?? 0));
  const weekday = new Intl.DateTimeFormat(locale, { weekday: "short" });
  return (
    <figure className="text-xs tabular-nums">
      <figcaption className="mb-1.5 flex justify-between gap-2">
        <span>{gt`Chats started, last 7 days`}</span>
        <span className="text-muted-foreground">
          {days.some(({ count }) => count === null)
            ? gt`At least ${{ count: total }}`
            : gt`${{ count: total }} total`}
        </span>
      </figcaption>
      <div className="flex gap-1">
        {days.map(({ start, count }) => (
          <div
            key={start.getTime()}
            className="min-w-0 flex-1 text-center text-2xs text-muted-foreground"
          >
            <div>{count ?? "–"}</div>
            <div className="flex h-9 items-end overflow-hidden rounded-sm bg-foreground/5">
              <div
                className="w-full bg-primary"
                style={{ height: `${((count ?? 0) / maximum) * 100}%` }}
              />
            </div>
            <div className="truncate">{weekday.format(start)}</div>
          </div>
        ))}
      </div>
    </figure>
  );
}

/** The project's icon, which turns into its pin control under the pointer or keyboard focus. */
function PinnableIcon({
  item: { project, onPin },
  pinned,
  boxed = false,
}: {
  item: DashboardProject;
  pinned: boolean;
  boxed?: boolean;
}) {
  const gt = useGT();
  const box = `relative grid size-9 shrink-0 place-items-center rounded-lg ${boxed ? "bg-foreground/5" : ""}`;
  if (!onPin) {
    return (
      <div className={box}>
        <ProjectFavicon project={project} className="size-5" defer />
      </div>
    );
  }
  const Icon = pinned ? PinOffIcon : PinIcon;
  const label = pinned ? gt`Unpin project` : gt`Pin project`;
  return (
    <SharedTooltipTrigger
      label={label}
      render={
        <button
          type="button"
          aria-label={`${label}: ${project.title}`}
          className={`group/pin cursor-pointer outline-none hover:bg-foreground/15 focus-visible:bg-foreground/15 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring ${box}`}
          onClick={onPin}
        />
      }
    >
      <span className="contents group-hover/pin:hidden group-focus-visible/pin:hidden">
        <ProjectFavicon project={project} className="size-5" defer />
      </span>
      <Icon
        aria-hidden
        className="hidden size-4 group-hover/pin:block group-focus-visible/pin:block"
      />
      {/* Touch has no hover to reveal the control. */}
      <Icon
        aria-hidden
        className="absolute -end-0.5 -bottom-0.5 hidden size-3 text-muted-foreground pointer-coarse:block"
      />
    </SharedTooltipTrigger>
  );
}

function NewChatButton({
  item,
  primary = false,
  onStart,
}: {
  item: DashboardProject;
  primary?: boolean;
  onStart?: () => void;
}) {
  const gt = useGT();
  return (
    <Button
      size="compact"
      variant={primary ? "default" : "outline"}
      disabled={!item.connected || !item.canStart}
      aria-label={gt`New chat in ${{ title: item.project.title }}`}
      onClick={() => {
        onStart?.();
        item.onStart();
      }}
    >
      <PlusIcon />
      {gt({ context: "button that starts a new chat" })`New`}
    </Button>
  );
}

function TileStatus({ item, now }: { item: DashboardProject; now: number }) {
  const gt = useGT();
  const { missing } = useOlderChats(item);
  if (!item.connected) return <span className="text-muted-foreground">{gt`Offline`}</span>;
  if (!item.chat) {
    return (
      <span className="text-muted-foreground">{missing ? gt`Settled chats` : gt`No chats`}</span>
    );
  }
  const category = item.chat.activity?.category;
  if (!category) return <ChatStatus chat={item.chat} now={now} />;
  return (
    <span className={AGENT_CATEGORIES[category].color}>
      {category === "attention"
        ? gt`Needs you`
        : category === "running"
          ? gt`Running`
          : gt`Finished`}
    </span>
  );
}

function ExpandedTile({
  item,
  now,
  onClose,
}: {
  item: DashboardProject;
  now: number;
  onClose: () => void;
}) {
  const gt = useGT();
  const openThread = useOpenThread();
  const { project, chat, connected } = item;
  return (
    // The popup is portaled, so it repeats the Dashboard's accent.
    <div className="w-86 max-w-full space-y-3 p-3.5 [--primary-foreground:white] [--primary:#714bca]">
      <div className="flex items-center gap-2.5">
        <PinnableIcon item={item} pinned boxed />
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold">{project.title}</div>
          <div className="truncate text-xs text-muted-foreground">
            {project.environmentLabel ?? project.workspaceRoot}
          </div>
        </div>
        <NewChatButton item={item} primary onStart={onClose} />
      </div>
      {connected && (
        <ProjectRepositoryStatus
          environmentId={project.environmentId}
          cwd={project.workspaceRoot}
        />
      )}
      {chat && (
        <div className="flex items-center gap-2 rounded-lg bg-foreground/5 py-2 ps-2.5 pe-1.5">
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm">{chat.thread.title}</div>
            <div className="text-xs">
              <ChatStatus chat={chat} now={now} />
            </div>
          </div>
          <Button
            size="xs"
            variant="ghost"
            disabled={!connected}
            aria-label={gt`Resume ${{ title: chat.thread.title }}`}
            onClick={() => openThread(chat.thread)}
          >
            {gt`Resume`}
          </Button>
        </div>
      )}
      {connected && <ChatsStarted item={item} now={now} />}
    </div>
  );
}

/** A pinned project. Resting on it, or opening its name, floats the details over the page. */
export function ProjectTile({ item, now }: { item: DashboardProject; now: number }) {
  const gt = useGT();
  const tile = useRef<HTMLElement>(null);
  const [expanded, setExpanded] = useState(false);
  const { project } = item;
  return (
    <article
      ref={tile}
      className="relative min-w-0 rounded-xl border border-border/60 bg-card p-3 text-card-foreground has-aria-expanded:border-border dark:bg-foreground/5"
    >
      <div className="flex items-center gap-2.5">
        <div className="relative z-1">
          <PinnableIcon item={item} pinned boxed />
        </div>
        <div className="min-w-0 flex-1">
          <Popover open={expanded} onOpenChange={setExpanded}>
            <h3 className="text-sm font-semibold">
              <PopoverTrigger
                openOnHover
                delay={EXPAND_DELAY_MS}
                aria-label={gt`Show details for ${{ title: project.title }}`}
                render={
                  // Stretched over the tile, under its own controls, so any free spot opens it.
                  <button
                    type="button"
                    className="block w-full cursor-pointer truncate text-start outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
                  />
                }
              >
                {project.title}
              </PopoverTrigger>
            </h3>
            <PopoverPopup
              anchor={tile}
              align="start"
              padding="none"
              side="bottom"
              sideOffset={({ anchor }) => -anchor.height}
            >
              <ExpandedTile item={item} now={now} onClose={() => setExpanded(false)} />
            </PopoverPopup>
          </Popover>
          <div className="truncate text-xs text-muted-foreground">
            {project.environmentLabel ?? project.workspaceRoot}
          </div>
        </div>
      </div>
      <div className="mt-2 flex items-center gap-1.5 text-xs font-medium">
        <Clock2Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        <span className="min-w-0 flex-1 truncate">
          <TileStatus item={item} now={now} />
        </span>
        <div className="relative z-1">
          <NewChatButton item={item} />
        </div>
      </div>
    </article>
  );
}

function ProjectTableRow({ item, now }: { item: DashboardProject; now: number }) {
  const gt = useGT();
  const openThread = useOpenThread();
  const { missing } = useOlderChats(item);
  const { project, chat, connected } = item;
  return (
    <TableRow>
      <TableCell>
        <div className="flex items-center gap-1.5">
          <PinnableIcon item={item} pinned={false} />
          <SharedTooltipTrigger
            label={project.workspaceRoot}
            render={<span className="truncate text-sm font-medium" />}
          >
            {project.title}
          </SharedTooltipTrigger>
        </div>
      </TableCell>
      <TableCell>
        <div className="truncate text-muted-foreground">{project.environmentLabel}</div>
      </TableCell>
      <TableCell>
        {connected && (
          <ProjectRepositoryStatus
            environmentId={project.environmentId}
            cwd={project.workspaceRoot}
          />
        )}
      </TableCell>
      <TableCell>
        {chat ? (
          <button
            type="button"
            disabled={!connected}
            aria-label={gt`Resume ${{ title: chat.thread.title }}`}
            className="block max-w-full cursor-pointer truncate rounded-sm text-sm outline-none hover:underline focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:pointer-events-none"
            onClick={() => openThread(chat.thread)}
          >
            {chat.thread.title}
          </button>
        ) : (
          <span className="text-muted-foreground">
            {missing ? gt`Settled chats` : gt`No chats`}
          </span>
        )}
      </TableCell>
      <TableCell>
        <div className="truncate font-medium">
          {!connected ? (
            <span className="text-muted-foreground">{gt`Offline`}</span>
          ) : (
            chat && <ChatStatus chat={chat} now={now} />
          )}
        </div>
      </TableCell>
      <TableCell>
        <div className="flex justify-end">
          <NewChatButton item={item} />
        </div>
      </TableCell>
    </TableRow>
  );
}

export function ProjectTable({ items, now }: { items: readonly DashboardProject[]; now: number }) {
  const gt = useGT();
  return (
    <div className="overflow-hidden rounded-xl border border-border/60 bg-card px-2 text-card-foreground dark:bg-foreground/5">
      <Table className="min-w-4xl table-fixed">
        <colgroup>
          <col className="w-[21%]" />
          <col className="w-[14%]" />
          <col className="w-[27%]" />
          <col />
          <col className="w-[11%]" />
          <col className="w-20" />
        </colgroup>
        <TableHeader>
          <TableRow>
            <TableHead>{gt`Project`}</TableHead>
            <TableHead>{gt`Computer`}</TableHead>
            <TableHead>{gt`Branch`}</TableHead>
            <TableHead>{gt`Latest chat`}</TableHead>
            <TableHead>{gt`Status`}</TableHead>
            <TableHead>
              <span className="sr-only">{gt`New chat`}</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((item) => (
            <ProjectTableRow key={item.key} item={item} now={now} />
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
