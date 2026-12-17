import { scopeProjectRef } from "@t3tools/client-runtime/environment";
import { LayoutGridIcon } from "lucide-react";
import { useGT } from "gt-react";
import { memo, useState } from "react";

import { useNewThreadHandler } from "../../hooks/useHandleNewThread";
import { useProjects, useVisibleThreadShells } from "../../state/entities";
import { useEnvironments } from "../../state/environments";
import { ProjectFavicon } from "../ProjectFavicon";
import { Button } from "../ui/button";
import { Popover, PopoverPopup, PopoverTrigger } from "../ui/popover";
import { SharedTooltipTrigger } from "../ui/shared-tooltip";
import { sortScopedProjectsForSidebar } from "../Sidebar.logic";

export const ProjectLauncherControl = memo(function ProjectLauncherControl() {
  const gt = useGT();
  const [open, setOpen] = useState(false);
  const projects = useProjects();
  const threads = useVisibleThreadShells();
  const handleNewThread = useNewThreadHandler();
  const { environments } = useEnvironments();
  const environmentLabels = new Map(environments.map((env) => [env.environmentId, env.label]));

  const sorted = open
    ? sortScopedProjectsForSidebar(
        projects.filter((project) => project.archivedAt == null),
        threads,
        "updated_at",
      )
    : [];

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <SharedTooltipTrigger
        render={<span className="flex shrink-0" />}
        label={gt`Start a thread in a project`}
        side="bottom"
      >
        <PopoverTrigger
          render={
            <Button
              className="shrink-0 [-webkit-app-region:no-drag]"
              variant="ghost"
              size="icon-sm"
              aria-label={gt`Start a thread in a project`}
            />
          }
        >
          <LayoutGridIcon className="size-4" />
        </PopoverTrigger>
      </SharedTooltipTrigger>
      <PopoverPopup align="end" width="md" padding="compact">
        <ul className="flex max-h-96 flex-col overflow-y-auto">
          {sorted.map((project) => (
            <li key={`${project.environmentId}:${project.id}`}>
              <Button
                className="w-full justify-start"
                variant="ghost"
                onClick={() => {
                  setOpen(false);
                  void handleNewThread(scopeProjectRef(project.environmentId, project.id));
                }}
              >
                <ProjectFavicon project={project} className="size-4" />
                <span className="truncate">{project.title}</span>
                <span className="ml-auto shrink-0 text-muted-foreground text-xs">
                  {environmentLabels.get(project.environmentId)}
                </span>
              </Button>
            </li>
          ))}
        </ul>
      </PopoverPopup>
    </Popover>
  );
});
