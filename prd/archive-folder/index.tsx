"use client"

import * as React from "react"

/**
 * Glass Folder Cards (OKLCH & LCH Edition)
 *
 * Komponen folder kaca interaktif tiga lapis (panel belakang ber-artwork,
 * tumpukan file asli di tengah, dan panel kaca frosted di depan) yang
 * sepenuhnya dibangun menggunakan ruang warna modern CSS Color 4: `oklch()`
 * dan `lch()`.
 *
 * Fitur ruang warna:
 * - Seluruh styling CSS, rim SVG, bayangan, dan efek kaca memakai `oklch()` & `lch()`.
 * - Preset artwork (`ART_PRESETS`) didefinisikan langsung dalam `oklch()` & `lch()`.
 * - Mesin lukis kanvas (`createArtJob`) mendukung parsing `oklch()`, `lch()`, serta
 *   fallback `#hex`, lalu menginterpolasi warna secara perseptual di ruang OKLab
 *   (untuk `oklch`) atau CIE Lab (untuk `lch`) agar transisi warna bebas kusam.
 */

export type ArtPreset = "aurora" | "ember" | "dusk" | "glacier" | "verdant"

export type ArtColorSpace = "oklch" | "lch"

export type ArtRecipe = {
  /** `marble` melipat warna saling bertumpuk; `streak` menariknya seperti long exposure. */
  style: "marble" | "streak"
  /** Dua atau lebih warna (`oklch(...)`, `lch(...)`, atau `#hex` sebagai fallback). */
  colors: string[]
  /** Ruang interpolasi warna perseptual untuk canvas shader (`oklch` -> OKLab, `lch` -> CIE Lab). */
  colorSpace?: ArtColorSpace
  /** Skala pola. Nilai lebih kecil menghasilkan bentuk lebih besar dan tenang. */
  scale?: number
  /** Seberapa kuat medan noise melipat dirinya sendiri. */
  warp?: number
  /** Arah aliran dalam radian. */
  angle?: number
  /** Kilau spekular permukaan cair, 0–1. */
  gloss?: number
  /** Urat gelap di sepanjang lipatan, 0–1. */
  veins?: number
}

export type FolderArt = ArtPreset | ArtRecipe | "none"

export type FolderFile = {
  name: string
  /** Baris informasi kedua: ukuran, tanggal, atau jenis file. */
  meta?: string
  /** Menjadikan kartu file bergambar dengan artwork prosedural. */
  art?: ArtPreset | ArtRecipe
  /** Atau gambar kustom Anda sendiri. Tanpa keduanya, file tampil sebagai lembar dokumen. */
  image?: string
  /** Ditampilkan sebagai tautan saat folder terbuka. */
  href?: string
}

export type FolderMenuItem = {
  label: string
  onSelect?: () => void
  /** Ditampilkan dengan warna merah LCH untuk aksi destruktif. */
  danger?: boolean
}

export type GlassFolderProps = {
  label?: string
  /** Baris kedua. Default: jumlah item yang otomatis bergulir saat file ditambah. */
  meta?: string
  /** `light` adalah milk glass, `dark` adalah smoked glass. */
  tone?: "light" | "dark"
  /** Isi panel belakang: preset, resep kustom, atau `none` untuk kaca polos. */
  art?: FolderArt
  /** Variasi susunan untuk resep artwork yang sama. */
  seed?: number
  /** Gambar sendiri untuk panel belakang sebagai pengganti generative art. */
  image?: string
  /** Daftar file awal di dalam folder. */
  files?: FolderFile[]
  /** `add` menambah file baru, `more` membuka menu frosted, `none` menyembunyikan tombol. */
  action?: "add" | "more" | "none"
  /** Callback saat tombol `+` ditekan. Kembalikan `FolderFile` atau kosong untuk "Untitled". */
  onAdd?: (files: FolderFile[]) => FolderFile | void
  onFilesChange?: (files: FolderFile[]) => void
  /** Daftar item tambahan untuk menu `more`. Item Buka/Tutup selalu berada di urutan pertama. */
  menu?: FolderMenuItem[]
  /** Posisi label pada panel kaca depan. */
  labelPlacement?: "bottom-left" | "top-left" | "top-right"
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  /** Dipanggil saat file dipilih ketika folder dalam keadaan terbuka. */
  onFileSelect?: (file: FolderFile, index: number) => void
  /** Lebar dalam px. Elemen lain ikut berskala; tinggi otomatis mengikuti rasio. */
  width?: number
  /** Animasi perakitan saat pertama kali masuk viewport. */
  appear?: boolean
  /** Jeda animasi masuk dalam ms untuk efek stagger. */
  appearDelay?: number
  className?: string
  style?: React.CSSProperties
}

// #region Color Engine (OKLCH, LCH, OKLab, CIE Lab <-> sRGB)

type Vec3 = [number, number, number]

// Konstanta CIE Lab (D50) sesuai spesifikasi CSS Color 4
const LAB_KAPPA = 24389 / 27
const LAB_EPSILON = 216 / 24389
const D50_X = 0.3457 / 0.3585
const D50_Y = 1.0
const D50_Z = (1.0 - 0.3457 - 0.3585) / 0.3585

// Lookup table 4096 langkah untuk konversi linear sRGB -> sRGB 8-bit yang sangat cepat
const GAMMA_LUT = new Uint8Array(4096)
for (let i = 0; i < 4096; i++) {
  const c = i / 4095
  const v = c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055
  GAMMA_LUT[i] = Math.max(0, Math.min(255, Math.round(v * 255)))
}

function linearToSrgbByte(c: number): number {
  if (c <= 0) return 0
  if (c >= 1) return 255
  return GAMMA_LUT[(c * 4095 + 0.5) | 0]
}

function srgbToLinear(c: number): number {
  const v = c / 255
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)
}

/** Parsing satuan sudut CSS (deg, rad, grad, turn, atau angka polos) ke derajat. */
function parseAngleDeg(token: string): number {
  const t = token.trim().toLowerCase()
  if (t === "none") return 0
  const val = parseFloat(t)
  if (Number.isNaN(val)) return 0
  if (t.endsWith("rad")) return (val * 180) / Math.PI
  if (t.endsWith("grad")) return val * 0.9
  if (t.endsWith("turn")) return val * 360
  return val
}

/** Parsing angka atau persentase CSS terhadap nilai referensi maksimum. */
function parseNumberOrPercent(token: string, pctRef: number): number {
  const t = token.trim().toLowerCase()
  if (t === "none") return 0
  const val = parseFloat(t)
  if (Number.isNaN(val)) return 0
  return t.endsWith("%") ? (val / 100) * pctRef : val
}

/** Konversi OKLab (L, a, b) -> linear sRGB (r, g, b). */
export function oklabToLinearRgb(L: number, a: number, b: number): Vec3 {
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b
  const s_ = L - 0.0894841775 * a - 1.291485548 * b

  const l = l_ * l_ * l_
  const m = m_ * m_ * m_
  const s = s_ * s_ * s_

  return [
    +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ]
}

/** Konversi linear sRGB (r, g, b) -> OKLab (L, a, b). */
export function linearRgbToOklab(r: number, g: number, b: number): Vec3 {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)

  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}

/** Konversi CIE Lab D50 (L, a, b) -> linear sRGB (r, g, b) dengan adaptasi Bradford D50->D65. */
export function cieLabToLinearRgb(L: number, a: number, b: number): Vec3 {
  const fy = (L + 16) / 116
  const fx = a / 500 + fy
  const fz = fy - b / 200

  const fx3 = fx * fx * fx
  const fz3 = fz * fz * fz

  const xr = fx3 > LAB_EPSILON ? fx3 : (116 * fx - 16) / LAB_KAPPA
  const yr = L > LAB_KAPPA * LAB_EPSILON ? fy * fy * fy : L / LAB_KAPPA
  const zr = fz3 > LAB_EPSILON ? fz3 : (116 * fz - 16) / LAB_KAPPA

  const x50 = xr * D50_X
  const y50 = yr * D50_Y
  const z50 = zr * D50_Z

  // Adaptasi kromatik Bradford D50 -> D65
  const x65 = 0.9554734527042182 * x50 - 0.023098536874261423 * y50 + 0.0632593086610217 * z50
  const y65 = -0.028369706963208136 * x50 + 1.0099954580058226 * y50 + 0.021041398966943008 * z50
  const z65 = 0.012314001688319899 * x50 - 0.020507696433477912 * y50 + 1.3303659366080753 * z50

  // XYZ D65 -> linear sRGB
  return [
    3.2409699419045213 * x65 - 1.5373831775700935 * y65 - 0.4986107602930033 * z65,
    -0.9692436362808798 * x65 + 1.8759675015077206 * y65 + 0.04155505740717561 * z65,
    0.05563007969699361 * x65 - 0.20397695888897657 * y65 + 1.0569715142428786 * z65,
  ]
}

/** Konversi linear sRGB (r, g, b) -> CIE Lab D50 (L, a, b) dengan adaptasi Bradford D65->D50. */
export function linearRgbToCieLab(r: number, g: number, b: number): Vec3 {
  const x65 = 0.4123907992659595 * r + 0.357584339383878 * g + 0.1804807884018343 * b
  const y65 = 0.21263900587151036 * r + 0.715168678767756 * g + 0.07219231536073371 * b
  const z65 = 0.01933081871559185 * r + 0.11919477979462599 * g + 0.9505321522496607 * b

  // Adaptasi kromatik Bradford D65 -> D50
  const x50 = 1.0479298208405488 * x65 + 0.022946793341019088 * y65 - 0.05019222954313557 * z65
  const y50 = 0.029627815688159344 * x65 + 0.990434484573249 * y65 - 0.01707382502938514 * z65
  const z50 = -0.009243058152591178 * x65 + 0.015055144896577895 * y65 + 0.7518742899580008 * z65

  const f = (t: number) => (t > LAB_EPSILON ? Math.cbrt(t) : (LAB_KAPPA * t + 16) / 116)
  const fx = f(x50 / D50_X)
  const fy = f(y50 / D50_Y)
  const fz = f(z50 / D50_Z)

  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)]
}

