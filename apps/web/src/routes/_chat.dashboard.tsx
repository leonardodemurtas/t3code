import { createFileRoute } from "@tanstack/react-router";
import { ProjectDashboard } from "../components/ProjectDashboard";
import { WorkspaceOverview } from "../components/WorkspaceNavigation";

export const Route = createFileRoute("/_chat/dashboard")({
  component: function ProjectDashboardPage() {
    return (
      <WorkspaceOverview current="dashboard">
        <ProjectDashboard />
      </WorkspaceOverview>
    );
  },
});
