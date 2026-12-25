// In-browser analysis of a histopathology image with the BreakHis-trained model (ONNX, run by onnxruntime-web).
// Nothing leaves the device: the image is read into a canvas, cut into five crops and scored locally.

import type { InferenceSession, Tensor } from 'onnxruntime-web'

export const TYPES = [
  { key: 'adenosis', name: 'Adenosis', malignant: false },
  { key: 'fibroadenoma', name: 'Fibroadenoma', malignant: false },
  { key: 'phyllodes_tumor', name: 'Phyllodes tumour', malignant: false },
  { key: 'tubular_adenoma', name: 'Tubular adenoma', malignant: false },
  { key: 'ductal_carcinoma', name: 'Ductal carcinoma', malignant: true },
  { key: 'lobular_carcinoma', name: 'Lobular carcinoma', malignant: true },
  { key: 'mucinous_carcinoma', name: 'Mucinous carcinoma', malignant: true },
  { key: 'papillary_carcinoma', name: 'Papillary carcinoma', malignant: true },
] as const

let SIZE = 224 // replaced by the model's own input size from /model/preprocess.json
const SCALE = 1.25 // the image is resized so its short side is SIZE * SCALE before cropping, as in training
const MEAN = [0.485, 0.456, 0.406]
const STD = [0.229, 0.224, 0.225]

export interface ColourStats { names: string[]; mean: number[]; std: number[]; threshold: number }

export interface Analysis {
  probs: number[]            // mean over crops, one per type
  probMalignant: number
  top: number                // index of the most likely type
  crops: { box: [number, number, number, number]; probMalignant: number }[] // boxes in the resized image's pixels
  heat: ImageData            // heat map of the evidence for the verdict, sized to the resized image
  width: number; height: number
  stainScore: number         // how far the colours are from the training slides (z-score distance)
  guardScore: number         // probability that this is not a microscope slide
  looksLikeSlide: boolean    // false: not a microscope slide, so no verdict may be shown
  ms: number
}

let session: Promise<InferenceSession> | null = null
interface Guard { dim: number; bias: number; threshold: number; mu: Float32Array; sd: Float32Array; w: Float32Array }
let guard: Guard | null = null

async function loadGuard(): Promise<Guard> {
  const [meta, bin] = await Promise.all([
    fetch('/model/guard.json').then(r => r.json()),
    fetch('/model/guard.bin').then(r => r.arrayBuffer()),
  ])
  const all = new Float32Array(bin)
  const d = meta.dim
  return { ...meta, mu: all.subarray(0, d), sd: all.subarray(d, 2 * d), w: all.subarray(2 * d, 3 * d) }
}

/** Probability that the image is not a microscope slide; must match training/guard.py. */
function guardScore(g: Guard, f: Float32Array) {
  let z = g.bias
  for (let i = 0; i < g.dim; i++) z += ((f[i] - g.mu[i]) / g.sd[i]) * g.w[i]
  return 1 / (1 + Math.exp(-z))
}

let ortModule: typeof import('onnxruntime-web') | null = null

export interface LoadProgress { loaded: number; total: number }
const progressListeners = new Set<(p: LoadProgress) => void>()
/** Subscribe to model download progress (bytes). Returns an unsubscribe function. */
export function onModelProgress(cb: (p: LoadProgress) => void) { progressListeners.add(cb); return () => { progressListeners.delete(cb) } }

async function fetchModel(url: string): Promise<Uint8Array> {
  const res = await fetch(url)
  if (!res.ok || !res.body) throw new Error('model download failed')
  const total = Number(res.headers.get('content-length')) || 8_100_000
  const reader = res.body.getReader()
  const parts: Uint8Array[] = []
  let loaded = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    parts.push(value); loaded += value.length
    progressListeners.forEach(f => f({ loaded, total }))
  }
  const buf = new Uint8Array(loaded)
  let o = 0
  for (const p of parts) { buf.set(p, o); o += p.length }
  return buf
}

