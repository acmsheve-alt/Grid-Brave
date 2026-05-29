import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const root = process.cwd();
const spriteRoot = path.join(root, "public", "assets", "sprites", "jobs");
const outputPath = path.join(root, "src", "client", "spriteFrameBounds.ts");
const SHEETS = ["base-transparent.png", "skills-transparent.png", "effects-transparent.png"];
const COLUMNS = 5;
const ROWS = 5;
const PADDING = 6;

function isForeground(data, index, bg) {
  const alpha = data[index + 3];
  if (alpha <= 10) return false;

  const r = data[index];
  const g = data[index + 1];
  const b = data[index + 2];
  const distance = Math.abs(r - bg.r) + Math.abs(g - bg.g) + Math.abs(b - bg.b);

  return alpha < 245 || distance > 42;
}

function sampleBackground(data, width, sx, sy, sw, sh) {
  const samples = [
    [sx + 1, sy + 1],
    [sx + sw - 2, sy + 1],
    [sx + 1, sy + sh - 2],
    [sx + sw - 2, sy + sh - 2]
  ];
  const colors = samples.map(([x, y]) => {
    const index = (Math.max(0, Math.floor(y)) * width + Math.max(0, Math.floor(x))) * 4;
    return { r: data[index], g: data[index + 1], b: data[index + 2] };
  });
  return {
    r: Math.round(colors.reduce((sum, color) => sum + color.r, 0) / colors.length),
    g: Math.round(colors.reduce((sum, color) => sum + color.g, 0) / colors.length),
    b: Math.round(colors.reduce((sum, color) => sum + color.b, 0) / colors.length)
  };
}

function frameBounds(data, width, sheetHeight, row, column) {
  const cellW = width / COLUMNS;
  const cellH = sheetHeight / ROWS;
  const sx = Math.round(column * cellW);
  const sy = Math.round(row * cellH);
  const ex = Math.round((column + 1) * cellW);
  const ey = Math.round((row + 1) * cellH);
  const w = ex - sx;
  const h = ey - sy;
  const bg = sampleBackground(data, width, sx, sy, w, h);
  const visited = new Uint8Array(w * h);
  const components = [];

  for (let localY = 0; localY < h; localY += 1) {
    for (let localX = 0; localX < w; localX += 1) {
      const localIndex = localY * w + localX;
      if (visited[localIndex]) continue;

      const x = sx + localX;
      const y = sy + localY;
      const pixelIndex = (y * width + x) * 4;
      if (!isForeground(data, pixelIndex, bg)) {
        visited[localIndex] = 1;
        continue;
      }

      let minX = localX;
      let minY = localY;
      let maxX = localX;
      let maxY = localY;
      let area = 0;
      const queue = [localIndex];
      visited[localIndex] = 1;

      for (let cursor = 0; cursor < queue.length; cursor += 1) {
        const current = queue[cursor];
        const cx = current % w;
        const cy = Math.floor(current / w);
        area += 1;
        minX = Math.min(minX, cx);
        minY = Math.min(minY, cy);
        maxX = Math.max(maxX, cx);
        maxY = Math.max(maxY, cy);

        const neighbors = [
          [cx - 1, cy],
          [cx + 1, cy],
          [cx, cy - 1],
          [cx, cy + 1]
        ];
        for (const [nx, ny] of neighbors) {
          if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
          const neighborIndex = ny * w + nx;
          if (visited[neighborIndex]) continue;
          const absoluteIndex = ((sy + ny) * width + (sx + nx)) * 4;
          if (!isForeground(data, absoluteIndex, bg)) {
            visited[neighborIndex] = 1;
            continue;
          }
          visited[neighborIndex] = 1;
          queue.push(neighborIndex);
        }
      }

      components.push({ minX, minY, maxX, maxY, area });
    }
  }

  if (components.length === 0) {
    return { x: 0, y: 0, w, h, anchorX: Math.round(w / 2), footY: h };
  }

  const largest = Math.max(...components.map((component) => component.area));
  const meaningful = components.filter((component) => component.area >= Math.max(10, largest * 0.012));
  const componentMinX = Math.min(...meaningful.map((component) => component.minX));
  const componentMinY = Math.min(...meaningful.map((component) => component.minY));
  const componentMaxX = Math.max(...meaningful.map((component) => component.maxX));
  const componentMaxY = Math.max(...meaningful.map((component) => component.maxY));
  const minX = Math.max(0, componentMinX - PADDING);
  const minY = Math.max(0, componentMinY - PADDING);
  const maxX = Math.min(w - 1, componentMaxX + PADDING);
  const maxY = Math.min(h - 1, componentMaxY + PADDING);

  return {
    x: minX,
    y: minY,
    w: maxX - minX + 1,
    h: maxY - minY + 1,
    anchorX: Math.round((minX + maxX) / 2),
    footY: componentMaxY + 1
  };
}

async function analyzeSheet(filePath) {
  const image = sharp(filePath).ensureAlpha();
  const metadata = await image.metadata();
  const { data, info } = await image.raw().toBuffer({ resolveWithObject: true });
  const frames = [];

  for (let row = 0; row < ROWS; row += 1) {
    const rowFrames = [];
    for (let column = 0; column < COLUMNS; column += 1) {
      rowFrames.push(frameBounds(data, info.width, info.height, row, column));
    }
    frames.push(rowFrames);
  }

  return {
    width: metadata.width,
    height: metadata.height,
    columns: COLUMNS,
    rows: ROWS,
    frames
  };
}

async function main() {
  const entries = await readdir(spriteRoot, { withFileTypes: true });
  const jobs = entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort();
  const output = {};

  for (const job of jobs) {
    const jobPath = path.join(spriteRoot, job);
    const manifestPath = path.join(jobPath, "manifest.json");
    try {
      await readFile(manifestPath, "utf8");
    } catch {
      continue;
    }

    output[job] = {};
    for (const sheet of SHEETS) {
      const filePath = path.join(jobPath, sheet);
      try {
        output[job][sheet.replace("-transparent.png", "")] = await analyzeSheet(filePath);
      } catch {
        // Some placeholder jobs intentionally do not have sprite sheets yet.
      }
    }
  }

  const contents = `export type SpriteFrameBounds = {
  x: number;
  y: number;
  w: number;
  h: number;
  anchorX: number;
  footY: number;
};

export type SpriteSheetBounds = {
  width: number;
  height: number;
  columns: number;
  rows: number;
  frames: SpriteFrameBounds[][];
};

export const SPRITE_FRAME_BOUNDS = ${JSON.stringify(output, null, 2)} as const satisfies Record<string, Partial<Record<"base" | "skills" | "effects", SpriteSheetBounds>>>;
`;
  await writeFile(outputPath, contents, "utf8");
  console.log(`Generated ${path.relative(root, outputPath)} for ${Object.keys(output).length} jobs.`);
}

await main();
