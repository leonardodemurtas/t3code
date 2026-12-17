import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import { EnvironmentId, ThreadId } from "@t3tools/contracts";
import { expect, it } from "vite-plus/test";

import { followRoute, placeBeside, withoutPane, type SplitPanes } from "./splitPanes";

const chat = (id: string) => ({
  kind: "server" as const,
  threadRef: scopeThreadRef(EnvironmentId.make("local"), ThreadId.make(id)),
});
const solo: SplitPanes = { panes: [{ id: "1", target: chat("a") }], activeId: "1" };
const shown = (state: SplitPanes) =>
  state.panes.map(
    ({ id, target }) =>
      `${target?.kind === "server" ? target.threadRef.threadId : "picker"}${id === state.activeId ? "*" : ""}`,
  );

it("keeps the inactive chat in place while the active pane follows the route", () => {
  const split = placeBeside(solo, chat("b"), "right", "2");
  expect(shown(split)).toEqual(["a", "b*"]);
  expect(shown(followRoute(split, chat("c")))).toEqual(["a", "c*"]);
  expect(shown(followRoute(split, chat("a")))).toEqual(["a*", "b"]);
});

it("never shows one chat twice", () => {
  const split = placeBeside(solo, chat("b"), "left", "2");
  expect(shown(split)).toEqual(["b*", "a"]);
  expect(shown(placeBeside(split, chat("a"), "left", "3"))).toEqual(["b", "a*"]);
});

it("fills the picker with the next chat opened, and drops it when its pane closes", () => {
  const picking = placeBeside(solo, null, "right", "2");
  expect(shown(picking)).toEqual(["a*", "picker"]);
  expect(shown(followRoute(picking, chat("b")))).toEqual(["a", "b*"]);
  expect(shown(withoutPane(picking, "2"))).toEqual(["a*"]);
});
