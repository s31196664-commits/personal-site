import { createReadStream } from "node:fs";
import { readFile, realpath, stat } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, isAbsolute, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { amapWeatherPath, weatherHandler } from "./amap-weather-proxy.mjs";
import { kugouLyricsPath, serveKugouLyrics } from "./kugou-lyrics.mjs";

const configText = await readFile(new URL(".env.local", import.meta.url), "utf8").catch((error) => {
  if (error.code === "ENOENT") return "";
  throw error;
});
const options = Object.fromEntries(
  [...configText.matchAll(/^([A-Z_]+)\s*=([^\r\n]*)$/gm)].map(([, key, value]) => [key, value.trim().replace(/^(["\'])(.*)\1$/, "$2")]),
);
const serveWeather = weatherHandler(options.AMAP_WEATHER_KEY, options.AMAP_WEATHER_SECRET);
const site = await realpath(fileURLToPath(new URL("dist/", import.meta.url)));
const port = Number(process.env.KK_HOMEPAGE_PORT ?? 3000);
const host = "127.0.0.1";
const types = {
  ".css": "text/css",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".js": "application/javascript",
  ".json": "application/json",
  ".mp3": "audio/mpeg",
  ".mp4": "video/mp4",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ttf": "font/ttf",
  ".webmanifest": "application/manifest+json",
  ".webp": "image/webp",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};

function withinSite(file) {
  const name = relative(site, file);
  return !isAbsolute(name) && !name.startsWith("..");
}

function readRange(value, size) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(value);
  if (!match || (!match[1] && !match[2]) || size === 0) return null;
  const [, first, last] = match;
  const start = first ? Number(first) : Math.max(0, size - Number(last));
  const end = first && last ? Math.min(Number(last), size - 1) : size - 1;
  return start <= end && start < size ? { start, end } : null;
}

async function serveFile(request, response, pathname) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405, { Allow: "GET, HEAD" }).end();
    return;
  }
  const path = decodeURIComponent(pathname);
  if (path.includes("\\") || path.includes("\0") || path.split("/").some((name) => name.startsWith("."))) {
    response.writeHead(404).end();
    return;
  }
  const candidate = resolve(site, `.${path === "/" ? "/index.html" : path}`);
  if (!withinSite(candidate)) {
    response.writeHead(404).end();
    return;
  }
  const file = await realpath(candidate).catch(() => null);
  const info = file && withinSite(file) ? await stat(file).catch(() => null) : null;
  if (!info?.isFile()) {
    response.writeHead(404).end();
    return;
  }

  const { size } = info;
  const headers = {
    "Accept-Ranges": "bytes",
    "Content-Type": types[extname(file).toLowerCase()] ?? "application/octet-stream",
    "Content-Length": size,
    "Cache-Control": path.startsWith("/media/") ? "public, max-age=3600" : "no-cache",
  };
  let range;
  if (request.headers.range) {
    range = readRange(request.headers.range, size);
    if (!range) {
      response.writeHead(416, { "Content-Range": `bytes */${size}` }).end();
      return;
    }
    headers["Content-Range"] = `bytes ${range.start}-${range.end}/${size}`;
    headers["Content-Length"] = range.end - range.start + 1;
  }
  response.writeHead(range ? 206 : 200, headers);
  if (request.method === "HEAD") {
    response.end();
    return;
  }
  const stream = createReadStream(file, range);
  response.on("close", () => stream.destroy());
  stream.on("error", () => response.destroy());
  stream.pipe(response);
}

const server = createServer(async (request, response) => {
  try {
    const url = new URL(request.url ?? "", "http://localhost");
    if (url.pathname === amapWeatherPath) await serveWeather(request, response);
    else if (url.pathname === kugouLyricsPath) await serveKugouLyrics(request, response, url);
    else await serveFile(request, response, url.pathname);
  } catch {
    if (!response.headersSent) response.writeHead(500);
    response.end();
  }
});

server.on("error", ({ code }) => {
  console.error(code === "EADDRINUSE" ? `Port ${port} is already in use.` : code);
  process.exitCode = 1;
});
server.listen(port, host, () => console.log(`KK homepage: http://${host}:${port}/`));
