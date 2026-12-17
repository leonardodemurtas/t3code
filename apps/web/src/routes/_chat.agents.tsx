import { createFileRoute } from "@tanstack/react-router";
import { AgentMonitor } from "../components/AgentMonitor";
import { WorkspaceOverview } from "../components/WorkspaceNavigation";

export const Route = createFileRoute("/_chat/agents")({
  component: function AgentMonitorPage() {
    return (
      <WorkspaceOverview current="agents">
        <AgentMonitor />
      </WorkspaceOverview>
    );
  },
});
