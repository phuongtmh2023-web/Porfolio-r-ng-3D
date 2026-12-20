type Context = CanvasRenderingContext2D
type Point = readonly [number, number]

const skies: readonly Point[][] = [
  [[190, 145], [300, 138], [396, 139], [540, 193], [680, 251], [860, 280], [988, 205], [1090, 116], [1190, 113]],
  [[0, 250], [70, 179], [140, 174], [199, 140], [283, 130], [355, 122], [430, 61], [560, 89], [686, 67], [775, 17], [902, 60], [968, 0], [1280, 0]],
  [[145, 205], [221, 260], [337, 306], [451, 261], [520, 257], [658, 213], [774, 205], [872, 138], [1001, 128], [1120, 117], [1280, 63]],
  [[0, 354], [150, 290], [280, 229], [426, 132], [555, 153], [693, 197], [861, 224], [997, 235], [1150, 195], [1280, 161]],
  [[183, 290], [334, 333], [472, 339], [608, 329], [715, 272], [795, 232], [856, 168], [891, 60], [924, 166], [1060, 164], [1280, 124]],
]

const storm = {x: 870, y: 9, width: 245, height: 250}
const beacon = {x: 460, y: 62, width: 426, height: 194}
const clamp = (x: number) => Math.max(0, Math.min(1, x))
const mix = (a: number, b: number, x: number) => a + (b - a) * x
function smooth(a: number, b: number, x: number) {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}

// Cache the feathered mattes and the clean plates. Per frame only composite them.
type PreparedSky = {clouds: HTMLCanvasElement; repair?: HTMLCanvasElement}
const prepared = new WeakMap<HTMLImageElement, PreparedSky>()

function surface(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return {canvas, ctx: canvas.getContext('2d', {willReadFrequently: true})!}
}

function cleanLight(plate: HTMLImageElement, world: number) {
  const box = world === 3 ? storm : beacon
  const {canvas, ctx} = surface(box.width, box.height)
  ctx.drawImage(plate, box.x, box.y, box.width, box.height, 0, 0, box.width, box.height)
  const patch = ctx.getImageData(0, 0, box.width, box.height)
  const original = new Uint8ClampedArray(patch.data)
  const {width, height, data} = patch

  for (let row = 0; row < height; row++) {
    const y = box.y + row
    for (let col = 0; col < width; col++) {
      const x = box.x + col
      const p = 4 * (row * width + col)
      const r = original[p], g = original[p + 1], b = original[p + 2]
      const edge = smooth(0, 18, row) * smooth(0, 13, height - row) * smooth(0, 24, col)
      if (world === 3) {
        const center = y < 145 ? 1060 - .44 * y : 996 - .25 * (y - 145)
        const distance = Math.abs(x - center)
        const influence = edge * smooth(0, 24, width - col) * (1 - smooth(29, 79, distance))
        if (influence === 0) continue
        // Sample the darker values beside the narrow bright branches on the
        // same cloud bank. Preserve the larger texture around the flash.
        const left = 4 * (row * width + Math.max(0, col - 13))
        const right = 4 * (row * width + Math.min(width - 1, col + 13))
        const neighbor = original[left + 1] < original[right + 1] ? left : right
        const filament = smooth(5, 32, g - original[neighbor + 1])
        const glow = .17 * Math.exp(-((distance / 45) ** 2))
        for (let c = 0; c < 3; c++) {
          const background = Math.min(original[p + c], original[neighbor + c] + 2)
          data[p + c] = mix(original[p + c], background, influence * filament) * (1 - influence * glow)
        }
      } else {
        const distance = 893 - x
        const spread = 12 + .46 * distance
        const reach = smooth(6, 28, distance)
        const mask = edge * reach * smooth(0, 14, y - 75) * smooth(0, 32, 105 + spread - y)
        const spill = Math.max(0, r - .48 * b)
        data[p] = r - mask * spill
        data[p + 1] = g - mask * Math.min(.92 * spill, Math.max(0, g - .65 * b))
        data[p + 2] = b - mask * spill * .33
      }
    }
  }
  ctx.putImageData(patch, 0, 0)
  return canvas
}

function prepareSky(plate: HTMLImageElement, world: number): PreparedSky {
  const {canvas, ctx} = surface(640, 200)
  ctx.drawImage(plate, 0, 0, 1280, 400, 0, 0, 640, 200)
  const repair = world >= 3 ? cleanLight(plate, world) : undefined
  if (repair) {
    const box = world === 3 ? storm : beacon
    ctx.drawImage(repair, box.x / 2, box.y / 2, box.width / 2, box.height / 2)
  }
  const matte = ctx.getImageData(0, 0, canvas.width, canvas.height)
  const ridge = skies[world]
  for (let col = 0, segment = 1; col < canvas.width; col++) {
    const x = col * 2
    while (segment < ridge.length - 1 && x > ridge[segment][0]) segment++
    const [a, b] = [ridge[segment - 1], ridge[segment]]
    const bottom = mix(a[1], b[1], clamp((x - a[0]) / (b[0] - a[0])))
    const left = smooth(ridge[0][0], ridge[0][0] + 50, x)
    for (let row = 0; row < canvas.height; row++) {
      const y = 2 * row
      const altitude = smooth(18, 96, bottom - y)
      const moon = world === 4 ? smooth(43, 81, Math.hypot(x - 342, y - 114)) : 1
      matte.data[4 * (row * canvas.width + col) + 3] = 255 * left * altitude * moon
    }
  }
  ctx.putImageData(matte, 0, 0)
  return {clouds: canvas, repair}
}

export function stormFlash(time: number) {
  const slot = Math.floor(time / 15)
  const start = 4.1 + 3.8 * (.5 + .5 * Math.sin(slot * 8.741 + 3))
  const age = time % 15 - start
  if (age < 0 || age > .80) return 0
  const first = Math.exp(-((age / .081) ** 2))
  const echo = .47 * Math.exp(-(((age - .20) / .082) ** 2))
  return Math.max(first, echo)
}

export function drawSky(g: Context, plate: HTMLImageElement, world: number, time: number, wind: number, flash: number) {
  let sky = prepared.get(plate)
  if (!sky) {
    sky = prepareSky(plate, world)
    prepared.set(plate, sky)
  }

  g.save()
  if (sky.repair) {
    const box = world === 3 ? storm : beacon
    g.drawImage(sky.repair, box.x, box.y)
  }
  const dx = 20 * Math.sin(time * .069 + world) + 9 * Math.sin(time * .127) + 4 * wind
  const dy = 6 * Math.sin(time * .084 + .6 * world)
  g.globalAlpha = .83
  g.drawImage(sky.clouds, -28 + dx, -17 + dy, 1336, 421)
  if (world === 3 && flash > .01) {
    g.globalAlpha = flash
    g.drawImage(plate, storm.x, storm.y, storm.width, storm.height, storm.x, storm.y, storm.width, storm.height)
  }
  g.restore()
}
