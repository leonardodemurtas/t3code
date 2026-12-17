import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { resolveStorage } from "./lib/storage";

const FIGMA_LINK =
  /https:\/\/(?:www\.)?figma\.com\/(?:design|file|board|slides|proto|make|site|buzz)\/[A-Za-z0-9]+[^\s)\]<>"'`]*/g;

/** The Figma files linked in a text, last mentioned first, each with its latest link. */
export function figmaLinksIn(text: string): string[] {
  const byFile = new Map<string, string>();
  for (const [link] of text.matchAll(FIGMA_LINK)) {
    const url = link.replace(/[.,;:!?]+$/, "");
    const key = figmaFileKey(url);
    if (key === null) continue;
    byFile.delete(key);
    byFile.set(key, url);
  }
  return [...byFile.values()].toReversed();
}

/** Null when the link names no Figma file. */
export function figmaFileKey(url: string): string | null {
  const [link] = url.trim().match(FIGMA_LINK) ?? [];
  return link && url.trim().startsWith(link)
    ? (new URL(link).pathname.split("/")[2] ?? null)
    : null;
}

/** The file's name as its link spells it. */
export function figmaFileName(url: string): string {
  const slug = new URL(url).pathname.split("/")[3];
  // oxlint-disable-next-line t3code/no-untranslated-copy -- product name
  return slug ? decodeURIComponent(slug).replaceAll("-", " ") : "Figma";
}

/** The place last visited in each project's Figma file, so it opens where the user left it. */
export const useFigmaFilesStore = create<{
  readonly lastUrlByProject: Readonly<Record<string, string>>;
  readonly remember: (projectKey: string, url: string) => void;
}>()(
  persist(
    (set) => ({
      lastUrlByProject: {},
      remember: (projectKey, url) =>
        set((state) =>
          state.lastUrlByProject[projectKey] === url
            ? state
            : { lastUrlByProject: { ...state.lastUrlByProject, [projectKey]: url } },
        ),
    }),
    {
      name: "t3code:figma-files:v1",
      storage: createJSONStorage(() =>
        resolveStorage(typeof window === "undefined" ? undefined : window.localStorage),
      ),
      partialize: ({ lastUrlByProject }) => ({ lastUrlByProject }),
    },
  ),
);
