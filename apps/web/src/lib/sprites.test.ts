import { expect, test } from "vitest"

import { TEXTURE_HOST, readAnimation, textureUrl } from "./sprites"

test("block and item sprites map straight to a texture path", () => {
  expect(textureUrl("minecraft", "block/stone", null)).toBe(`${TEXTURE_HOST}/minecraft/textures/block/stone.png`)
  expect(textureUrl("minecraft", "item/diamond", "items")).toBe(`${TEXTURE_HOST}/minecraft/textures/item/diamond.png`)
})

test("gui sprites live in their own folder", () => {
  expect(textureUrl("minecraft", "hud/heart/full", "gui")).toBe(
    `${TEXTURE_HOST}/minecraft/textures/gui/sprites/hud/heart/full.png`
  )
})

test("other namespaces have no vanilla texture", () => {
  expect(textureUrl("myserver", "icons/coin", null)).toBeNull()
})

test("a texture without animation data is static", () => {
  expect(readAnimation(null, 16, 16)).toBeNull()
  expect(readAnimation({}, 16, 16)).toBeNull()
})

test("default animation plays each row in order", () => {
  expect(readAnimation({ animation: { frametime: 2 } }, 16, 48)).toEqual({
    frameWidth: 16,
    frameHeight: 16,
    totalRows: 3,
    frames: [0, 1, 2].map((row) => ({ row, durationMs: 100 })),
    durationMs: 300,
    interpolate: false,
  })
})

test("listed frames may set their own time", () => {
  const animation = readAnimation({ animation: { interpolate: true, frames: [1, { index: 0, time: 4 }] } }, 16, 32)
  expect(animation?.frames).toEqual([
    { row: 1, durationMs: 50 },
    { row: 0, durationMs: 200 },
  ])
  expect(animation?.interpolate).toBe(true)
})
