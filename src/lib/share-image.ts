import { EPOPEIA, LAMBDA } from "@/components/Logo";

// The square image of "Compartilhar", drawn on a <canvas>: petróleo, the
// large Λ behind, the sentence in Marcellus, who said it, and Epopeia's symbol.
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

/** The large Λ of the name, `height` tall, with its left foot at x and its base at y. */
function bigLambda(ctx: CanvasRenderingContext2D, x: number, y: number, height: number) {
  ctx.save();
  const scale = height / 1475;
  ctx.translate(x - 1374 * scale, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = "rgba(255,255,255,.06)";
  ctx.fill(new Path2D(LAMBDA));
  ctx.restore();
}

/** Epopeia's symbol, `height` tall, its bottom right corner at x and y. */
function epopeiaMark(ctx: CanvasRenderingContext2D, x: number, y: number, height: number) {
  ctx.save();
  const scale = height / 330;
  ctx.translate(x - 672 * scale, y - 460 * scale);
  ctx.scale(scale, scale);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill(new Path2D(EPOPEIA.letter));
  ctx.fillStyle = GOLD;
  for (const { cx, cy, r } of EPOPEIA.dots) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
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
  bigLambda(ctx, 250, 800, 960);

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
  epopeiaMark(ctx, SIZE - MARGIN, SIZE - MARGIN, 104);
}
