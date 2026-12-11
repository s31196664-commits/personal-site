const localLyrics = import.meta.glob("../assets/lyrics/*.lrc", { as: "raw" });
const matchCache = new Map();
const timestamp = /\[(\d+):([0-5]?\d)(?:[.:](\d{1,3}))?\]/g;

export function parseLrc(text) {
  const offset = Number(text.match(/^\s*\[offset:([+-]?\d+)\]/im)?.[1] ?? 0) / 1000;
  const lines = new Map();
  for (const row of text.split(/\r?\n/)) {
    const content = row
      .replace(timestamp, "")
      .replace(/<\d+:\d{2}(?:\.\d+)?>/g, "")
      .trim();
    for (const [, minutes, seconds, fraction] of row.matchAll(timestamp)) {
      const time = Math.max(
        0,
        Number(minutes) * 60 + Number(seconds) + Number(`0.${fraction ?? 0}`) + offset,
      );
      if (!lines.get(time)) lines.set(time, content);
    }
  }
  return [...lines].sort(([a], [b]) => a - b);
}

export function lyricIndexAt(lines, seconds) {
  let start = 0;
  let end = lines.length;
  while (start < end) {
    const mid = Math.floor((start + end) / 2);
    if (lines[mid][0] <= seconds) start = mid + 1;
    else end = mid;
  }
  return start - 1;
}

function normalize(value) {
  return (value ?? "")
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, "");
}

function splitArtists(value) {
  return value
    .split(/[,、，;&；]|\s+(?:and|x|feat\.?|ft\.?)\s+/i)
    .map((name) => name.trim())
    .filter(Boolean);
}

function titleWithoutGuest(value = "") {
  return value
    .replace(/\s*\(\s*(?:feat\.?|ft\.?|featuring)\s+[^)]*\)/gi, "")
    .replace(/\s*\[\s*(?:feat\.?|ft\.?|featuring)\s+[^\]]*\]/gi, "")
    .replace(/(?:\s+[-–—])?\s+(?:feat\.?|ft\.?|featuring)\s+.*$/i, "")
    .trim();
}

function artistAliases(name) {
  const han = name.match(/\p{Script=Han}{2,}/u)?.[0];
  const latin = name.match(/[a-z]{3,}/i)?.[0];
  return han && latin ? [normalize(name), normalize(han), normalize(latin)] : [normalize(name)];
}

function selectMatch(records, title, artists, duration) {
  const canonicalTitle = normalize(title);
  const artistBands = artists.map(artistAliases);
  return (records ?? [])
    .filter((candidate) => candidate.syncedLyrics && Math.abs(candidate.duration - duration) <= 3)
    .filter(
      (candidate) =>
        normalize(titleWithoutGuest(candidate.trackName ?? candidate.name)) === canonicalTitle,
    )
    .map((candidate) => {
      const haystack = normalize(candidate.artistName);
      const score = artistBands.filter((aliases) =>
        aliases.some((alias) => haystack.includes(alias)),
      ).length;
      return { candidate, score };
    })
    .filter(({ score }) => score > 0)
    .sort(
      (a, b) =>
        b.score - a.score ||
        Math.abs(a.candidate.duration - duration) - Math.abs(b.candidate.duration - duration),
    )[0]?.candidate;
}

async function lookup(path, params, signal) {
  const response = await fetch(`https://lrclib.net/api/${path}?${new URLSearchParams(params)}`, {
    signal,
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`歌词查询 HTTP ${response.status}`);
  return response.json();
}

async function lookupKugou(track, signal) {
  try {
    const response = await fetch(`/api/lyrics/kugou?track=${track.id}`, {
      signal: AbortSignal.any([signal, AbortSignal.timeout(5500)]),
    });
    if (response.ok) return await response.json();
  } catch (error) {
    if (signal.aborted) throw error;
  }
  return [];
}

export async function loadLyrics(track, seconds, signal) {
  const duration = Math.round(seconds);
  const cacheKey = `${track.id}:${duration}`;
  if (matchCache.has(cacheKey)) return matchCache.get(cacheKey);

  const local = localLyrics[`../assets/lyrics/${track.id}.lrc`];
  if (local) {
    const translation = localLyrics[`../assets/lyrics/${track.id}.zh.lrc`];
    const [originalText, translatedText] = await Promise.all([local(), translation?.()]);
    const byTime = new Map(parseLrc(translatedText ?? ""));
    const lines = parseLrc(originalText).map(([time, text]) => [time, text, byTime.get(time) ?? ""]);
    matchCache.set(cacheKey, lines);
    return lines;
  }

  if (track.localLyricsOnly) return [];

  if (track.kugouLyrics) {
    const lines = await lookupKugou(track, signal);
    if (Array.isArray(lines) && lines.some(([, text]) => text)) {
      matchCache.set(cacheKey, lines);
      return lines;
    }
  }

  if (track.lrclibId) {
    const candidate = await lookup(`get/${track.lrclibId}`, {}, signal);
    if (candidate?.syncedLyrics && Math.abs(candidate.duration - seconds) <= 3) {
      const lines = parseLrc(candidate.syncedLyrics);
      if (lines.some(([, text]) => text)) {
        matchCache.set(cacheKey, lines);
        return lines;
      }
    }
  }

  const title = titleWithoutGuest(track.lyricsTitle || track.title);
  const artists = splitArtists(track.lyricsArtist || track.artist);
  const queries = [];
  if (artists.length > 1) queries.push({ q: [title, ...artists].join(" ") });
  for (const artist of [...new Set(artists)].slice(0, 2)) {
    queries.push({ track_name: title, artist_name: artist });
  }
  queries.push({ track_name: title });

  for (const query of queries) {
    const candidates = await lookup("search", query, signal);
    const match = selectMatch(candidates, title, artists, seconds);
    if (match) {
      const lines = parseLrc(match.syncedLyrics);
      if (lines.some(([, text]) => text)) {
        matchCache.set(cacheKey, lines);
        return lines;
      }
    }
  }
  matchCache.set(cacheKey, []);
  return [];
}