/**
 * Mengurai string warna CSS (`oklch(...)`, `lch(...)`, atau `#hex`) ke ruang target
 * (`oklab` untuk interpolasi OKLCH, atau `lab` untuk interpolasi CIE LCH).
 */
export function parseColorToSpace(color: string, target: ArtColorSpace): Vec3 {
  const s = color.trim().toLowerCase()

  // 1. Format oklch(L C H [/ alpha])
  const oklchMatch = /^oklch\(\s*([^)]+)\s*\)$/.exec(s)
  if (oklchMatch) {
    const parts = oklchMatch[1].split("/")[0].trim().split(/[\s,]+/)
    const L = parseNumberOrPercent(parts[0] ?? "0.5", 1)
    const C = parseNumberOrPercent(parts[1] ?? "0", 0.4)
    const H = parseAngleDeg(parts[2] ?? "0")
    const rad = (H * Math.PI) / 180
    const a = C * Math.cos(rad)
    const b = C * Math.sin(rad)
    if (target === "oklch") return [L, a, b]
    const [r, g, bl] = oklabToLinearRgb(L, a, b)
    return linearRgbToCieLab(r, g, bl)
  }

  // 2. Format lch(L C H [/ alpha])
  const lchMatch = /^lch\(\s*([^)]+)\s*\)$/.exec(s)
  if (lchMatch) {
    const parts = lchMatch[1].split("/")[0].trim().split(/[\s,]+/)
    const L = parseNumberOrPercent(parts[0] ?? "50", 100)
    const C = parseNumberOrPercent(parts[1] ?? "0", 150)
    const H = parseAngleDeg(parts[2] ?? "0")
    const rad = (H * Math.PI) / 180
    const a = C * Math.cos(rad)
    const b = C * Math.sin(rad)
    if (target === "lch") return [L, a, b]
    const [r, g, bl] = cieLabToLinearRgb(L, a, b)
    return linearRgbToOklab(r, g, bl)
  }

  // 3. Fallback #rgb atau #rrggbb agar resep lama tetap kompatibel
  let h = s.replace(/^#/, "")
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2]
  const n = /^[0-9a-f]{6}$/i.test(h) ? parseInt(h, 16) : 0x808080
  const r = srgbToLinear((n >> 16) & 255)
  const g = srgbToLinear((n >> 8) & 255)
  const bl = srgbToLinear(n & 255)
  return target === "lch" ? linearRgbToCieLab(r, g, bl) : linearRgbToOklab(r, g, bl)
}

// #endregion

// #region Procedural Art Presets (Native OKLCH & LCH)

export const ART_PRESETS: Record<ArtPreset, ArtRecipe> = {
  // Long exposure (OKLCH): krem hangat, blush, oxblood, dan biru baja
  aurora: {
    style: "streak",
    colorSpace: "oklch",
    colors: [
      "oklch(0.955 0.012 75)",
      "oklch(0.838 0.056 32)",
      "oklch(0.558 0.175 26)",
      "oklch(0.252 0.035 328)",
      "oklch(0.352 0.088 256)",
      "oklch(0.672 0.086 246)",
      "oklch(0.944 0.016 242)",
    ],
    scale: 0.7,
    warp: 1.4,
    angle: -0.62,
    gloss: 0.18,
    veins: 0,
  },
  // Tinta merah melipat di air teal gelap (CIE LCH)
  ember: {
    style: "marble",
    colorSpace: "lch",
    colors: [
      "lch(2.8% 2.8 262)",
      "lch(14.8% 12 226)",
      "lch(38.5% 19 214)",
      "lch(9.2% 4.5 356)",
      "lch(37.5% 68 37)",
      "lch(54.5% 84 40)",
      "lch(71.5% 60 46)",
    ],
    scale: 0.62,
    warp: 3.2,
    angle: -0.5,
    gloss: 0.55,
    veins: 0.6,
  },
  // Plum dan terakota berputar (OKLCH)
  dusk: {
    style: "marble",
    colorSpace: "oklch",
    colors: [
      "oklch(0.165 0.034 308)",
      "oklch(0.328 0.086 308)",
      "oklch(0.588 0.088 316)",
      "oklch(0.242 0.04 345)",
      "oklch(0.548 0.152 38)",
      "oklch(0.798 0.086 54)",
      "oklch(0.938 0.038 68)",
    ],
    scale: 0.75,
    warp: 3.6,
    angle: 0.8,
    gloss: 0.5,
    veins: 0.5,
  },
  // Dingin, pucat, nyaris putih es (CIE LCH)
  glacier: {
    style: "streak",
    colorSpace: "lch",
    colors: [
      "lch(97.5% 1.2 264)",
      "lch(89.5% 6.8 245)",
      "lch(72.5% 15.2 245)",
      "lch(93.5% 3.6 248)",
      "lch(81.2% 10.2 245)",
      "lch(100% 0 0)",
    ],
    scale: 0.7,
    warp: 1.6,
    angle: 0.35,
    gloss: 0.25,
    veins: 0,
  },
  // Lumut dan kuningan hangat (OKLCH)
  verdant: {
    style: "marble",
    colorSpace: "oklch",
    colors: [
      "oklch(0.142 0.015 148)",
      "oklch(0.292 0.052 158)",
      "oklch(0.542 0.078 148)",
      "oklch(0.205 0.018 132)",
      "oklch(0.628 0.118 86)",
      "oklch(0.86 0.098 92)",
      "oklch(0.962 0.04 96)",
    ],
    scale: 0.7,
    warp: 3.4,
    angle: 2.1,
    gloss: 0.5,
    veins: 0.5,
  },
}

/** PRNG deterministik cepat (mulberry32). */
export function rng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Hash integer stabil (FNV-1a) dari string nama file agar artwork konsisten. */
export function hashString(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}

/** Gradient noise ber-seed dengan oktaf fraktal berotasi. */
function makeFbm(seed: number): (x: number, y: number, octaves: number) => number {
  const r = rng(seed)
  const perm = new Uint8Array(512)
  const grad = new Float32Array(512)
  const p: number[] = []
  for (let i = 0; i < 256; i++) p.push(i)
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(r() * (i + 1))
    const t = p[i]
    p[i] = p[j]
    p[j] = t
  }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255]
  for (let i = 0; i < 256; i++) {
    const a = r() * Math.PI * 2
    grad[i * 2] = Math.cos(a)
    grad[i * 2 + 1] = Math.sin(a)
  }
  const noise = (x: number, y: number): number => {
    const xi = Math.floor(x)
    const yi = Math.floor(y)
    const xf = x - xi
    const yf = y - yi
    const X = xi & 255
    const Y = yi & 255
    const h00 = perm[X + perm[Y]] * 2
    const h10 = perm[X + 1 + perm[Y]] * 2
    const h01 = perm[X + perm[Y + 1]] * 2
    const h11 = perm[X + 1 + perm[Y + 1]] * 2
    const d00 = grad[h00] * xf + grad[h00 + 1] * yf
    const d10 = grad[h10] * (xf - 1) + grad[h10 + 1] * yf
    const d01 = grad[h01] * xf + grad[h01 + 1] * (yf - 1)
    const d11 = grad[h11] * (xf - 1) + grad[h11 + 1] * (yf - 1)
    const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10)
    const v = yf * yf * yf * (yf * (yf * 6 - 15) + 10)
    return d00 + u * (d10 - d00) + v * (d01 - d00 + u * (d11 - d01 - d10 + d00))
  }
  return (x, y, octaves) => {
    let sum = 0
    let amp = 0.5
    for (let i = 0; i < octaves; i++) {
      sum += amp * noise(x, y)
      const nx = 1.6 * x + 1.2 * y + 7.1
      y = -1.2 * x + 1.6 * y + 3.3
      x = nx
      amp *= 0.5
    }
    return sum
  }
}

export type ArtJob = {
  width: number
  height: number
  /** Buffer piksel RGBA siap ditulis ke Canvas 2D. */
  pixels: Uint8ClampedArray
  /** Proses hingga `rows` baris tambahan. Mengembalikan true bila selesai. */
  step: (rows: number) => boolean
}

/**
 * Job generator artwork bertahap agar UI tetap mulus 60fps.
 * Interpolasi gradien dilakukan secara perseptual dalam ruang OKLab (untuk `oklch`)
 * atau CIE Lab (untuk `lch`), lalu diberi pencahayaan difus, spekular, dan urat cair.
 */