/** Starts downloading the runtime and the model. Safe to call more than once. */
export function warmUp(): Promise<InferenceSession> {
  if (!session) {
    session = (async () => {
      const ort = await import('onnxruntime-web/wasm')
      ortModule = ort as unknown as typeof import('onnxruntime-web')
      ort.env.wasm.wasmPaths = '/ort/'
      ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 2) : 1
      const pre = await fetch('/model/preprocess.json').then(r => r.json()) as { input: number[] }
      SIZE = pre.input[2]
      guard = await loadGuard()
      const bytes = await fetchModel('/model/model.onnx')
      return ort.InferenceSession.create(bytes, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' })
    })()
    session.catch(() => { session = null })
  }
  return session
}

export async function loadImage(src: Blob | string): Promise<HTMLImageElement> {
  const url = typeof src === 'string' ? src : URL.createObjectURL(src)
  const img = new Image()
  img.decoding = 'async'
  img.src = url
  try {
    await img.decode()
  } catch {
    throw new Error('This file could not be read as an image. Use a PNG, JPEG or WebP picture of a slide.')
  }
  return img
}

function resized(img: HTMLImageElement) {
  const s = (SIZE * SCALE) / Math.min(img.naturalWidth, img.naturalHeight)
  const w = Math.max(SIZE, Math.round(img.naturalWidth * s))
  const h = Math.max(SIZE, Math.round(img.naturalHeight * s))
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  const ctx = c.getContext('2d', { willReadFrequently: true })!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, 0, 0, w, h)
  return { ctx, w, h }
}

function stain(ctx: CanvasRenderingContext2D, w: number, h: number, stats: ColourStats) {
  const d = ctx.getImageData(0, 0, w, h).data
  let r = 0, g = 0, b = 0, sat = 0, white = 0
  const n = w * h
  for (let k = 0; k < d.length; k += 4) {
    const R = d[k] / 255, G = d[k + 1] / 255, B = d[k + 2] / 255
    const mx = Math.max(R, G, B), mn = Math.min(R, G, B)
    r += R; g += G; b += B
    sat += mx > 0 ? (mx - mn) / mx : 0
    if (mn > 0.85) white++
  }
  const f = [r / n, g / n, b / n, sat / n, white / n, (r - g) / n]
  const z = Math.sqrt(f.reduce((acc, v, i) => acc + ((v - stats.mean[i]) / (stats.std[i] || 1)) ** 2, 0) / f.length)
  return z
}

// One inference at a time: onnxruntime-web refuses overlapping runs on a session.
let queue: Promise<unknown> = Promise.resolve()
export function analyse(...args: Parameters<typeof analyseNow>): Promise<Analysis> {
  const next = queue.then(() => analyseNow(...args))
  queue = next.catch(() => {})
  return next
}

