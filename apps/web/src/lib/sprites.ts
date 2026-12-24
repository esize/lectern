import type { ResourcePacks } from "@lectern/converter"

/** A public mirror of the vanilla assets, pinned to one game version. */
export const TEXTURE_HOST = "https://cdn.jsdelivr.net/gh/InventivetalentDev/minecraft-assets@26.3/assets"

const TICK_MS = 50

/** Atlases whose sprite ids leave out part of the texture path. */
const ATLAS_FOLDERS: Record<string, string> = { gui: "gui/sprites/" }

type Loaded = Omit<ResourcePacks.SpriteRenderInfo, "url">

export function textureUrl(namespace: string, sprite: string, atlas: string | null): string | null {
  if (namespace !== "minecraft") return null
  return `${TEXTURE_HOST}/minecraft/textures/${ATLAS_FOLDERS[atlas ?? ""] ?? ""}${sprite}.png`
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null

/** Reads a texture's `.mcmeta` file. Animated textures are a vertical strip of frames. */
export function readAnimation(meta: unknown, width: number, height: number): ResourcePacks.SpriteAnimation | null {
  const animation = isRecord(meta) ? meta.animation : null
  if (!isRecord(animation)) return null
  const frameWidth = typeof animation.width === "number" ? animation.width : width
  const frameHeight = typeof animation.height === "number" ? animation.height : frameWidth
  const totalRows = Math.floor(height / frameHeight)
  const frameTime = typeof animation.frametime === "number" ? animation.frametime : 1
  const listed = Array.isArray(animation.frames) ? animation.frames : Array.from({ length: totalRows }, (_, row) => row)
  const frames = listed.flatMap((frame: unknown) => {
    if (typeof frame === "number") return [{ row: frame, durationMs: frameTime * TICK_MS }]
    if (!isRecord(frame) || typeof frame.index !== "number") return []
    return [{ row: frame.index, durationMs: (typeof frame.time === "number" ? frame.time : frameTime) * TICK_MS }]
  })
  if (frames.length === 0) return null
  return {
    frameWidth,
    frameHeight,
    totalRows,
    frames,
    durationMs: frames.reduce((sum, frame) => sum + frame.durationMs, 0),
    interpolate: animation.interpolate === true,
  }
}

async function load(url: string): Promise<Loaded> {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`No texture at ${url}`)
  const blob = await response.blob()
  const { width, height } = await createImageBitmap(blob)
  const strip = height > width && height % width === 0
  const meta = strip ? await fetch(`${url}.mcmeta`).then((found) => (found.ok ? found.json() : null), () => null) : null
  return { blob, width, height, animation: readAnimation(meta, width, height) }
}

const cache = new Map<string, Promise<Loaded>>()

function cached(url: string): Promise<Loaded> {
  const pending = cache.get(url) ?? load(url)
  cache.set(url, pending)
  pending.catch(() => cache.delete(url))
  return pending
}

/** Fetches each vanilla texture the first time a `<sprite>` tag needs it. */
export const remoteSprites: ResourcePacks = {
  textures: [],
  atlases: [],
  atlasTextures: () => null,
  sprite(key, atlas = null) {
    const url = textureUrl(key.namespace(), key.value(), atlas?.value() ?? null)
    if (!url) return null
    return {
      key,
      atlas,
      async use<T>(callback: (info: ResourcePacks.SpriteRenderInfo) => T): Promise<Awaited<T>> {
        const loaded = await cached(url)
        const objectUrl = URL.createObjectURL(loaded.blob)
        try {
          return await callback({ ...loaded, url: objectUrl })
        } finally {
          URL.revokeObjectURL(objectUrl)
        }
      },
    }
  },
}
