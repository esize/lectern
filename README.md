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

## Deploying to Cloudflare Pages

The app is a static site, so Pages only needs to build it and serve the output.

1. In the Cloudflare dashboard, go to **Workers & Pages**, choose **Create**, then **Pages**, then **Connect to Git**, and select this repository.
2. Set the build configuration:

   | Setting | Value |
   | --- | --- |
   | Production branch | `main` |
   | Framework preset | None |
   | Build command | `pnpm --filter @lectern/web build` |
   | Build output directory | `apps/web/dist` |
   | Root directory | (leave empty) |

3. Add these environment variables, for both Production and Preview, so the build uses the same tool versions as the lockfile:

   | Variable | Value |
   | --- | --- |
   | `NODE_VERSION` | `24` |
   | `PNPM_VERSION` | `11.1.2` |

4. Save and deploy. Every push to `main` then deploys to production, and other branches get preview URLs.
5. To use the domain, open the project's **Custom domains** tab, choose **Set up a custom domain** and enter `lectern.site`. If the domain's DNS is already on Cloudflare the record is created for you; otherwise add the CNAME it shows. Repeat for `www.lectern.site` if you want it, and redirect it to the apex with a redirect rule.

To deploy from your machine instead of from Git:

```sh
pnpm --filter @lectern/web build
pnpm dlx wrangler pages deploy apps/web/dist --project-name lectern
```

## Credits

- [minimessage-js](https://www.npmjs.com/package/minimessage-js) parses and renders MiniMessage (Apache-2.0).
- [Minecraft-Font](https://github.com/IdreesInc/Minecraft-Font) by Idrees Hassan (SIL Open Font License).

Lectern is not affiliated with Mojang, Microsoft or PaperMC.

## License

[MIT](LICENSE)
