import { useEffect, useRef } from "react"

/** Barevné varianty pozadí hlavičky katalogu (?hlavicka=noc|duha|fialova|modra|pastel). */
export const PAPER_VARIANTS = {
  noc: {
    bg: "#06051A",
    sheets: ["#F8F7F4", "#E1E6F8", "#B4C3F0", "#6482DC", "#1E32A0", "#0A093C"],
  },
  duha: {
    bg: "#0B0A24",
    sheets: ["#FF2E43", "#FF8A3D", "#FFD23F", "#3DDC97", "#3466FF", "#8B5CF6", "#FF6FB5"],
  },
  fialova: {
    bg: "#4A43E8",
    sheets: ["#FFFFFF", "#E4E1FF", "#B9B3FF", "#FFAE8A", "#2A22B8", "#FFD23F"],
  },
  modra: {
    bg: "#001161",
    sheets: ["#FFAE8A", "#FFD23F", "#7FE0C4", "#9FB4FF", "#FF6FB5", "#FFFFFF"],
  },
  pastel: {
    bg: "#1B1446",
    sheets: ["#FFD6E0", "#FFE8B0", "#C9F2DF", "#CFE0FF", "#E3D4FF", "#FFC9B0"],
  },
} as const

export type PaperVariant = keyof typeof PAPER_VARIANTS

