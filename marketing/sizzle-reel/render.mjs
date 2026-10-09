// Renders index.html to MP4, frame by frame, so motion is perfectly smooth
// regardless of machine speed.
//
//   node render.mjs                      # out/discovery-dojo-sizzle.mp4 (+ music if music.mp3 exists)
//   node render.mjs --fps 60
//   node render.mjs --stills 3,15.5,39   # PNG stills to out/ for review
//
// Needs Playwright (Chromium) and ffmpeg on PATH.
import { spawn } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const here = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.join(here, "out");
mkdirSync(outDir, { recursive: true });

const args = process.argv.slice(2);
const flag = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i === -1 ? fallback : args[i + 1];
};
const fps = Number(flag("fps", 30));
const stills = flag("stills", null);

const browser = await chromium.launch(
  process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}
);
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
await page.goto(pathToFileURL(path.join(here, "index.html")).href + "#render", {
  waitUntil: "networkidle",
});
await page.evaluate(async () => {
  await document.fonts.ready;
  await Promise.all([...document.images].map((img) => img.decode().catch(() => {})));
});
const duration = await page.evaluate(() => window.__duration);
const stage = page.locator("#stage");

async function frameAt(t) {
  await page.evaluate((time) => window.__render(time), t);
  return stage.screenshot({ type: "png", animations: "disabled" });
}

if (stills) {
  for (const t of stills.split(",").map(Number)) {
    const file = path.join(outDir, `still-${t.toFixed(2)}.png`);
    await page.evaluate((time) => window.__render(time), t);
    await stage.screenshot({ path: file });
    console.log(file);
  }
  await browser.close();
  process.exit(0);
}

const silent = path.join(outDir, "discovery-dojo-sizzle-silent.mp4");
const ffmpeg = spawn(
  "ffmpeg",
  ["-y", "-f", "image2pipe", "-framerate", String(fps), "-i", "-",
    "-c:v", "libx264", "-preset", "slow", "-crf", "18", "-pix_fmt", "yuv420p",
    "-movflags", "+faststart", silent],
  { stdio: ["pipe", "ignore", "inherit"] }
);
const total = Math.round(duration * fps);
for (let i = 0; i < total; i++) {
  const png = await frameAt(i / fps);
  if (!ffmpeg.stdin.write(png)) await new Promise((r) => ffmpeg.stdin.once("drain", r));
  if (i % fps === 0) process.stdout.write(`\r${(i / fps).toFixed(0)}s / ${duration}s`);
}
ffmpeg.stdin.end();
await new Promise((r) => ffmpeg.on("close", r));
await browser.close();
console.log(`\n${silent}`);

const music = path.join(here, "music.mp3");
if (existsSync(music)) {
  const final = path.join(outDir, "discovery-dojo-sizzle.mp4");
  await new Promise((resolve, reject) => {
    const mux = spawn(
      "ffmpeg",
      ["-y", "-i", silent, "-i", music, "-c:v", "copy", "-c:a", "aac", "-b:a", "192k",
        "-shortest", "-movflags", "+faststart", final],
      { stdio: ["ignore", "ignore", "inherit"] }
    );
    mux.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg exited ${code}`))));
  });
  console.log(final);
}
