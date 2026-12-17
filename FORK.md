# Custom frontend for T3 Code

An unofficial frontend prototype based on [T3 Code v0.1.16](https://github.com/pingdotgg/t3code/releases/tag/v0.1.16). It adds a project dashboard, side-by-side chats, a floating right panel, and a Figma pane.

## Build and try it

Install [Vite+](https://viteplus.dev/guide/) and use [T3 Code desktop v0.1.16](https://github.com/pingdotgg/t3code/releases/tag/v0.1.16) for this snapshot. Vite+ manages the project's Node and package-manager versions.

```sh
git clone --depth 1 --branch my-frontend --single-branch https://github.com/leonardodemurtas/t3code.git t3-custom-frontend
cd t3-custom-frontend
vp i
cd apps/web
vp build
```

In T3 Code, choose **View → Use Custom Frontend…** and select the `apps/web/dist` folder from this checkout. The installed desktop app supplies the server and desktop bridge. Leave `VITE_HTTP_URL` and `VITE_WS_URL` unset. Choose **View → Restore Bundled Frontend** to switch back.

For live edits, run `vp run dev:web` from the repository root and use its **Local** URL in the same picker. Keep the dev server local while trying the prototype. See the [desktop custom frontend guide](https://t3.codes/docs/custom-frontends) for compatibility and setup details.

## What to try

- Open **Dashboard** from the workspace bar or command palette. Switch activity sources to see labeled sample heatmaps. They use generated data and work in both the static build and the dev server.
- Open two chats side by side from a chat header or sidebar, or drag a thread into the split view.
- Open files, terminals, browser tabs, or changes in the floating right panel. Pin or minimize the panel while you work.
- Open a Figma pane beside a chat and paste a link to a file you can access. The pane uses the app's selected browser profile and remembers the file URL on this device. Use a separate profile and a demo file when sharing your screen. Review **Settings → Browser → Agent browser access** before opening work files.

A custom frontend runs with the desktop app's permissions. Load source you trust. See the upstream [license](LICENSE) and [trademark policy](TRADEMARK.md) for redistribution terms.