function hexToRgba(hex: string, a: number) {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`
}
const A4_RATIO = 1.4142

/** Plátno s létajícími „listy A4“, mřížkou a částicemi — převzato z přihlášení do Laioutu (vividbooks-ultra), vyplní rodiče. */
export function LaioutPaperCanvas({ variant = "noc" }: { variant?: PaperVariant }) {
  const palette = PAPER_VARIANTS[variant] ?? PAPER_VARIANTS.noc
  const BG = palette.bg
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return

    let W = 0
    let H = 0
    let raf = 0

    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    const host = canvas.parentElement ?? canvas
    function resize() {
      W = canvas.width = host.clientWidth
      H = canvas.height = host.clientHeight
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(host)

    class Sheet {
      big: boolean
      w!: number
      h!: number
      x!: number
      y!: number
      vx!: number
      vy!: number
      angle!: number
      vangle!: number
      phase!: number
      freq!: number
      alpha!: number
      tint!: "blue" | "white"
      colorIndex!: number
      accent!: string

      constructor() {
        this.big = false
        this.init(true)
      }

      init(randomY = false) {
        this.big = Math.random() > 0.45
        if (this.big) {
          this.w = (130 + Math.random() * 90) * Math.min(1, W / 1000)
        } else {
          this.w = (60 + Math.random() * 50) * Math.min(1, W / 1000)
        }
        this.h = this.w * A4_RATIO
        this.x = Math.random() * W
        this.y = randomY ? Math.random() * (H + this.h) - this.h : H + this.h + 20
        this.vx = (Math.random() - 0.5) * 0.25
        this.vy = -(0.25 + Math.random() * 0.45)
        this.angle = (Math.random() - 0.5) * 0.45
        this.vangle = (Math.random() - 0.5) * 0.0015
        this.phase = Math.random() * Math.PI * 2
        this.freq = 0.0004 + Math.random() * 0.0008
        this.alpha = this.big ? 1.0 : 0.12 + Math.random() * 0.18
        this.tint = Math.random() > 0.5 ? "blue" : "white"
        this.accent = palette.sheets[Math.floor(Math.random() * palette.sheets.length)]
        this.colorIndex = Math.random()
      }

      update(t: number) {
        this.x += this.vx + Math.sin(t * this.freq + this.phase) * 0.2
        this.y += this.vy
        this.angle += this.vangle
        if (this.y < -this.h - 60) this.init(false)
      }

      draw(c: CanvasRenderingContext2D) {
        const w = this.w
        const h = this.h
        c.save()
        c.translate(this.x, this.y)
        c.rotate(this.angle)
        c.globalAlpha = this.alpha

        if (this.big) {
          const sheetColors = palette.sheets
          c.save()
          c.globalAlpha = 0.12
          c.fillStyle = "rgba(0,0,0,0.5)"
          c.beginPath()
          c.roundRect(-w / 2 + 3, -h / 2 + 5, w, h, 2)
          c.fill()
          c.restore()

          c.fillStyle = sheetColors[Math.floor(this.colorIndex * sheetColors.length)]
          c.strokeStyle = "rgba(255,255,255,0.08)"
          c.lineWidth = 0.5
          c.beginPath()
          c.roundRect(-w / 2, -h / 2, w, h, 2)
          c.fill()
          c.stroke()
        } else {
          c.strokeStyle =
            this.tint === "blue" ? hexToRgba(this.accent, 0.6) : "rgba(255, 255, 255, 0.25)"
          c.fillStyle =
            this.tint === "blue" ? hexToRgba(this.accent, 0.08) : "rgba(255,255,255,0.04)"
          c.lineWidth = 0.5
          c.beginPath()
          c.roundRect(-w / 2, -h / 2, w, h, 2)
          c.fill()
          c.stroke()

          c.strokeStyle =
            this.tint === "blue" ? hexToRgba(this.accent, 0.4) : "rgba(255,255,255,0.18)"
          const lpad = w * 0.15
          const lw = w - lpad * 2
          const lh = h - lpad * 2
          for (let i = 1; i <= 4; i++) {
            const ly = -h / 2 + lpad + i * (lh / 5)
            const ll = lw * (0.4 + Math.random() * 0.5)
            c.beginPath()
            c.moveTo(-w / 2 + lpad, ly)
            c.lineTo(-w / 2 + lpad + ll, ly)
            c.stroke()
          }
        }

        c.restore()
      }
    }

    class Particle {
      x!: number
      y!: number
      vy!: number
      vx!: number
      r!: number
      alpha!: number
      color!: string
      phase!: number

      constructor() {
        this.reset(true)
      }

      reset(init = false) {
        this.x = Math.random() * W
        this.y = init ? Math.random() * H : H + 5
        this.vy = -(0.1 + Math.random() * 0.25)
        this.vx = (Math.random() - 0.5) * 0.08
        this.r = 0.8 + Math.random() * 1.2
        this.alpha = 0.08 + Math.random() * 0.2
        this.color = Math.random() > 0.5 ? palette.sheets[Math.floor(Math.random() * palette.sheets.length)] : "#ffffff"
        this.phase = Math.random() * Math.PI * 2
      }

      update(t: number) {
        this.x += this.vx + Math.sin(t * 0.0008 + this.phase) * 0.06
        this.y += this.vy
        if (this.y < -10) this.reset()
      }

      draw(c: CanvasRenderingContext2D) {
        c.save()
        c.globalAlpha = this.alpha
        c.fillStyle = this.color
        c.beginPath()
        c.arc(this.x, this.y, this.r, 0, Math.PI * 2)
        c.fill()
        c.restore()
      }
    }

    function drawGrid(t: number) {
      const g = 64
      const shift = (t * 0.015) % g
      ctx.save()
      ctx.strokeStyle = "rgba(255,255,255,0.05)"
      ctx.lineWidth = 0.5
      for (let x = -shift; x < W + g; x += g) {
        ctx.beginPath()
        ctx.moveTo(x, 0)
        ctx.lineTo(x, H)
        ctx.stroke()
      }
      for (let y = -shift; y < H + g; y += g) {
        ctx.beginPath()
        ctx.moveTo(0, y)
        ctx.lineTo(W, y)
        ctx.stroke()
      }
      ctx.restore()
    }

    const sheets = Array.from({ length: Math.max(6, Math.min(16, Math.round((W * H) / 30000))) }, () => new Sheet())
    const particles = Array.from({ length: 40 }, () => new Particle())
    sheets.sort((a, b) => (a.big ? 1 : -1) - (b.big ? 1 : -1))

    let t = 0
    function draw() {
      t++
      ctx.fillStyle = BG
      ctx.fillRect(0, 0, W, H)
      drawGrid(t)
      particles.forEach((p) => {
        p.update(t)
        p.draw(ctx)
      })
      sheets.forEach((s) => {
        s.update(t)
        s.draw(ctx)
      })
      if (!reduceMotion) raf = requestAnimationFrame(draw)
    }
    draw()

    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
    }
  }, [variant])

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none absolute inset-0 z-0 h-full w-full"
      aria-hidden
    />
  )
}
