import { expect, it } from "vite-plus/test";

import { figmaFileKey, figmaFileName, figmaLinksIn } from "./figmaFiles";

it("finds each linked file once, with its latest link first", () => {
  const text = `Update [this](https://www.figma.com/design/AAA111/My-App?node-id=1-2&t=x), then
    https://figma.com/board/BBB222/Notes. And https://www.figma.com/design/AAA111/My-App?node-id=41-5742.`;
  expect(figmaLinksIn(text)).toEqual([
    "https://www.figma.com/design/AAA111/My-App?node-id=41-5742",
    "https://figma.com/board/BBB222/Notes",
  ]);
});

it("accepts only links to Figma files", () => {
  expect(figmaFileKey(" https://www.figma.com/design/AAA111/My-App ")).toBe("AAA111");
  expect(figmaFileKey("https://www.figma.com/files/recent")).toBeNull();
  expect(figmaFileKey("https://evil.example/?https://www.figma.com/design/AAA111/x")).toBeNull();
  expect(figmaFileName("https://www.figma.com/design/AAA111/My-App?node-id=1")).toBe("My App");
});
