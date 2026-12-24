# Lectern

Convert legacy Minecraft chat formatting to [MiniMessage](https://docs.papermc.io/adventure/minimessage/), then edit and preview it in the browser.

**[lectern.site](https://lectern.site)**

Everything runs locally in your browser. There are no accounts, no backend and no analytics, and the site keeps working offline after the first visit.

## Features

- **Convert on paste.** Paste legacy formatting or a JSON component into the editor and it becomes MiniMessage. Undo, or the toast's "Keep original" button, brings the pasted text back.
  - Legacy: `&` and `§` codes, `&#RRGGBB`, `&x&R&R&G&G&B&B`, `{#RRGGBB}` and `<#RRGGBB>`.
  - JSON components in both the pre-1.21.5 and modern dialects, and SNBT components.
- **Editor** with syntax highlighting, tag autocomplete, warnings for unknown or unclosed tags, and a toolbar for colours, gradients, decorations, click and hover events.
- **Preview** as chat, item lore or a server list MOTD, in the Minecraft font, with hover tooltips. Click actions are shown in a toast and never run.
- **Placeholders.** `%placeholder%` and `{0}` tokens pass through conversion untouched. Give `<name>` or `%name%` placeholders sample values to see them in the preview.
- **Document library** saved in your browser, with folders, drag and drop, and export or import of the whole library as a JSON file.
- **Share links** that carry the document in the URL, so nothing is uploaded.
- **Export** as MiniMessage, JSON components (either dialect) or YAML.

## External requests

The preview fetches two kinds of images from other hosts, and only when a document uses them:

- `<head>` tags load player skins from a Mojang skin mirror and `textures.minecraft.net`.
- `<sprite>` tags load single textures from a [minecraft-assets](https://github.com/InventivetalentDev/minecraft-assets) mirror on jsDelivr.

Both are cached by the service worker, and the preview falls back gracefully when they cannot be reached.

## Development

Developed with Node 24 and pnpm 11.

```sh
pnpm install
pnpm --filter @lectern/web dev
```

```sh
pnpm typecheck
pnpm test
pnpm lint
```

The repo is a pnpm workspace:

- `packages/converter` holds the conversion, tokenising and diagnostics code. It has no React or DOM dependencies.
- `apps/web` is the Vite, React and Tailwind app.

## Deploying to Cloudflare

The app is a static site, served as a Cloudflare Worker with static assets. `wrangler.jsonc` at the repo root tells Wrangler to upload `apps/web/dist`.

1. In the Cloudflare dashboard, go to **Workers & Pages**, choose **Create**, then **Import a repository**, and select this repository.
2. Name the project `lectern`, matching `name` in `wrangler.jsonc`, and set the build configuration:

   | Setting | Value |
   | --- | --- |
   | Build command | `pnpm --filter @lectern/web build` |
   | Deploy command | `npx wrangler deploy` |
   | Root directory | (leave empty) |

3. Save and deploy. Every push to `main` then deploys to production.
4. To use the domain, open the Worker's **Settings**, then **Domains & Routes**, choose **Add**, then **Custom domain**, and enter `lectern.site`. The domain's DNS must be on Cloudflare; the record is created for you.

To deploy from your machine instead of from Git:

```sh
pnpm --filter @lectern/web build
pnpm dlx wrangler deploy
```

## Credits

- [minimessage-js](https://www.npmjs.com/package/minimessage-js) parses and renders MiniMessage (Apache-2.0).
- [Minecraft-Font](https://github.com/IdreesInc/Minecraft-Font) by Idrees Hassan (SIL Open Font License).

Lectern is not affiliated with Mojang, Microsoft or PaperMC.

## License

[MIT](LICENSE)
