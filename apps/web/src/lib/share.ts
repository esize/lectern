export interface SharedDocument {
  title: string
  source: string
}

const PARAM = "doc"

async function pipe(bytes: Uint8Array<ArrayBuffer>, transform: GenericTransformStream): Promise<Uint8Array<ArrayBuffer>> {
  const stream = new Blob([bytes]).stream().pipeThrough(transform)
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = ""
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "")
}

function fromBase64Url(text: string): Uint8Array<ArrayBuffer> {
  const binary = atob(text.replaceAll("-", "+").replaceAll("_", "/"))
  return Uint8Array.from(binary, (char) => char.charCodeAt(0))
}

export async function encodeShare(document: SharedDocument): Promise<string> {
  const json = JSON.stringify({ title: document.title, source: document.source })
  const compressed = await pipe(new TextEncoder().encode(json), new CompressionStream("deflate-raw"))
  return toBase64Url(compressed)
}

export async function decodeShare(encoded: string): Promise<SharedDocument> {
  const bytes = await pipe(fromBase64Url(encoded), new DecompressionStream("deflate-raw"))
  const parsed: unknown = JSON.parse(new TextDecoder().decode(bytes))
  if (typeof parsed !== "object" || parsed === null) throw new Error("Not a shared document")
  const { title, source } = parsed as Record<string, unknown>
  if (typeof title !== "string" || typeof source !== "string") throw new Error("Not a shared document")
  return { title, source }
}

export async function shareUrl(document: SharedDocument, base: string): Promise<string> {
  return `${base}#${PARAM}=${await encodeShare(document)}`
}

export function readShareParam(hash: string): string | null {
  return new URLSearchParams(hash.replace(/^#/, "")).get(PARAM)
}