export function createArtJob(width: number, height: number, recipe: ArtRecipe, seed: number): ArtJob {
  const w = Math.max(1, Math.round(width))
  const h = Math.max(1, Math.round(height))
  const colors = recipe.colors.length >= 2 ? recipe.colors : ["oklch(0.18 0 0)", "oklch(0.94 0 0)"]
  const space: ArtColorSpace =
    recipe.colorSpace ?? (colors.some((c) => c.trim().toLowerCase().startsWith("lch(")) ? "lch" : "oklch")
  const stops = colors.map((c, i) => ({
    t: i / (colors.length - 1),
    c: parseColorToSpace(c, space),
  }))

  const scale = recipe.scale ?? 0.7
  const warp = recipe.warp ?? 3
  const gloss = recipe.gloss ?? 0.4
  const veins = recipe.veins ?? 0
  const streak = recipe.style === "streak"
  const fbm = makeFbm(seed * 977 + 13)
  const r = rng(seed + 1)
  const ox = r() * 50
  const oy = r() * 50
  const angle = (recipe.angle ?? 0) + (r() - 0.5) * 0.5
  const ca = Math.cos(angle)
  const sa = Math.sin(angle)
  const m = Math.min(w, h)

  // Sampling setengah resolusi + upsample Catmull-Rom untuk performa 4x lebih ringan
  const gw = Math.ceil(w / 2) + 3
  const gh = Math.ceil(h / 2) + 3
  const G = new Float32Array(gw * gh)
  const GQ = new Float32Array(gw * gh)
  const F = new Float32Array(w * h)
  const Q = new Float32Array(w * h)
  const pixels = new Uint8ClampedArray(w * h * 4)
  let row = 0

  const field = (gy: number) => {
    for (let gx = 0; gx < gw; gx++) {
      const u = ((gx - 1) * 2 - w / 2) / m
      const v = ((gy - 1) * 2 - h / 2) / m
      let px = (u * ca - v * sa) * scale
      let py = (u * sa + v * ca) * scale
      if (streak) {
        px *= 0.14
        py *= 2.2
      }
      px += ox
      py += oy
      const qx = fbm(px, py, 3)
      const qy = fbm(px + 5.2, py + 1.3, 3)
      const rx = fbm(px + warp * qx + 1.7, py + warp * qy + 9.2, 3)
      const ry = fbm(px + warp * qx + 8.3, py + warp * qy + 2.8, 3)
      G[gy * gw + gx] = fbm(px + warp * rx, py + warp * ry, 4)
      GQ[gy * gw + gx] = Math.sqrt(qx * qx + qy * qy)
    }
  }

  const upsample = () => {
    const cr = (a: number, b: number, c: number, d: number) => (-a + 9 * b + 9 * c - d) / 16
    const T = new Float32Array(w * gh)
    for (let gy = 0; gy < gh; gy++) {
      const rowOffset = gy * gw
      for (let x = 0; x < w; x++) {
        const c = (x >> 1) + 1
        T[gy * w + x] =
          x & 1
            ? cr(G[rowOffset + c - 1], G[rowOffset + c], G[rowOffset + c + 1], G[rowOffset + c + 2])
            : G[rowOffset + c]
      }
    }
    for (let y = 0; y < h; y++) {
      const c = (y >> 1) + 1
      for (let x = 0; x < w; x++) {
        F[y * w + x] =
          y & 1 ? cr(T[(c - 1) * w + x], T[c * w + x], T[(c + 1) * w + x], T[(c + 2) * w + x]) : T[c * w + x]
        const gx = (x >> 1) + 1
        const q0 = GQ[c * gw + gx]
        const qx = x & 1 ? (q0 + GQ[c * gw + gx + 1]) / 2 : q0
        const q1 =
          y & 1
            ? x & 1
              ? (GQ[(c + 1) * gw + gx] + GQ[(c + 1) * gw + gx + 1]) / 2
              : GQ[(c + 1) * gw + gx]
            : qx
        Q[y * w + x] = (qx + q1) / 2
      }
    }
  }

  const colorize = () => {
    const sample: number[] = []
    const stride = Math.max(1, Math.floor(F.length / 4096))
    for (let i = 0; i < F.length; i += stride) sample.push(F[i])
    sample.sort((a, b) => a - b)
    const lo = sample[Math.floor(sample.length * 0.02)]
    const hi = sample[Math.floor(sample.length * 0.98)]
    const k = 1 / (hi - lo || 1)
    const lx = -0.55
    const ly = -0.65
    const lz = 0.52
    const slope = k * m * 0.012
    const toLinear = space === "lch" ? cieLabToLinearRgb : oklabToLinearRgb

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x
        let t = (F[i] - lo) * k
        t = t < 0 ? 0 : t > 1 ? 1 : t

        let j = 1
        while (j < stops.length - 1 && stops[j].t < t) j++
        const a = stops[j - 1]
        const b = stops[j]
        let f = (t - a.t) / (b.t - a.t || 1)
        f = f < 0 ? 0 : f > 1 ? 1 : f
        f = f * f * (3 - 2 * f)

        // Interpolasi perseptual dalam OKLab (OKLCH) atau CIE Lab (LCH)
        const c0 = a.c[0] + (b.c[0] - a.c[0]) * f
        const c1 = a.c[1] + (b.c[1] - a.c[1]) * f
        const c2 = a.c[2] + (b.c[2] - a.c[2]) * f
        const [rLin, gLin, bLin] = toLinear(c0, c1, c2)

        // Normal permukaan cair untuk pencahayaan difus, spekular, dan tekstur urat
        const gx = (F[x < w - 1 ? i + 1 : i] - F[x > 0 ? i - 1 : i]) * slope
        const gy = (F[y < h - 1 ? i + w : i] - F[y > 0 ? i - w : i]) * slope
        const nd = (-gx * lx - gy * ly + lz) / Math.sqrt(gx * gx + gy * gy + 1)
        const spec = Math.pow(nd > 0 ? nd : 0, 24) * gloss
        const silk = 1 + 0.035 * Math.sin(t * 150 + Q[i] * 24)
        const vein = veins * Math.max(0, 1 - Math.abs(Q[i] - 0.42) * 14) * 0.6
        const lit = (0.82 + 0.28 * nd) * silk * (1 - vein)

        // Pencahayaan diaplikasikan di linear light space agar highlight terlihat alami
        const litSq = lit * lit
        const p = i * 4
        pixels[p] = linearToSrgbByte(rLin * litSq + spec)
        pixels[p + 1] = linearToSrgbByte(gLin * litSq + spec)
        pixels[p + 2] = linearToSrgbByte(bLin * litSq + spec)
        pixels[p + 3] = 255
      }
    }
  }

  const step = (rows: number): boolean => {
    if (row >= gh) return true
    const end = Math.min(gh, row + Math.max(1, rows))
    while (row < end) field(row++)
    if (row < gh) return false
    upsample()
    colorize()
    return true
  }

  return { width: w, height: h, pixels, step }
}

/** Posisi file di dalam kipas: -1 ... 1 melintasi tumpukan terlihat, 0 bila hanya satu file. */
export function fanSlot(index: number, count: number): number {
  return count <= 1 ? 0 : (index / (count - 1)) * 2 - 1
}

// #endregion

const recipeOf = (art: ArtPreset | ArtRecipe): ArtRecipe => (typeof art === "string" ? ART_PRESETS[art] : art)

// ---------------------------------------------------------------------------
// Antrean lukis terpusat: setiap folder melukis secara bertahap per frame agar
// tidak memblokir main thread.

type Painted = HTMLCanvasElement
const artCache = new Map<string, Promise<Painted>>()
const queue: { job: ArtJob; priority: number; done: (c: Painted) => void }[] = []
let pumping = false

function pump() {
  if (pumping) return
  pumping = true
  const tick = () => {
    const until = performance.now() + 7
    while (queue.length && performance.now() < until) {
      const head = queue[0]
      if (head.job.step(4)) {
        queue.shift()
        const c = document.createElement("canvas")
        c.width = head.job.width
        c.height = head.job.height
        const ctx = c.getContext("2d")
        if (ctx) {
          const img = ctx.createImageData(c.width, c.height)
          img.data.set(head.job.pixels)
          ctx.putImageData(img, 0, 0)
        }
        head.done(c)
      }
    }
    if (queue.length) requestAnimationFrame(tick)
    else pumping = false
  }
  requestAnimationFrame(tick)
}

/** Prioritas lebih kecil dilukis lebih dulu: panel belakang (0) sebelum file di balik kaca (1). */
function paint(recipe: ArtRecipe, seed: number, w: number, h: number, priority: number): Promise<Painted> {
  const key = JSON.stringify([recipe, seed, w, h])
  let p = artCache.get(key)
  if (!p) {
    p = new Promise<Painted>((done) => {
      let at = queue.length
      while (at > 1 && queue[at - 1].priority > priority) at--
      queue.splice(at, 0, { job: createArtJob(w, h, recipe, seed), priority, done })
      pump()
    })
    artCache.set(key, p)
  }
  return p
}

function ArtCanvas({
  art,
  seed,
  w,
  h,
  density,
  priority,
  className,
}: {
  art: ArtPreset | ArtRecipe
  seed: number
  w: number
  h: number
  density: number
  priority: number
  className?: string
}) {
  const ref = React.useRef<HTMLCanvasElement>(null)
  const [ready, setReady] = React.useState(false)
  const recipe = recipeOf(art)
  const key = JSON.stringify(recipe)
  const pw = Math.round(w * density)
  const ph = Math.round(h * density)

  React.useEffect(() => {
    let live = true
    setReady(false)
    paint(JSON.parse(key) as ArtRecipe, seed, pw, ph, priority).then((src) => {
      const c = ref.current
      if (!live || !c) return
      c.width = src.width
      c.height = src.height
      c.getContext("2d")?.drawImage(src, 0, 0)
      setReady(true)
    })
    return () => {
      live = false
    }
  }, [key, seed, pw, ph, priority])

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className={className}
      data-ready={ready || undefined}
      style={{ width: w, height: h, maxWidth: "none" }}
    />
  )
}

// ---------------------------------------------------------------------------
// Geometri folder dalam unit tetap 340 × 272 yang diskalakan sesuai `width`.

const W = 340
const H = 272
const HEADROOM = 54
const FRONT_TOP = 74
const FRONT_H = H - FRONT_TOP
const SHEET_W = 272
const SHEET_H = 184

const BACK_PATH =
  "M0 56A22 22 0 0 1 22 34L146 34C170 34 172 0 198 0L318 0A22 22 0 0 1 340 22L340 250A22 22 0 0 1 318 272L22 272A22 22 0 0 1 0 250Z"
const FRONT_PATH =
  "M0 22A22 22 0 0 1 22 0L118 0C144 0 146 32 172 32L318 32A22 22 0 0 1 340 54L340 " +
  (FRONT_H - 22) +
  "A22 22 0 0 1 318 " +
  FRONT_H +
  "L22 " +
  FRONT_H +
  "A22 22 0 0 1 0 " +
  (FRONT_H - 22) +
  "Z"

const MAX_VISIBLE = 4

