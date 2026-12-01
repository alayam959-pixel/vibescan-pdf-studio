export type FilterId = "original" | "magic" | "bw" | "gray" | "shadow";

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
}
export const fileToDataUrl = (f: Blob) => new Promise<string>((res) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.readAsDataURL(f); });

/** Auto-crop: finds the bright document area against a darker background and trims to it. */
export function autoCrop(img: HTMLImageElement, maxSide = 2000): HTMLCanvasElement {
  const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
  const w = Math.round(img.width * scale), h = Math.round(img.height * scale);
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const ctx = c.getContext("2d")!; ctx.drawImage(img, 0, 0, w, h);
  const d = ctx.getImageData(0, 0, w, h).data;
  let sum = 0; for (let i = 0; i < d.length; i += 16) sum += (d[i]! + d[i + 1]! + d[i + 2]!) / 3;
  const mean = sum / (d.length / 16);
  const bright = (x: number, y: number) => { const i = (y * w + x) * 4; return (d[i]! + d[i + 1]! + d[i + 2]!) / 3 > mean; };
  const rowFrac = (y: number) => { let n = 0; for (let x = 0; x < w; x += 4) if (bright(x, y)) n++; return n / (w / 4); };
  const colFrac = (x: number) => { let n = 0; for (let y = 0; y < h; y += 4) if (bright(x, y)) n++; return n / (h / 4); };
  let top = 0, bottom = h - 1, left = 0, right = w - 1;
  while (top < h / 3 && rowFrac(top) < 0.5) top++;
  while (bottom > (2 * h) / 3 && rowFrac(bottom) < 0.5) bottom--;
  while (left < w / 3 && colFrac(left) < 0.5) left++;
  while (right > (2 * w) / 3 && colFrac(right) < 0.5) right--;
  const cw = right - left, ch = bottom - top;
  if (cw < w * 0.4 || ch < h * 0.4) return c;
  const out = document.createElement("canvas"); out.width = cw; out.height = ch;
  out.getContext("2d")!.drawImage(c, left, top, cw, ch, 0, 0, cw, ch);
  return out;
}

export function applyFilter(src: HTMLCanvasElement, f: FilterId): HTMLCanvasElement {
  const c = document.createElement("canvas"); c.width = src.width; c.height = src.height;
  const ctx = c.getContext("2d")!; ctx.drawImage(src, 0, 0);
  if (f === "original") return c;
  const im = ctx.getImageData(0, 0, c.width, c.height); const d = im.data;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i]!, g = d[i + 1]!, b = d[i + 2]!;
    const l = 0.299 * r + 0.587 * g + 0.114 * b;
    if (f === "gray") { d[i] = d[i + 1] = d[i + 2] = l; }
    else if (f === "bw") { const v = l > 140 ? 255 : 0; d[i] = d[i + 1] = d[i + 2] = v; }
    else if (f === "magic") {
      const k = 1.35; const adj = (v: number) => Math.max(0, Math.min(255, (v - 128) * k + 128 + 18));
      d[i] = adj(r); d[i + 1] = adj(g); d[i + 2] = adj(b);
    } else if (f === "shadow") {
      const lift = (v: number) => Math.min(255, v + (255 - l) * 0.55);
      const wv = l > 110 ? 255 : null;
      d[i] = wv ?? lift(r); d[i + 1] = wv ?? lift(g); d[i + 2] = wv ?? lift(b);
    }
  }
  ctx.putImageData(im, 0, 0);
  return c;
}
