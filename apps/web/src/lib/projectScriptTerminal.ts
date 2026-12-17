import { terminalNumber } from "@t3tools/shared/terminalLabels";

/**
 * Project actions reuse only an idle terminal (the active one first). Setup and settle script shells are excluded:
 * their environment differs, so reopening one restarts it and clears the script's output.
 */
export function findReusableProjectScriptTerminal(input: {
  readonly terminalIds: ReadonlyArray<string>;
  /** The terminal the panel shows, or null while it shows something else. */
  readonly activeTerminalId: string | null;
  readonly runningTerminalIds: ReadonlyArray<string>;
  /** A pending close would end the script's shell once the reopen runs. */
  readonly closingTerminalIds: ReadonlyArray<string>;
}): string | null {
  const idleTerminalIds = input.terminalIds.filter(
    (terminalId) =>
      terminalNumber(terminalId) !== undefined &&
      !input.runningTerminalIds.includes(terminalId) &&
      !input.closingTerminalIds.includes(terminalId),
  );
  if (input.activeTerminalId !== null && idleTerminalIds.includes(input.activeTerminalId))
    return input.activeTerminalId;
  return idleTerminalIds[0] ?? null;
}
