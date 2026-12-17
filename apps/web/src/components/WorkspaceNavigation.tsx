import { useNavigate } from "@tanstack/react-router";
import { useGT } from "gt-react";
import { PanelsTopLeftIcon } from "lucide-react";
import type { ReactNode } from "react";
import { isElectron } from "../env";
import { workspaceAreaProps } from "../lib/workspaceFocus";
import { ProjectLauncherControl } from "./chat/ProjectLauncherControl";
import { getLastChatHref } from "./sidebar/mainAppLocation";
import { Button } from "./ui/button";
import { Menu, MenuItem, MenuPopup, MenuTrigger } from "./ui/menu";
import { SidebarInset } from "./ui/sidebar";
import { WorkspacePageHeader } from "./WorkspacePageHeader";

type WorkspaceView = "chat" | "dashboard" | "agents";

function WorkspaceNavigation({ current }: { current: WorkspaceView }) {
  const gt = useGT();
  const navigate = useNavigate();
  const destinations = [
    { id: "chat", label: gt`Chat`, open: () => navigate({ href: getLastChatHref() }) },
    { id: "dashboard", label: gt`Dashboard`, open: () => navigate({ to: "/dashboard" }) },
    { id: "agents", label: gt`Agents`, open: () => navigate({ to: "/agents" }) },
    { id: "usage", label: gt`Usage`, open: () => navigate({ to: "/usage" }) },
  ];
  const label = gt`Workspace navigation`;
  return (
    <nav aria-label={label} className="shrink-0 [-webkit-app-region:no-drag]">
      <div className="hidden gap-0.5 rounded-lg bg-muted/60 p-0.5 @min-[28rem]/workspace-nav:flex">
        {destinations.map(({ id, label, open }) => (
          <Button
            key={id}
            size="xs"
            variant={id === current ? "outline" : "ghost-muted"}
            aria-current={id === current ? "page" : undefined}
            onClick={() => {
              if (id !== current) void open();
            }}
          >
            {label}
          </Button>
        ))}
      </div>
      <div className="@min-[28rem]/workspace-nav:hidden">
        <Menu>
          <MenuTrigger render={<Button size="icon-sm" variant="ghost" aria-label={label} />}>
            <PanelsTopLeftIcon />
          </MenuTrigger>
          <MenuPopup>
            {destinations.map(({ id, label, open }) => (
              <MenuItem key={id} disabled={id === current} onClick={() => void open()}>
                {label}
              </MenuItem>
            ))}
          </MenuPopup>
        </Menu>
      </div>
    </nav>
  );
}

/** The app's own row, the same on every page. What belongs to one chat goes in the chat's header. */
export function WorkspaceBar({ current }: { current: WorkspaceView }) {
  return (
    <WorkspacePageHeader
      electron={isElectron}
      className="@container/workspace-nav grid grid-cols-[1fr_auto_1fr] border-b border-border"
    >
      <span />
      <WorkspaceNavigation current={current} />
      <div className="flex justify-end">
        <ProjectLauncherControl />
      </div>
    </WorkspacePageHeader>
  );
}

export function WorkspaceOverview({
  current,
  children,
}: {
  current: Exclude<WorkspaceView, "chat">;
  children: ReactNode;
}) {
  return (
    <SidebarInset {...workspaceAreaProps(current, 1)} className="h-dvh min-h-0 overflow-hidden">
      <WorkspaceBar current={current} />
      {children}
    </SidebarInset>
  );
}
