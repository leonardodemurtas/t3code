import { describe, expect, it } from "vite-plus/test";

import { findReusableProjectScriptTerminal } from "./projectScriptTerminal";

describe("findReusableProjectScriptTerminal", () => {
  it.each([
    {
      name: "reuses the active idle terminal",
      terminalIds: ["term-1", "term-2"],
      activeTerminalId: "term-2",
      runningTerminalIds: [],
      expected: "term-2",
    },
    {
      name: "falls back to another idle terminal when the active one is busy",
      terminalIds: ["term-1", "term-2"],
      activeTerminalId: "term-1",
      runningTerminalIds: ["term-1"],
      expected: "term-2",
    },
    {
      name: "finds nothing when every terminal is busy",
      terminalIds: ["term-1"],
      activeTerminalId: "term-1",
      runningTerminalIds: ["term-1"],
      expected: null,
    },
    {
      name: "skips an idle terminal whose close is still pending",
      terminalIds: ["term-1"],
      activeTerminalId: "term-1",
      runningTerminalIds: [],
      closingTerminalIds: ["term-1"],
      expected: null,
    },
    {
      name: "leaves a finished worktree setup shell alone: reopening it restarts the shell and clears its output",
      terminalIds: ["setup-prepare-demo"],
      activeTerminalId: "setup-prepare-demo",
      runningTerminalIds: [],
      expected: null,
    },
    {
      name: "leaves a settle script's shell alone",
      terminalIds: ["settle-cleanup-1a2b3c4d", "term-2"],
      activeTerminalId: "settle-cleanup-1a2b3c4d",
      runningTerminalIds: [],
      expected: "term-2",
    },
  ])("$name", ({ closingTerminalIds = [], expected, ...input }) => {
    expect(
      findReusableProjectScriptTerminal({
        ...input,
        closingTerminalIds,
      }),
    ).toBe(expected);
  });
});
