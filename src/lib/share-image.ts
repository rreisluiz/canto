import { LAMBDA } from "@/components/Logo";

// The square image of "Compartilhar", drawn on a <canvas>: petróleo, the
// large Λ behind, the sentence in Marcellus, who said it, and the symbol.
// Always the light theme's petróleo: it leaves the app.
const SIZE = 1080;
const MARGIN = 96;
const BAND = "#0B5351";
const GOLD = "#E2B75F";

/** The words in lines no wider than `width`. */
function wrapWords(ctx: CanvasRenderingContext2D, text: string, width: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > width) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  return line ? [...lines, line] : lines;
}

/** Λ and its three dots, `height` tall, with its left foot at x and its base at y. */
function symbol(ctx: CanvasRenderingContext2D, x: number, y: number, height: number, ink: string, dots: string) {
  ctx.save();
  const scale = height / 1475;
  ctx.translate(x - 1374 * scale, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = ink;
  ctx.fill(new Path2D(LAMBDA));
  ctx.fillStyle = dots;
  for (const cx of [1499, 2089, 2679]) {
    ctx.beginPath();
    ctx.arc(cx, 290, 150, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export async function drawShareImage(canvas: HTMLCanvasElement, quote: string, signature: string) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  // next/font gives the families generated names: read them from the page.
  const root = getComputedStyle(document.documentElement);
  const display = root.getPropertyValue("--font-marcellus").trim() || "serif";
  const text = root.getPropertyValue("--font-ysabeau").trim() || "sans-serif";
  await Promise.all([
    document.fonts.load(`80px ${display}`),
    document.fonts.load(`700 36px ${text}`),
  ]).catch(() => {});

  ctx.fillStyle = BAND;
  ctx.fillRect(0, 0, SIZE, SIZE);
  symbol(ctx, 250, 800, 960, "rgba(255,255,255,.06)", "rgba(255,255,255,.06)");

  ctx.fillStyle = "#FFFFFF";
  ctx.textBaseline = "alphabetic";
  let size = 92;
  let lines: string[] = [];
  for (; size > 44; size -= 4) {
    ctx.font = `${size}px ${display}`;
    lines = wrapWords(ctx, quote, SIZE - MARGIN * 2);
    if (lines.length * size * 1.22 <= 680) break;
  }
  lines.forEach((line, i) => ctx.fillText(line, MARGIN, MARGIN + size + i * size * 1.22));

  ctx.font = `700 38px ${text}`;
  ctx.fillText(signature, MARGIN, SIZE - MARGIN, SIZE - MARGIN * 2 - 130);
  symbol(ctx, SIZE - MARGIN - 84, SIZE - MARGIN - 26, 86, "#FFFFFF", GOLD);
}
