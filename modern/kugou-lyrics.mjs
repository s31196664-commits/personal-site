import { readFileSync } from "node:fs";
import { inflateSync } from "node:zlib";

export const kugouLyricsPath = "/api/lyrics/kugou";

const config = new URL("kugou-lyrics.local.json", import.meta.url);
let songs = {};
try {
  songs = JSON.parse(readFileSync(config, "utf8"));
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}
const krcKey = Buffer.from("@Gaw^2tGQ61-\xce\xd2ni", "latin1");
const cache = new Map();

async function queryKugou(endpoint, params) {
  const url = new URL(endpoint, "https://lyrics.kugou.com/");
  url.search = new URLSearchParams({ ver: "1", client: "pc", ...params });
  const response = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(4500) });
  if (!response.ok) throw new Error("酷狗歌词服务暂不可用");
  return response.json();
}

function parseKrc(content) {
  const bytes = Buffer.from(content, "base64");
  if (bytes.subarray(0, 4).toString() !== "krc1") return [];
  const encrypted = bytes.subarray(4);
  const compressed = encrypted.map((byte, i) => byte ^ krcKey[i % krcKey.length]);
  const raw = inflateSync(compressed, { maxOutputLength: 1024 * 1024 }).toString("utf8");
  const languageTag = raw.match(/\[language:([^\]]+)\]/)?.[1];
  const translations = languageTag
    ? JSON.parse(Buffer.from(languageTag, "base64").toString("utf8")).content
        ?.find(({ type }) => type === 1)?.lyricContent
    : undefined;
  const offset = Number(raw.match(/\[offset:([+-]?\d+)\]/)?.[1] ?? 0);

  return Array.from(raw.matchAll(/^\[(\d+),\d+\](.*)$/gm), ([, start, line], index) => {
    const original = line.replace(/<\d+,\d+,\d+>/g, "").trim();
    const translation = translations?.[index]?.join("").trim() ?? "";
    return [Math.max(0, (Number(start) + offset) / 1000), original, translation];
  }).sort(([a], [b]) => a - b);
}

async function loadKugouLyrics({ keyword, duration, id }) {
  const data = await queryKugou("search", { man: "yes", keyword, duration });
  const match = data.candidates?.find((candidate) => candidate.id === id && candidate.accesskey);
  if (!match) return [];
  const result = await queryKugou("download", {
    id,
    accesskey: match.accesskey,
    fmt: "krc",
    charset: "utf8",
  });
  return parseKrc(result.content ?? "");
}

export async function serveKugouLyrics(request, response, url) {
  if (request.method !== "GET") {
    response.writeHead(405, { Allow: "GET" }).end();
    return;
  }
  const id = url.searchParams.get("track");
  if (!Object.hasOwn(songs, id)) {
    response.writeHead(404).end();
    return;
  }

  try {
    const pending = cache.get(id) ?? loadKugouLyrics(songs[id]);
    if (!cache.has(id)) cache.set(id, pending);
    const lines = await pending;
    if (!lines.length) {
      cache.delete(id);
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
    response.end(JSON.stringify(lines));
  } catch {
    cache.delete(id);
    response.writeHead(502).end();
  }
}

export function kugouLyricsProxy() {
  function attach(server) {
    server.middlewares.use(kugouLyricsPath, (request, response) =>
      serveKugouLyrics(request, response, new URL(request.url ?? "", "http://localhost")),
    );
  }
  return { name: "kugou-lyrics-proxy", configureServer: attach, configurePreviewServer: attach };
}