const SAMPLE_FILES: FolderFile[] = [
  { name: "Cover — final", meta: "PNG · 4.8 MB", art: "ember" },
  { name: "Moodboard", meta: "24 images", art: "dusk" },
  { name: "Brief.pdf", meta: "PDF · 1.2 MB" },
]

export function GlassFolder({
  label = "My Files",
  meta,
  tone = "light",
  art = "aurora",
  seed = 3,
  image,
  files: initialFiles = SAMPLE_FILES,
  action = "add",
  onAdd,
  onFilesChange,
  menu = [],
  labelPlacement = "bottom-left",
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  onFileSelect,
  width = 340,
  appear = true,
  appearDelay = 0,
  className,
  style,
}: GlassFolderProps) {
  const uid = React.useId().replace(/:/g, "")
  const rootRef = React.useRef<HTMLDivElement>(null)
  const filesRef = React.useRef<HTMLDivElement>(null)
  const hitRef = React.useRef<HTMLButtonElement>(null)
  const keyRef = React.useRef<HTMLButtonElement>(null)
  const menuRef = React.useRef<HTMLDivElement>(null)

  const [files, setFiles] = React.useState<FolderFile[]>(initialFiles)
  const ids = React.useRef<number[]>(initialFiles.map((_, i) => i))
  const nextId = React.useRef(initialFiles.length)
  const [dropped, setDropped] = React.useState<number | null>(null)
  const [bump, setBump] = React.useState(0)

  const [openState, setOpenState] = React.useState(defaultOpen)
  const open = openProp ?? openState
  const setOpen = React.useCallback(
    (next: boolean) => {
      if (openProp === undefined) setOpenState(next)
      onOpenChange?.(next)
    },
    [openProp, onOpenChange],
  )
  const [menuOpen, setMenuOpen] = React.useState(false)
  const [entered, setEntered] = React.useState(!appear)

  const k = width / W
  const density = Math.min(1.5, Math.max(1, typeof window === "undefined" ? 1 : window.devicePixelRatio || 1)) * k

  // ---- Animasi masuk: folder merakit dirinya saat pertama masuk viewport ----
  React.useEffect(() => {
    if (!appear) return
    const el = rootRef.current
    if (!el || typeof IntersectionObserver === "undefined") {
      setEntered(true)
      return
    }
    let t = 0
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return
        io.disconnect()
        t = window.setTimeout(() => setEntered(true), appearDelay)
      },
      { threshold: 0.25 },
    )
    io.observe(el)
    return () => {
      io.disconnect()
      window.clearTimeout(t)
    }
  }, [appear, appearDelay])

  // ---- Pelacakan pointer dengan fisika spring agar kilau & paralaks mengalir mulus ----
  React.useEffect(() => {
    const el = rootRef.current
    if (!el) return
    let raf = 0
    let px = 0
    let py = 0
    let tx = 0
    let ty = 0
    let vx = 0
    let vy = 0

    // Underdamped spring: menciptakan gerakan "smooth spike" dengan inersia halus
    const stiffness = 0.085
    const damping = 0.78

    const tick = () => {
      vx = (vx + (tx - px) * stiffness) * damping
      vy = (vy + (ty - py) * stiffness) * damping
      px += vx
      py += vy

      el.style.setProperty("--gf-px", px.toFixed(4))
      el.style.setProperty("--gf-py", py.toFixed(4))

      const moving =
        Math.abs(tx - px) > 0.0005 ||
        Math.abs(ty - py) > 0.0005 ||
        Math.abs(vx) > 0.0005 ||
        Math.abs(vy) > 0.0005

      if (moving) {
        raf = requestAnimationFrame(tick)
      } else {
        px = tx
        py = ty
        vx = 0
        vy = 0
        el.style.setProperty("--gf-px", px.toFixed(4))
        el.style.setProperty("--gf-py", py.toFixed(4))
        raf = 0
      }
    }

    const start = () => {
      if (!raf) raf = requestAnimationFrame(tick)
    }

    const move = (e: PointerEvent) => {
      if (e.pointerType === "touch") return
      const r = el.getBoundingClientRect()
      tx = ((e.clientX - r.left) / r.width) * 2 - 1
      ty = ((e.clientY - r.top) / r.height) * 2 - 1
      start()
    }
    const leave = () => {
      tx = 0
      ty = 0
      start()
    }
    el.addEventListener("pointermove", move)
    el.addEventListener("pointerleave", leave)
    return () => {
      el.removeEventListener("pointermove", move)
      el.removeEventListener("pointerleave", leave)
      cancelAnimationFrame(raf)
    }
  }, [])

  // ---- File tertutup dikeluarkan dari tab order via atribut inert ----
  React.useEffect(() => {
    filesRef.current?.toggleAttribute("inert", !open)
  }, [open])

  // ---- Tombol Escape & klik di luar menutup menu atau folder ----
  React.useEffect(() => {
    if (!open && !menuOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return
      if (menuOpen) {
        setMenuOpen(false)
        keyRef.current?.focus()
      } else {
        setOpen(false)
        hitRef.current?.focus()
      }
    }
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node
      if (menuOpen && !menuRef.current?.contains(t) && !keyRef.current?.contains(t)) setMenuOpen(false)
      if (open && !menuOpen && !rootRef.current?.contains(t)) setOpen(false)
    }
    document.addEventListener("keydown", onKey)
    document.addEventListener("pointerdown", onDown)
    return () => {
      document.removeEventListener("keydown", onKey)
      document.removeEventListener("pointerdown", onDown)
    }
  }, [open, menuOpen, setOpen])

  // Fokus otomatis ke item pertama saat menu terbuka
  React.useEffect(() => {
    if (menuOpen) menuRef.current?.querySelector<HTMLElement>("[role=menuitem]")?.focus()
  }, [menuOpen])

  const addFile = () => {
    const made = onAdd?.(files)
    const file: FolderFile = made || { name: "Untitled " + (files.length + 1), meta: "Just now" }
    const next = [...files, file]
    const id = nextId.current++
    ids.current = [...ids.current, id]
    setFiles(next)
    setDropped(id)
    setBump((b) => b + 1)
    onFilesChange?.(next)
  }

  const menuItems: FolderMenuItem[] = [
    { label: open ? "Close folder" : "Open folder", onSelect: () => setOpen(!open) },
    ...menu,
  ]

  const onMenuKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const items = Array.from(menuRef.current?.querySelectorAll<HTMLElement>("[role=menuitem]") ?? [])
    const at = items.indexOf(document.activeElement as HTMLElement)
    const go = (i: number) => {
      e.preventDefault()
      items[(i + items.length) % items.length]?.focus()
    }
    if (e.key === "ArrowDown") go(at + 1)
    else if (e.key === "ArrowUp") go(at - 1)
    else if (e.key === "Home") go(0)
    else if (e.key === "End") go(items.length - 1)
    else if (e.key === "Tab") setMenuOpen(false)
  }

  const start = Math.max(0, files.length - MAX_VISIBLE)
  const visible = files.slice(start)
  const count = files.length
  const metaLine = meta ?? count + (count === 1 ? " item" : " items")

  return (
    <div
      ref={rootRef}
      className={"gf-root" + (className ? " " + className : "")}
      data-tone={tone}
      data-open={open || undefined}
      data-entered={entered || undefined}
      data-place={labelPlacement}
      style={{ width, height: (H + HEADROOM) * k, ...style }}
    >
      <style>{GF_CSS}</style>
      <div className="gf-stage" style={{ transform: "translateY(" + HEADROOM * k + "px) scale(" + k + ")" }}>
        <div className="gf-tilt">
          <div className="gf-shadow" aria-hidden="true" />

          {/* Panel belakang dan artwork OKLCH / LCH */}
          <div className="gf-back" style={{ clipPath: "path('" + BACK_PATH + "')" }} aria-hidden="true">
            {image ? (
              <img className="gf-art" src={image} alt="" width={W + 24} height={H + 24} draggable={false} />
            ) : art !== "none" ? (
              <ArtCanvas className="gf-art" art={art} seed={seed} w={W + 24} h={H + 24} density={density} priority={0} />
            ) : null}
            <div className="gf-back-sheen" />
          </div>
          <svg className="gf-rim gf-back-rim" viewBox={"0 0 " + W + " " + H} aria-hidden="true">
            <path d={BACK_PATH} />
          </svg>

          {/* Panel kaca depan frosted dengan engsel di sisi bawah */}
          <div
            key={bump}
            className={"gf-front" + (bump ? " gf-front--bump" : "")}
            style={{ clipPath: "path('" + FRONT_PATH + "')" }}
          >
            <div className="gf-tint" aria-hidden="true" />
            <div className="gf-spec" aria-hidden="true" />
            <svg className="gf-rim gf-front-rim" viewBox={"0 0 " + W + " " + FRONT_H} aria-hidden="true">
              <defs>
                <linearGradient id={"gf-rim-" + uid} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="oklch(1 0 0)" stopOpacity="0.95" />
                  <stop offset="0.35" stopColor="lch(100% 0 0)" stopOpacity="0.35" />
                  <stop offset="1" stopColor="oklch(1 0 0)" stopOpacity="0.12" />
                </linearGradient>
              </defs>
              <path d={FRONT_PATH} stroke={"url(#gf-rim-" + uid + ")"} />
            </svg>
            <button
              ref={hitRef}
              type="button"
              className="gf-hit"
              aria-expanded={open}
              aria-label={(open ? "Close " : "Open ") + label + ", " + count + (count === 1 ? " item" : " items")}
              onClick={() => {
                setMenuOpen(false)
                setOpen(!open)
              }}
            />
            <div className="gf-label">
              <span className="gf-title">{label}</span>
              <span className="gf-meta" key={metaLine}>
                {metaLine}
              </span>
            </div>
          </div>

          {/* Tumpukan file di dalam folder */}
          <div ref={filesRef} className="gf-files" role="list" aria-label={label + " contents"}>
            {visible.map((file, v) => {
              const id = ids.current[start + v]
              const slot = fanSlot(v, visible.length)
              const jitter = rng(hashString(file.name) + id)
              const picture = !!(file.art || file.image)
              const inner = (
                <>
                  {picture ? (
                    file.image ? (
                      <img className="gf-sheet-art" src={file.image} alt="" width={SHEET_W} height={SHEET_H} draggable={false} />
                    ) : (
                      <ArtCanvas
                        className="gf-sheet-art"
                        art={file.art as ArtPreset | ArtRecipe}
                        seed={hashString(file.name) % 997}
                        w={SHEET_W}
                        h={SHEET_H}
                        density={Math.min(density, 1.25)}
                        priority={1}
                      />
                    )
                  ) : (
                    <span className="gf-lines" aria-hidden="true">
                      <i style={{ width: "86%" }} />
                      <i style={{ width: "92%" }} />
                      <i style={{ width: "64%" }} />
                      <i style={{ width: "88%" }} />
                      <i style={{ width: "42%" }} />
                    </span>
                  )}
                  <span className="gf-sheet-head">
                    <span className="gf-sheet-name">{file.name}</span>
                    {file.meta ? <span className="gf-sheet-meta">{file.meta}</span> : null}
                  </span>
                </>
              )
              const common = {
                className: "gf-sheet" + (picture ? " gf-sheet--art" : "") + (id === dropped ? " gf-sheet--drop" : ""),
                style: {
                  "--gf-slot": slot,
                  "--gf-depth": visible.length - 1 - v,
                  "--gf-jx": ((jitter() - 0.5) * 10).toFixed(2) + "px",
                  "--gf-jr": ((jitter() - 0.5) * 3.2).toFixed(2) + "deg",
                  zIndex: v + 1,
                } as React.CSSProperties,
                onAnimationEnd: id === dropped ? () => setDropped(null) : undefined,
              }
              return (
                <div key={id} role="listitem" className="gf-sheet-slot">
                  {file.href ? (
                    <a {...common} href={file.href} onClick={() => onFileSelect?.(file, start + v)}>
                      {inner}
                    </a>
                  ) : (
                    <button {...common} type="button" onClick={() => onFileSelect?.(file, start + v)}>
                      {inner}
                    </button>
                  )}
                </div>
              )
            })}
          </div>

          {/* Tombol aksi (+ atau ···) */}
          {action !== "none" ? (
            <button
              ref={keyRef}
              type="button"
              className={"gf-key gf-key--" + action}
              aria-label={action === "add" ? "Add a file to " + label : "More options for " + label}
              aria-haspopup={action === "more" ? "menu" : undefined}
              aria-expanded={action === "more" ? menuOpen : undefined}
              aria-controls={action === "more" ? "gf-menu-" + uid : undefined}
              onClick={() => (action === "add" ? addFile() : setMenuOpen((m) => !m))}
            >
              {action === "add" ? (
                <svg key={bump} className="gf-glyph gf-glyph--plus" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 4.5v15M4.5 12h15" />
                </svg>
              ) : (
                <svg className="gf-glyph gf-glyph--more" viewBox="0 0 30 12" aria-hidden="true">
                  <rect x="1" y="1.5" width="8" height="9" rx="3.4" />
                  <rect x="11" y="1.5" width="8" height="9" rx="3.4" />
                  <rect x="21" y="1.5" width="8" height="9" rx="3.4" />
                </svg>
              )}
            </button>
          ) : null}

          {/* Menu konteks kaca frosted */}
          {action === "more" ? (
            <div
              ref={menuRef}
              id={"gf-menu-" + uid}
              role="menu"
              aria-label={label + " options"}
              className="gf-menu"
              data-open={menuOpen || undefined}
              onKeyDown={onMenuKey}
            >
              {menuItems.map((item, i) => (
                <button
                  key={item.label + i}
                  type="button"
                  role="menuitem"
                  tabIndex={menuOpen ? -1 : undefined}
                  disabled={!menuOpen}
                  className={"gf-menu-item" + (item.danger ? " gf-menu-item--danger" : "")}
                  onClick={() => {
                    setMenuOpen(false)
                    keyRef.current?.focus()
                    item.onSelect?.()
                  }}
                >
                  {item.label}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  )
}

// Seluruh token warna pada CSS ini murni menggunakan oklch() dan lch()
const GF_CSS = `
@import url("https://fonts.googleapis.com/css2?family=Geist:wght@300..700&display=swap");

.gf-root {
  --gf-px: 0;
  --gf-py: 0;
  /* Kurva smooth-spike: puncak elastis yang lembut dan perlambatan panjang tanpa stop mendadak */
  --gf-ease: cubic-bezier(0.22, 1, 0.36, 1);
  --gf-spring: cubic-bezier(0.22, 1.28, 0.36, 1);
  --gf-glide: cubic-bezier(0.16, 1, 0.3, 1);
  --gf-hinge: 0deg;
  --gf-lift: 42px;
  --gf-spread: 0px;
  --gf-fan: 0deg;
  --gf-stack: 15px;

  /* Token Warna OKLCH & LCH (Mode Light / Milk Glass) */
  --gf-ink: oklch(0.19 0.005 285);
  --gf-ink-soft: oklch(0.19 0.005 285 / 0.55);
  --gf-focus: oklch(0.64 0.18 258);
  --gf-danger: lch(48% 72 34);
  --gf-shadow-color: oklch(0.21 0.015 264 / 0.34);

  position: relative;
  display: inline-block;
  flex: none;
  vertical-align: top;
  font-family: "Geist", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  font-optical-sizing: auto;
  -webkit-font-smoothing: antialiased;
  -webkit-tap-highlight-color: transparent;
  isolation: isolate;
}
.gf-root[data-tone="dark"] {
  /* Token Warna OKLCH & LCH (Mode Dark / Smoked Glass) */
  --gf-ink: oklch(0.97 0.003 285);
  --gf-ink-soft: oklch(0.97 0.003 285 / 0.58);
  --gf-danger: lch(65% 68 32);
  --gf-shadow-color: lch(0% 0 0 / 0.62);
}
.gf-root:hover, .gf-root:focus-within {
  --gf-hinge: -12deg;
  --gf-lift: -38px;
  --gf-spread: 10px;
  --gf-fan: 1.6deg;
  --gf-stack: 11px;
}
.gf-root[data-open] {
  --gf-hinge: -24deg;
  --gf-lift: -96px;
  --gf-spread: 40px;
  --gf-fan: 5deg;
  --gf-stack: 30px;
}

.gf-stage {
  position: absolute;
  left: 0;
  top: 0;
  width: 340px;
  height: 272px;
  transform-origin: 0 0;
}
.gf-tilt {
  position: absolute;
  inset: 0;
  will-change: transform;
  transform: perspective(1400px) rotateX(calc(var(--gf-py) * -3.4deg)) rotateY(calc(var(--gf-px) * 4.4deg));
}

.gf-shadow {
  position: absolute;
  left: 18px;
  right: 18px;
  bottom: -6px;
  height: 60px;
  border-radius: 40px;
  background: var(--gf-shadow-color);
  filter: blur(22px);
  will-change: transform, opacity;
  transform: translateX(calc(var(--gf-px) * -9px));
  transition: opacity 1s var(--gf-glide), filter 0.9s var(--gf-glide);
}
.gf-root:hover .gf-shadow, .gf-root:focus-within .gf-shadow {
  filter: blur(26px);
}

.gf-back {
  position: absolute;
  inset: 0;
  overflow: hidden;
  background: linear-gradient(180deg, oklch(0.963 0.002 285) 0%, oklch(0.916 0.004 285) 100%);
}
.gf-root[data-tone="dark"] .gf-back {
  background: linear-gradient(180deg, oklch(0.285 0.006 285) 0%, oklch(0.182 0.004 285) 100%);
}
.gf-art {
  position: absolute;
  left: -12px;
  top: -12px;
  max-width: none;
  object-fit: cover;
  will-change: transform;
  transform: translate(calc(var(--gf-px) * -8px), calc(var(--gf-py) * -7px)) scale(1.03);
  transition: opacity 1.2s var(--gf-glide), filter 1.2s var(--gf-glide);
}
canvas.gf-art { opacity: 0; filter: blur(14px) saturate(.6); }
canvas.gf-art[data-ready] { opacity: 1; filter: none; }
.gf-back-sheen {
  position: absolute;
  inset: 0;
  background:
    linear-gradient(180deg, lch(100% 0 0 / 0.22) 0%, lch(100% 0 0 / 0) 22%),
    radial-gradient(120% 80% at 80% 0%, oklch(1 0 0 / 0.16), oklch(1 0 0 / 0) 60%);
  pointer-events: none;
}

.gf-rim {
  position: absolute;
  left: 0;
  top: 0;
  max-width: none;
  overflow: visible;
  pointer-events: none;
  fill: none;
}
.gf-back-rim { width: 340px; height: 272px; }
.gf-back-rim path { stroke: oklch(1 0 0 / 0.45); stroke-width: 1; }
.gf-root[data-tone="dark"] .gf-back-rim path { stroke: lch(100% 0 0 / 0.16); }

/* ---- Kartu File ----------------------------------------------------------- */
.gf-files {
  position: absolute;
  inset: 0;
  z-index: 5;
  pointer-events: none;
  clip-path: inset(-400px -400px 10px -400px);
}
.gf-sheet-slot { display: contents; }
.gf-sheet {
  all: unset;
  box-sizing: border-box;
  position: absolute;
  left: 34px;
  top: 96px;
  width: 272px;
  height: 184px;
  border-radius: 16px;
  overflow: hidden;
  cursor: pointer;
  pointer-events: auto;
  will-change: transform;
  background: linear-gradient(180deg, lch(100% 0 0) 0%, lch(95.5% 0.8 98) 100%);
  box-shadow:
    inset 0 1px 0 oklch(1 0 0 / 0.9),
    0 0 0 .5px oklch(0 0 0 / 0.1),
    0 10px 26px -8px oklch(0.18 0.015 264 / 0.28);
  transform-origin: 50% 100%;
  transform:
    translate(calc(var(--gf-jx) + var(--gf-slot) * var(--gf-spread)), calc(var(--gf-lift) + var(--gf-depth) * var(--gf-stack) * -1))
    rotate(calc(var(--gf-jr) + var(--gf-slot) * var(--gf-fan)));
  transition:
    transform 0.94s var(--gf-spring) calc(var(--gf-depth) * 45ms),
    box-shadow 0.65s var(--gf-glide),
    translate 1.05s var(--gf-glide),
    opacity 1s var(--gf-glide);
}
.gf-root[data-tone="dark"] .gf-sheet {
  background: linear-gradient(180deg, oklch(0.295 0.006 285) 0%, oklch(0.228 0.005 285) 100%);
  box-shadow:
    inset 0 1px 0 lch(100% 0 0 / 0.14),
    0 0 0 .5px lch(100% 0 0 / 0.08),
    0 12px 28px -8px lch(0% 0 0 / 0.7);
}
.gf-sheet--art { background: oklch(0.218 0.005 285); }
.gf-root[data-open] .gf-sheet:hover,
.gf-root[data-open] .gf-sheet:focus-visible {
  transform:
    translate(calc(var(--gf-jx) + var(--gf-slot) * var(--gf-spread)), calc(var(--gf-lift) + var(--gf-depth) * var(--gf-stack) * -1 - 22px))
    rotate(calc(var(--gf-slot) * var(--gf-fan) * .55));
  box-shadow:
    inset 0 1px 0 oklch(1 0 0 / 0.9),
    0 0 0 .5px oklch(0 0 0 / 0.1),
    0 24px 44px -12px oklch(0.18 0.015 264 / 0.44);
  transition:
    transform 0.82s var(--gf-spring),
    box-shadow 0.6s var(--gf-glide);
}
.gf-sheet:focus-visible { outline: 2px solid var(--gf-focus); outline-offset: 2px; }
.gf-sheet-art {
  position: absolute;
  left: 0;
  top: 0;
  width: 272px;
  height: 184px;
  max-width: none;
  object-fit: cover;
  transition: opacity .9s var(--gf-glide), filter .9s var(--gf-glide);
}
canvas.gf-sheet-art { opacity: 0; filter: blur(10px); }
canvas.gf-sheet-art[data-ready] { opacity: 1; filter: none; }
.gf-sheet--art::after {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: linear-gradient(180deg, oklch(0 0 0 / 0.42) 0%, oklch(0 0 0 / 0) 34%);
  box-shadow: inset 0 0 0 1px lch(100% 0 0 / 0.2);
  pointer-events: none;
}
.gf-sheet-head {
  position: absolute;
  left: 14px;
  right: 14px;
  top: 11px;
  z-index: 1;
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  white-space: nowrap;
}
.gf-sheet-name {
  overflow: hidden;
  text-overflow: ellipsis;
  font-family: "Geist", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  font-size: 12.5px;
  font-weight: 540;
  font-variation-settings: "wght" 540;
  letter-spacing: -0.01em;
  color: oklch(0.21 0.006 285);
  transition:
    font-variation-settings 0.65s var(--gf-glide),
    letter-spacing 0.7s var(--gf-spring),
    transform 0.72s var(--gf-spring);
}
.gf-sheet-meta {
  flex: none;
  font-family: "Geist", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  font-variant-numeric: tabular-nums;
  font-size: 10.5px;
  font-weight: 430;
  font-variation-settings: "wght" 430;
  letter-spacing: 0.005em;
  color: oklch(0.21 0.006 285 / 0.54);
  transition:
    opacity 0.55s var(--gf-glide),
    letter-spacing 0.7s var(--gf-glide),
    transform 0.72s var(--gf-spring);
}
.gf-root[data-open] .gf-sheet:hover .gf-sheet-name,
.gf-root[data-open] .gf-sheet:focus-visible .gf-sheet-name {
  font-variation-settings: "wght" 610;
  letter-spacing: -0.02em;
  transform: translateX(2px);
}
.gf-root[data-open] .gf-sheet:hover .gf-sheet-meta,
.gf-root[data-open] .gf-sheet:focus-visible .gf-sheet-meta {
  letter-spacing: 0.02em;
  transform: translateX(-1px);
}
.gf-root[data-tone="dark"] .gf-sheet-name,
.gf-sheet--art .gf-sheet-name { color: oklch(0.985 0 0); }
.gf-root[data-tone="dark"] .gf-sheet-meta,
.gf-sheet--art .gf-sheet-meta { color: oklch(0.985 0 0 / 0.66); }
.gf-lines {
  position: absolute;
  left: 14px;
  right: 14px;
  top: 40px;
  display: flex;
  flex-direction: column;
  gap: 9px;
}
.gf-lines i {
  display: block;
  height: 5px;
  border-radius: 3px;
  background: oklch(0.21 0.006 285 / 0.08);
}
.gf-lines i:first-child { height: 9px; margin-bottom: 4px; background: oklch(0.21 0.006 285 / 0.14); }
.gf-root[data-tone="dark"] .gf-lines i { background: lch(100% 0 0 / 0.08); }
.gf-root[data-tone="dark"] .gf-lines i:first-child { background: lch(100% 0 0 / 0.16); }

.gf-sheet--drop { animation: gf-drop 1.05s var(--gf-glide) both; }
@keyframes gf-drop {
  0% { translate: 0 -190px; rotate: -8deg; opacity: 0; }
  32% { opacity: 1; }
  66% { translate: 0 12px; rotate: 1.2deg; }
  84% { translate: 0 -3px; rotate: -0.3deg; }
  100% { translate: 0 0; rotate: 0deg; opacity: 1; }
}

/* ---- Panel Kaca Depan ----------------------------------------------------- */
.gf-front {
  position: absolute;
  left: 0;
  top: 74px;
  width: 340px;
  height: 198px;
  z-index: 10;
  will-change: transform;
  -webkit-backdrop-filter: blur(22px) saturate(1.5);
  backdrop-filter: blur(22px) saturate(1.5);
  transform-origin: 50% 100%;
  transform: perspective(760px) rotateX(var(--gf-hinge));
  transition: transform 0.96s var(--gf-spring), translate 1.1s var(--gf-glide), opacity 1s var(--gf-glide);
}
.gf-front--bump { animation: gf-bump 0.85s var(--gf-glide) .35s both; }
@keyframes gf-bump {
  0% { scale: 1; }
  34% { scale: 1.02 .972; }
  68% { scale: .994 1.008; }
  86% { scale: 1.002 .998; }
  100% { scale: 1; }
}
.gf-tint {
  position: absolute;
  inset: 0;
  background: linear-gradient(
    180deg,
    oklch(1 0 0 / 0.16) 0%,
    oklch(1 0 0 / 0.5) 42%,
    lch(99% 0 0 / 0.93) 100%
  );
}
.gf-root[data-tone="dark"] .gf-tint {
  background: linear-gradient(
    180deg,
    oklch(0.182 0.004 285 / 0.18) 0%,
    oklch(0.16 0.004 285 / 0.62) 46%,
    oklch(0.125 0.004 285 / 0.94) 100%
  );
}
.gf-spec {
  position: absolute;
  inset: 0;
  background: radial-gradient(
    260px 200px at calc(50% + var(--gf-px) * 46%) calc(30% + var(--gf-py) * 40%),
    lch(100% 0 0 / 0.5),
    lch(100% 0 0 / 0) 70%
  );
  mix-blend-mode: soft-light;
  opacity: .9;
  pointer-events: none;
}
.gf-root[data-tone="dark"] .gf-spec { mix-blend-mode: screen; opacity: .16; }
.gf-front-rim { width: 340px; height: 198px; }
.gf-front-rim path { stroke-width: 2.4; transition: stroke-width 0.5s var(--gf-glide); }
.gf-root[data-tone="dark"] .gf-front-rim { opacity: .55; }

.gf-hit {
  all: unset;
  position: absolute;
  inset: 0;
  z-index: 1;
  cursor: pointer;
}
.gf-hit:focus-visible ~ .gf-label .gf-title {
  text-decoration: underline;
  text-decoration-thickness: 1.5px;
  text-underline-offset: 4px;
}
.gf-front:has(.gf-hit:focus-visible) .gf-front-rim path { stroke-width: 5; }

.gf-label {
  position: absolute;
  z-index: 2;
  display: flex;
  flex-direction: column;
  gap: 3px;
  max-width: 200px;
  pointer-events: none;
  color: var(--gf-ink);
  transition: transform 0.88s var(--gf-spring);
}
.gf-root:hover .gf-label,
.gf-root:focus-within .gf-label {
  transform: translateY(-2px);
}
.gf-root[data-place="bottom-left"] .gf-label { left: 28px; bottom: 32px; }
.gf-root[data-place="top-left"] .gf-label { left: 28px; top: 34px; }
.gf-root[data-place="top-right"] .gf-label { right: 32px; top: 52px; align-items: flex-start; }
.gf-title {
  font-family: "Geist", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  font-size: 18px;
  font-weight: 510;
  font-variation-settings: "wght" 510;
  line-height: 1.15;
  letter-spacing: -0.018em;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  transition:
    font-variation-settings 0.75s var(--gf-glide),
    letter-spacing 0.82s var(--gf-spring),
    transform 0.82s var(--gf-spring);
}
.gf-root:hover .gf-title,
.gf-root:focus-within .gf-title {
  font-variation-settings: "wght" 590;
  letter-spacing: -0.028em;
  transform: translateY(-1px);
}
.gf-meta {
  font-family: "Geist", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  font-variant-numeric: tabular-nums;
  font-size: 12.5px;
  font-weight: 420;
  font-variation-settings: "wght" 420;
  letter-spacing: -0.004em;
  color: var(--gf-ink-soft);
  white-space: nowrap;
  animation: gf-roll 0.7s var(--gf-glide) both;
  transition:
    font-variation-settings 0.75s var(--gf-glide),
    letter-spacing 0.8s var(--gf-spring),
    color 0.6s var(--gf-glide),
    transform 0.85s var(--gf-spring);
}
.gf-root:hover .gf-meta,
.gf-root:focus-within .gf-meta {
  font-variation-settings: "wght" 480;
  letter-spacing: 0.012em;
  color: var(--gf-ink);
  transform: translateY(0.5px);
}
@keyframes gf-roll {
  from { opacity: 0; translate: 0 8px; filter: blur(3px); }
  to { opacity: 1; translate: 0 0; filter: blur(0); }
}

/* ---- Tombol Aksi: + atau ··· ---------------------------------------------- */
.gf-key {
  all: unset;
  box-sizing: border-box;
  position: absolute;
  right: 22px;
  bottom: 22px;
  z-index: 12;
  width: 58px;
  height: 58px;
  border-radius: 18px;
  display: grid;
  place-items: center;
  cursor: pointer;
  transition:
    transform 0.68s var(--gf-spring),
    box-shadow 0.58s var(--gf-glide),
    background 0.45s var(--gf-glide);
}
.gf-key:hover { transform: translateY(-3px) scale(1.035); }
.gf-key:active { transform: translateY(0) scale(.94); transition-duration: .22s; }
.gf-key:focus-visible { outline: 2px solid var(--gf-focus); outline-offset: 3px; }
.gf-key--add {
  color: oklch(1 0 0);
  background: radial-gradient(
    120% 90% at 50% 0%,
    oklch(0.35 0.006 285) 0%,
    oklch(0.182 0.004 285) 55%,
    oklch(0.115 0.003 285) 100%
  );
  box-shadow:
    inset 0 1px 0 lch(100% 0 0 / 0.22),
    inset 0 -3px 8px lch(0% 0 0 / 0.7),
    0 0 0 1px lch(0% 0 0 / 0.75),
    0 14px 22px -8px lch(0% 0 0 / 0.55),
    0 3px 6px -2px lch(0% 0 0 / 0.35);
}
.gf-root[data-tone="dark"] .gf-key--add {
  color: oklch(0.178 0.004 285);
  background: radial-gradient(
    120% 90% at 50% 0%,
    lch(100% 0 0) 0%,
    oklch(0.945 0.003 285) 55%,
    oklch(0.865 0.005 285) 100%
  );
  box-shadow:
    inset 0 1px 0 lch(100% 0 0),
    inset 0 -3px 8px lch(0% 0 0 / 0.14),
    0 0 0 1px lch(0% 0 0 / 0.4),
    0 14px 22px -8px lch(0% 0 0 / 0.7);
}
.gf-key--more {
  color: oklch(0.178 0.004 285);
  background: linear-gradient(180deg, lch(100% 0 0 / 0.92) 0%, oklch(0.916 0.004 285 / 0.82) 100%);
  -webkit-backdrop-filter: blur(10px);
  backdrop-filter: blur(10px);
  box-shadow:
    inset 0 1px 0 lch(100% 0 0),
    inset 0 -2px 4px lch(0% 0 0 / 0.06),
    0 0 0 1px lch(0% 0 0 / 0.16),
    0 10px 18px -8px lch(0% 0 0 / 0.3);
}
.gf-root[data-tone="dark"] .gf-key--more {
  color: oklch(0.97 0.003 285);
  background: linear-gradient(180deg, lch(100% 0 0 / 0.16) 0%, lch(100% 0 0 / 0.06) 100%);
  box-shadow:
    inset 0 1px 0 lch(100% 0 0 / 0.22),
    0 0 0 1px lch(100% 0 0 / 0.1),
    0 10px 18px -8px lch(0% 0 0 / 0.6);
}
.gf-key--more[aria-expanded="true"] { transform: scale(.96); }
.gf-glyph { display: block; max-width: none; fill: none; stroke: currentColor; stroke-linecap: round; }
.gf-glyph--plus { width: 26px; height: 26px; stroke-width: 1.6; animation: gf-turn 0.78s var(--gf-spring); }
.gf-glyph--more { width: 30px; height: 12px; stroke-width: 1.7; }
@keyframes gf-turn { from { rotate: -90deg; } to { rotate: 0deg; } }

/* ---- Menu Konteks --------------------------------------------------------- */
.gf-menu {
  position: absolute;
  right: 22px;
  bottom: 90px;
  z-index: 20;
  min-width: 176px;
  padding: 6px;
  border-radius: 16px;
  display: flex;
  flex-direction: column;
  background: oklch(0.992 0.002 285 / 0.72);
  -webkit-backdrop-filter: blur(24px) saturate(1.6);
  backdrop-filter: blur(24px) saturate(1.6);
  box-shadow:
    inset 0 1px 0 lch(100% 0 0 / 0.9),
    0 0 0 .5px oklch(0 0 0 / 0.14),
    0 24px 48px -16px oklch(0.18 0.015 264 / 0.4);
  transform-origin: 100% 100%;
  opacity: 0;
  visibility: hidden;
  transform: translateY(8px) scale(.92);
  transition: opacity 0.35s var(--gf-glide), transform 0.62s var(--gf-spring), visibility 0s 0.45s;
}
.gf-menu[data-open] { opacity: 1; visibility: visible; transform: none; transition-delay: 0s; }
.gf-root[data-tone="dark"] .gf-menu {
  background: oklch(0.24 0.007 285 / 0.72);
  box-shadow:
    inset 0 1px 0 lch(100% 0 0 / 0.1),
    0 0 0 .5px lch(100% 0 0 / 0.1),
    0 24px 48px -16px lch(0% 0 0 / 0.8);
}
.gf-menu-item {
  all: unset;
  box-sizing: border-box;
  padding: 9px 12px;
  border-radius: 10px;
  font-family: "Geist", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  font-size: 13.5px;
  font-weight: 460;
  font-variation-settings: "wght" 460;
  color: oklch(0.21 0.006 285);
  cursor: pointer;
  transition:
    background 0.32s var(--gf-glide),
    transform 0.55s var(--gf-spring),
    font-variation-settings 0.4s var(--gf-glide);
}
.gf-root[data-tone="dark"] .gf-menu-item { color: oklch(0.968 0.002 285); }
.gf-menu-item:hover, .gf-menu-item:focus-visible {
  background: oklch(0.21 0.006 285 / 0.07);
  transform: translateX(2px);
  font-variation-settings: "wght" 540;
}
.gf-root[data-tone="dark"] .gf-menu-item:hover,
.gf-root[data-tone="dark"] .gf-menu-item:focus-visible { background: lch(100% 0 0 / 0.09); }
.gf-menu-item--danger { color: var(--gf-danger); }

/* ---- Animasi Perakitan Saat Muncul ---------------------------------------- */
.gf-root:not([data-entered]) .gf-back,
.gf-root:not([data-entered]) .gf-back-rim { translate: 0 22px; opacity: 0; }
.gf-root:not([data-entered]) .gf-sheet { translate: 0 -120px; opacity: 0; }
.gf-root:not([data-entered]) .gf-front { translate: 0 46px; opacity: 0; }
.gf-root:not([data-entered]) .gf-key { opacity: 0; scale: .6; }
.gf-root:not([data-entered]) .gf-shadow { opacity: 0; }
.gf-back, .gf-back-rim { transition: translate 1.1s var(--gf-glide), opacity 1s var(--gf-glide); }
.gf-root[data-entered] .gf-sheet {
  transition-delay: calc(var(--gf-depth) * 45ms), 0s, calc(.18s + var(--gf-depth) * 90ms), calc(.18s + var(--gf-depth) * 90ms);
}
.gf-root[data-entered] .gf-front { transition-delay: 0s, .42s, .42s; }
.gf-key {
  transition: transform 0.68s var(--gf-spring), box-shadow 0.58s var(--gf-glide), opacity 0.7s var(--gf-glide) .7s, scale 0.85s var(--gf-spring) .7s;
}

/* ---- Animasi Geist Hover pada Kontrol Demo -------------------------------- */
.gf-demo-pill {
  transition:
    background 0.45s cubic-bezier(0.16, 1, 0.3, 1),
    color 0.45s cubic-bezier(0.16, 1, 0.3, 1),
    transform 0.65s cubic-bezier(0.22, 1.28, 0.36, 1),
    letter-spacing 0.65s cubic-bezier(0.22, 1.28, 0.36, 1),
    font-variation-settings 0.5s cubic-bezier(0.16, 1, 0.3, 1);
  font-variation-settings: "wght" 500;
}
.gf-demo-pill:hover {
  transform: translateY(-1.5px);
  letter-spacing: -0.012em;
  font-variation-settings: "wght" 580;
}
.gf-demo-pill:active {
  transform: translateY(0) scale(0.96);
}
.gf-demo-chip {
  transition:
    transform 0.65s cubic-bezier(0.22, 1.28, 0.36, 1),
    background 0.4s cubic-bezier(0.16, 1, 0.3, 1),
    letter-spacing 0.6s cubic-bezier(0.16, 1, 0.3, 1);
}
.gf-demo-chip:hover {
  transform: translateY(-2px);
  letter-spacing: 0.012em;
}

@media (prefers-reduced-motion: reduce) {
  .gf-root *, .gf-root *::before, .gf-root *::after {
    transition-duration: 0s !important;
    transition-delay: 0s !important;
    animation: none !important;
  }
  .gf-tilt { transform: none; }
}
`

// ---------------------------------------------------------------------------
// Demo Interaktif (Pure OKLCH & LCH Surface)

const PRESET_LIST: { id: ArtPreset; label: string; space: ArtColorSpace }[] = [
  { id: "aurora", label: "Aurora", space: "oklch" },
  { id: "ember", label: "Ember", space: "lch" },
  { id: "dusk", label: "Dusk", space: "oklch" },
  { id: "glacier", label: "Glacier", space: "lch" },
  { id: "verdant", label: "Verdant", space: "oklch" },
]

export default function App() {
  const [deskDark, setDeskDark] = React.useState(false)
  const [selectedPreset, setSelectedPreset] = React.useState<ArtPreset>("aurora")
  const [status, setStatus] = React.useState<string>("Hover untuk memiringkan · Klik untuk membuka · + untuk menambah file")

  const notify = React.useCallback((message: string) => {
    setStatus(message)
  }, [])

  return (
    <div
      style={{
        minHeight: "100svh",
        width: "100%",
        position: "relative",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
        padding: "56px 24px 48px",
        boxSizing: "border-box",
        background: deskDark
          ? "radial-gradient(120% 90% at 50% 0%, oklch(0.2 0.012 270) 0%, lch(6% 2 275) 100%)"
          : "radial-gradient(120% 90% at 50% 0%, lch(99% 0.6 85) 0%, oklch(0.955 0.006 260) 100%)",
        color: deskDark ? "oklch(0.95 0.005 280)" : "oklch(0.2 0.008 280)",
        fontFamily: '"Geist", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
        transition: "background 0.65s cubic-bezier(0.16, 1, 0.3, 1), color 0.65s cubic-bezier(0.16, 1, 0.3, 1)",
      }}
    >
      {/* Pola titik latar belakang menggunakan oklch() */}
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 0,
          pointerEvents: "none",
          backgroundImage: deskDark
            ? "radial-gradient(oklch(0.95 0.008 260 / 0.14) 1.1px, oklch(0 0 0 / 0) 1.4px)"
            : "radial-gradient(oklch(0.22 0.012 260 / 0.15) 1.1px, oklch(0 0 0 / 0) 1.4px)",
          backgroundSize: "22px 22px",
        }}
      />

      {/* Kontrol atas: Toggle Permukaan & Pemilih Preset OKLCH / LCH */}
      <div
        style={{
          position: "relative",
          zIndex: 2,
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "center",
          gap: "10px",
          marginBottom: "44px",
        }}
      >
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "4px",
            padding: "4px",
            borderRadius: "999px",
            background: deskDark ? "oklch(0.24 0.008 275 / 0.72)" : "lch(100% 0 0 / 0.78)",
            border: deskDark ? "1px solid lch(100% 0 0 / 0.1)" : "1px solid oklch(0.2 0.01 275 / 0.1)",
            backdropFilter: "blur(16px)",
            WebkitBackdropFilter: "blur(16px)",
            boxShadow: deskDark
              ? "0 8px 24px -10px lch(0% 0 0 / 0.65)"
              : "0 8px 24px -10px oklch(0.2 0.015 265 / 0.18)",
          }}
        >
          {PRESET_LIST.map((preset) => {
            const active = selectedPreset === preset.id
            const swatch = ART_PRESETS[preset.id].colors[2]
            return (
              <button
                key={preset.id}
                type="button"
                className="gf-demo-pill"
                onClick={() => {
                  setSelectedPreset(preset.id)
                  notify(`Preset "${preset.label}" aktif (${preset.space.toUpperCase()})`)
                }}
                style={{
                  all: "unset",
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "6px 12px",
                  borderRadius: "999px",
                  fontFamily: '"Geist", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
                  fontSize: "12.5px",
                  fontWeight: 500,
                  background: active
                    ? deskDark
                      ? "oklch(0.96 0.004 280)"
                      : "oklch(0.2 0.008 280)"
                    : "oklch(0 0 0 / 0)",
                  color: active
                    ? deskDark
                      ? "oklch(0.18 0.006 280)"
                      : "lch(100% 0 0)"
                    : deskDark
                      ? "oklch(0.84 0.006 280)"
                      : "oklch(0.32 0.008 280)",
                }}
              >
                <span
                  aria-hidden="true"
                  style={{
                    width: "8px",
                    height: "8px",
                    borderRadius: "999px",
                    background: swatch,
                    boxShadow: "0 0 0 1px oklch(0 0 0 / 0.18)",
                  }}
                />
                <span>{preset.label}</span>
                <span
                  style={{
                    fontFamily: '"Geist", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
                    fontVariantNumeric: "tabular-nums",
                    fontSize: "10px",
                    fontWeight: 500,
                    letterSpacing: "0.04em",
                    opacity: active ? 0.72 : 0.55,
                    textTransform: "uppercase",
                  }}
                >
                  {preset.space}
                </span>
              </button>
            )
          })}
        </div>

        <button
          type="button"
          className="gf-demo-pill"
          onClick={() => setDeskDark((d) => !d)}
          style={{
            all: "unset",
            cursor: "pointer",
            display: "inline-flex",
            alignItems: "center",
            gap: "6px",
            padding: "9px 14px",
            borderRadius: "999px",
            fontFamily: '"Geist", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
            fontSize: "12.5px",
            fontWeight: 500,
            background: deskDark ? "oklch(0.24 0.008 275 / 0.72)" : "lch(100% 0 0 / 0.78)",
            color: deskDark ? "oklch(0.94 0.005 280)" : "oklch(0.22 0.008 280)",
            border: deskDark ? "1px solid lch(100% 0 0 / 0.1)" : "1px solid oklch(0.2 0.01 275 / 0.1)",
            backdropFilter: "blur(16px)",
            WebkitBackdropFilter: "blur(16px)",
          }}
        >
          {deskDark ? "Surface: Dark LCH" : "Surface: Light OKLCH"}
        </button>
      </div>

      {/* Tiga Folder Kaca */}
      <div
        style={{
          position: "relative",
          zIndex: 1,
          display: "flex",
          flexWrap: "wrap",
          alignItems: "flex-end",
          justifyContent: "center",
          gap: "44px 52px",
          maxWidth: "1180px",
        }}
      >
        <GlassFolder
          label="My Files"
          art={selectedPreset}
          seed={3}
          appearDelay={0}
          onFileSelect={(file) => notify(`Membuka "${file.name}" dari My Files`)}
          onAdd={(existing) => {
            const presets: ArtPreset[] = ["aurora", "ember", "dusk", "glacier", "verdant"]
            const pick = presets[existing.length % presets.length]
            const file: FolderFile = {
              name: `Study ${existing.length + 1}`,
              meta: `${ART_PRESETS[pick].colorSpace?.toUpperCase()} · Just now`,
              art: existing.length % 2 === 0 ? pick : undefined,
            }
            notify(`Menambahkan "${file.name}" ke My Files`)
            return file
          }}
        />

        <GlassFolder
          label="Archives"
          art="none"
          action="more"
          labelPlacement="top-left"
          appearDelay={140}
          files={[
            { name: "Lookbook 2026", meta: "38 images", art: "dusk" },
            { name: "Invoices", meta: "12 PDFs" },
            { name: "Shoot — Jogja", meta: "RAW · 2.1 GB", art: "ember" },
            { name: "Contract.pdf", meta: "PDF · 320 KB" },
          ]}
          menu={[
            { label: "Rename", onSelect: () => notify('Aksi "Rename" dipilih pada Archives') },
            { label: "Share…", onSelect: () => notify('Aksi "Share…" dipilih pada Archives') },
            { label: "Move to Trash", danger: true, onSelect: () => notify('Aksi "Move to Trash" dipilih pada Archives') },
          ]}
          onFileSelect={(file) => notify(`Membuka "${file.name}" dari Archives`)}
        />

        <GlassFolder
          label="Studio Dark"
          meta="LCH Smoked"
          tone="dark"
          art="ember"
          seed={11}
          action="none"
          labelPlacement="top-right"
          appearDelay={280}
          files={[
            { name: "Stills", meta: "64 images", art: "verdant" },
            { name: "Edit notes", meta: "TXT · 4 KB" },
            { name: "Grade v3", meta: "DRX · 18 MB", art: "glacier" },
          ]}
          onFileSelect={(file) => notify(`Membuka "${file.name}" dari Studio Dark`)}
        />
      </div>

      {/* Palet warna aktif dalam format string oklch() / lch() */}
      <div
        style={{
          position: "relative",
          zIndex: 1,
          marginTop: "48px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: "12px",
        }}
      >
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "center",
            gap: "6px",
          }}
        >
          {ART_PRESETS[selectedPreset].colors.map((c, idx) => (
            <span
              key={c + idx}
              title={c}
              className="gf-demo-chip"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                padding: "4px 10px",
                borderRadius: "999px",
                fontSize: "11px",
                fontFamily: '"Geist", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
                fontVariantNumeric: "tabular-nums",
                fontWeight: 450,
                background: deskDark ? "oklch(0.24 0.006 280 / 0.7)" : "lch(100% 0 0 / 0.72)",
                border: deskDark ? "1px solid lch(100% 0 0 / 0.09)" : "1px solid oklch(0.2 0.01 280 / 0.09)",
                color: deskDark ? "oklch(0.82 0.005 280)" : "oklch(0.36 0.008 280)",
              }}
            >
              <span
                aria-hidden="true"
                style={{
                  width: "10px",
                  height: "10px",
                  borderRadius: "999px",
                  background: c,
                  boxShadow: "inset 0 0 0 1px oklch(0 0 0 / 0.16)",
                }}
              />
              {c}
            </span>
          ))}
        </div>

        <p
          style={{
            margin: 0,
            fontFamily: '"Geist", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
            fontVariantNumeric: "tabular-nums",
            fontSize: "12px",
            fontWeight: 460,
            letterSpacing: "0.02em",
            textAlign: "center",
            color: deskDark ? "oklch(0.72 0.006 280)" : "oklch(0.46 0.008 280)",
          }}
        >
          {status}
        </p>
      </div>
    </div>
  )
}