async function analyseNow(img: HTMLImageElement, stats: ColourStats): Promise<Analysis> {
  const t0 = performance.now()
  const sess = await warmUp()
  const ort = ortModule!
  const { ctx, w, h } = resized(img)
  const boxes: [number, number, number, number][] = [
    [(w - SIZE) >> 1, (h - SIZE) >> 1, SIZE, SIZE], [0, 0, SIZE, SIZE], [w - SIZE, 0, SIZE, SIZE],
    [0, h - SIZE, SIZE, SIZE], [w - SIZE, h - SIZE, SIZE, SIZE],
  ]
  const plane = SIZE * SIZE
  const input = new Float32Array(boxes.length * 3 * plane)
  boxes.forEach(([x, y], b) => {
    const px = ctx.getImageData(x, y, SIZE, SIZE).data
    const off = b * 3 * plane
    for (let k = 0; k < plane; k++) {
      input[off + k] = (px[k * 4] / 255 - MEAN[0]) / STD[0]
      input[off + plane + k] = (px[k * 4 + 1] / 255 - MEAN[1]) / STD[1]
      input[off + 2 * plane + k] = (px[k * 4 + 2] / 255 - MEAN[2]) / STD[2]
    }
  })
  const out = await sess.run({ input: new ort.Tensor('float32', input, [boxes.length, 3, SIZE, SIZE]) })
  const p = (out.probs as Tensor).data as Float32Array
  const cam = (out.cam as Tensor).data as Float32Array
  const K = TYPES.length
  const probs = TYPES.map((_, k) => boxes.reduce((a, _b, b) => a + p[b * K + k], 0) / boxes.length)
  const probMalignant = probs.slice(4).reduce((a, v) => a + v, 0)
  const top = probs.indexOf(Math.max(...probs))
  const crops = boxes.map((box, b) => ({ box, probMalignant: [4, 5, 6, 7].reduce((a, k) => a + p[b * K + k], 0) }))

  // Evidence map: each crop's activation map for the top type, scaled to 0–1 within that crop, then blended
  // with feathered edges so overlapping crops leave no seams. Rendered as a veil that dims what the model ignored.
  const G = Math.round(Math.sqrt(cam.length / (boxes.length * K)))
  const acc = new Float32Array(w * h), wsum = new Float32Array(w * h)
  const feather = new Float32Array(SIZE)
  for (let i = 0; i < SIZE; i++) feather[i] = 0.05 + Math.sin(Math.PI * (i + 0.5) / SIZE)
  boxes.forEach(([x0, y0], b) => {
    const base = (b * K + top) * G * G
    let lo = Infinity, hi = -Infinity
    for (let k = 0; k < G * G; k++) { lo = Math.min(lo, cam[base + k]); hi = Math.max(hi, cam[base + k]) }
    const span = hi - lo || 1
    for (let y = 0; y < SIZE; y++) {
      const gy = Math.min(G - 1, Math.max(0, (y + 0.5) / SIZE * G - 0.5))
      const y1 = Math.floor(gy), y2 = Math.min(G - 1, y1 + 1), fy = gy - y1
      for (let x = 0; x < SIZE; x++) {
        const gx = Math.min(G - 1, Math.max(0, (x + 0.5) / SIZE * G - 0.5))
        const x1 = Math.floor(gx), x2 = Math.min(G - 1, x1 + 1), fx = gx - x1
        const v = (cam[base + y1 * G + x1] * (1 - fx) + cam[base + y1 * G + x2] * fx) * (1 - fy)
          + (cam[base + y2 * G + x1] * (1 - fx) + cam[base + y2 * G + x2] * fx) * fy
        const wgt = feather[x] * feather[y]
        const i = (y0 + y) * w + x0 + x
        acc[i] += ((v - lo) / span) * wgt; wsum[i] += wgt
      }
    }
  })
  const heat = new ImageData(w, h)
  for (let i = 0; i < acc.length; i++) {
    const t = wsum[i] ? acc[i] / wsum[i] : 0
    const veil = 1 - Math.min(1, Math.max(0, (t - 0.25) / 0.5)) // 0 where the evidence is strong, 1 where there is none
    heat.data[i * 4] = 28; heat.data[i * 4 + 1] = 18; heat.data[i * 4 + 2] = 48
    heat.data[i * 4 + 3] = Math.round(veil * 190)
  }

  const stainScore = stain(ctx, w, h, stats)
  const feat = (out.feat as Tensor).data as Float32Array
  const D = feat.length / boxes.length
  const meanFeat = new Float32Array(D)
  for (let b = 0; b < boxes.length; b++) for (let i = 0; i < D; i++) meanFeat[i] += feat[b * D + i] / boxes.length
  const gScore = guard ? guardScore(guard, meanFeat) : Infinity
  const looksLikeSlide = stainScore <= stats.threshold && guard !== null && gScore <= guard.threshold
  return { probs, probMalignant, top, crops, heat, width: w, height: h, stainScore, guardScore: gScore, looksLikeSlide, ms: performance.now() - t0 }
}
