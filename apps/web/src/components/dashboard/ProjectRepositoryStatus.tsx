import { thrownErrorMessage } from "@t3tools/client-runtime/errors";
import {
  isAtomCommandInterrupted,
  squashAtomCommandFailure,
} from "@t3tools/client-runtime/state/runtime";
import type { EnvironmentId } from "@t3tools/contracts";
import { part, plural, useGT, useMessages } from "gt-react";
import { ArrowDownIcon, GitBranchIcon } from "lucide-react";

import { useEnvironmentQueryData } from "../../state/query";
import { useSourceControlActionRunning, useVcsPullAction } from "../../state/sourceControlActions";
import { vcsEnvironment } from "../../state/vcs";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { toastManager } from "../ui/toast";

const REPOSITORY_ACTIONS = ["runStackedAction", "pull", "publishRepository"] as const;

/** A project checkout's branch and whatever is out of sync. Draws nothing outside a git repository. */
export function ProjectRepositoryStatus({
  environmentId,
  cwd,
}: {
  environmentId: EnvironmentId;
  cwd: string;
}) {
  const gt = useGT();
  const m = useMessages();
  const scope = { environmentId, cwd };
  const status = useEnvironmentQueryData(vcsEnvironment.status({ environmentId, input: { cwd } }));
  const pull = useVcsPullAction(scope);
  const busy = useSourceControlActionRunning(scope, REPOSITORY_ACTIONS);
  if (!status?.isRepo) return null;

  const changed = status.workingTree.fileCount ?? status.workingTree.files.length;
  const { aheadCount: ahead, behindCount: behind, pr } = status;

  const runPull = async () => {
    const result = await pull.run();
    if (result._tag === "Success") {
      const ref = result.value.refName;
      toastManager.add({
        type: "success",
        title: result.value.status === "pulled" ? gt`Pulled` : gt`Already up to date`,
        description: ref,
      });
      return;
    }
    if (isAtomCommandInterrupted(result)) return;
    toastManager.add({
      type: "error",
      title: gt`Pull failed`,
      description: thrownErrorMessage(squashAtomCommandFailure(result), m) ?? undefined,
    });
  };

  return (
    <div className="flex min-h-6 flex-wrap items-center gap-1.5 text-xs">
      <span className="flex min-w-0 items-center gap-1 text-muted-foreground">
        <GitBranchIcon className="size-3.5 shrink-0" aria-hidden />
        <span className="truncate">{status.refName ?? gt`Detached HEAD`}</span>
      </span>
      {behind > 0 &&
        (pull.isAllowed ? (
          <Button
            size="micro"
            variant="warning-outline"
            disabled={busy}
            aria-label={gt`Pull ${plural({ count: behind }, { one: part`${{ count: behind }} commit`, other: part`${{ count: behind }} commits` })}`}
            onClick={() => void runPull()}
          >
            <ArrowDownIcon />
            {pull.isPending ? gt`Pulling…` : gt`Pull`} {behind}
          </Button>
        ) : (
          <Badge variant="warning">{gt`Behind ${{ count: behind }}`}</Badge>
        ))}
      {ahead > 0 && <Badge variant="info">{gt`Ahead ${{ count: ahead }}`}</Badge>}
      {changed > 0 && <Badge variant="secondary">{gt`${{ count: changed }} uncommitted`}</Badge>}
      {pr?.state === "open" && (
        <Badge variant="outline" render={<a href={pr.url} target="_blank" rel="noreferrer" />}>
          {gt`PR #${{ number: String(pr.number) }}`}
        </Badge>
      )}
    </div>
  );
}
