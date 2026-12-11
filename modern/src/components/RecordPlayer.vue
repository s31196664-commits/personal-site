<template>
  <aside class="record-player" :class="{ 'above-lyrics': bilingualFooter }" aria-label="音乐播放器">
    <audio
      ref="audio"
      :src="trackSource"
      :loop="store.playerLoop === 'one'"
      preload="none"
      @playing="syncPlayback"
      @pause="syncPlayback"
      @timeupdate="syncTime"
      @seeking="syncTime"
      @loadedmetadata="syncTime"
      @durationchange="syncTime"
      @ended="continuePlaylist"
      @error="playbackError = '这首歌暂时无法播放，请试试下一首。'"
    ></audio>

    <Transition name="player-panel">
      <section
        v-if="expanded"
        id="music-controls"
        class="player-panel"
        aria-label="音乐播放控制"
        @keydown.esc.stop="closePanel"
      >
        <div class="panel-track">
          <strong>{{ track.title }}</strong>
          <small>{{ track.artist }}</small>
        </div>
        <div class="progress-row">
          <time>{{ formatTime(elapsed) }}</time>
          <input
            type="range"
            :max="duration || 1"
            :value="elapsed"
            :disabled="!duration"
            step="0.1"
            aria-label="播放进度"
            @input="seek"
          />
          <time>{{ formatTime(duration) }}</time>
        </div>
        <div class="player-actions">
          <button class="icon-button" type="button" aria-label="上一首" @click="moveTrack(-1)">
            <StepBackward aria-hidden="true" />
          </button>
          <button
            class="icon-button transport"
            type="button"
            :aria-label="playing ? '暂停音乐' : '播放音乐'"
            @click="togglePlayback"
          >
            <component :is="playing ? Pause : Play" aria-hidden="true" />
          </button>
          <button class="icon-button" type="button" aria-label="下一首" @click="moveTrack(1)">
            <StepForward aria-hidden="true" />
          </button>
          <label class="volume">
            <VolumeUp aria-hidden="true" />
            <input
              type="range"
              min="0"
              max="1"
              step="0.01"
              :value="volume"
              aria-label="音量"
              @input="setVolume"
            />
          </label>
        </div>
        <button
          class="playlist-toggle"
          type="button"
          :aria-expanded="showPlaylist"
          @click="showPlaylist = !showPlaylist"
        >
          <List aria-hidden="true" /> 播放列表 <small>{{ tracks.length }} 首</small>
        </button>
        <ol v-if="showPlaylist" class="playlist">
          <li v-for="(item, index) in tracks" :key="item.id">
            <button
              type="button"
              :aria-current="index === activeIndex ? 'true' : undefined"
              @click="selectTrack(index)"
            >
              <span>{{ item.title }}</span>
              <small>{{ item.artist }}</small>
            </button>
          </li>
        </ol>
      </section>
    </Transition>
    <p v-if="playbackError" class="playback-error" role="status">{{ playbackError }}</p>

    <div class="record-dock">
      <button
        ref="panelToggle"
        class="track-chip"
        type="button"
        :aria-expanded="expanded"
        aria-controls="music-controls"
        aria-label="音乐控制"
        @click="expanded = !expanded"
      >
        <Music aria-hidden="true" />
        <span
          ><small>{{
            playing ? "正在播放" : waitingForGesture ? "点击播放音乐" : "音乐播放器"
          }}</small
          ><strong :title="track.title">{{ track.title }}</strong></span
        >
      </button>
      <button
        class="cover-button"
        :class="{ 'is-active': playing }"
        type="button"
        :aria-label="playing ? '暂停音乐（封面）' : '播放音乐（封面）'"
        @click="togglePlayback"
      >
        <canvas ref="visualizer" width="260" height="260" aria-hidden="true"></canvas>
        <span class="cover-shell">
          <span class="cover-rotation" :class="{ spinning: playing }">
            <Transition name="cover-art">
              <img
                :key="track.id"
                :src="track.cover ? `${musicRoot}${track.id}.webp` : avatar"
                alt=""
              />
            </Transition>
          </span>
        </span>
        <span class="cover-action" :class="{ 'is-playing': playing }"
          ><component :is="playing ? Pause : Play" aria-hidden="true"
        /></span>
      </button>
    </div>
  </aside>
</template>

<script setup>
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  shallowRef,
  watch,
  watchEffect,
} from "vue";
import { List, Music, Pause, Play, StepBackward, StepForward, VolumeUp } from "@vicons/fa";
import tracks from "@/assets/tracks.json";
import { mainStore } from "@/store";
import { loadLyrics, lyricIndexAt } from "@/utils/lyrics";
import { lineLyricLanguage, songLyricLanguage, translateLyricLine } from "@/utils/lyricTranslation";

defineProps({ avatar: { type: String, required: true } });
defineExpose({ pause });
const store = mainStore();

const musicRoot = `${import.meta.env.BASE_URL}media/music/`;
const queue = ref(makeQueue(store.playerOrder));
const queuePosition = ref(0);
const activeIndex = computed(() => queue.value[queuePosition.value]);
const track = computed(() => tracks[activeIndex.value]);
const trackSource = computed(() => `${musicRoot}${track.value.id}.mp3`);
const audio = ref(null);
const visualizer = ref(null);
const panelToggle = ref(null);
const expanded = ref(false);
const showPlaylist = ref(false);
const elapsed = ref(0);
const duration = ref(0);
const volume = ref(0.66);
const playing = ref(false);
const waitingForGesture = ref(false);
const playbackError = ref("");
const lyricLines = shallowRef([]);
const lyricMetadata = shallowRef(null);
const lyricStatus = ref("loading");
const lyricLanguage = computed(
  () => track.value.lyricsLanguage || songLyricLanguage(lyricLines.value),
);
const lyricIndex = computed(() => lyricIndexAt(lyricLines.value, elapsed.value));
const bilingualFooter = computed(
  () =>
    playing.value &&
    store.playerLrcShow &&
    lyricLines.value.length > 0 &&
    Boolean(lyricLanguage.value || lyricLines.value.some(([, , translation]) => translation)),
);

const spectrumBars = 128;

let context;
let analyser;
let frequencies;
let spectrumPoints;
let animationFrame;
let currentRequest = 0;

function makeQueue(order) {
  const items = tracks.map((_, index) => index);
  if (order === "random") {
    for (let index = items.length - 1; index > 0; index--) {
      const other = Math.floor(Math.random() * (index + 1));
      [items[index], items[other]] = [items[other], items[index]];
    }
  }
  return items;
}

function drawSpectrum() {
  const canvas = visualizer.value;
  const pen = canvas?.getContext("2d");
  if (!pen) return;

  pen.clearRect(0, 0, canvas.width, canvas.height);
  if (!playing.value || !analyser) return;
  pen.lineCap = "round";
  pen.lineWidth = 1.45;
  analyser.getByteFrequencyData(frequencies);

  const center = canvas.width / 2;
  const radius = 78;
  for (const { x, y, lowBin, blend, hue } of spectrumPoints) {
    const amplitude = frequencies[lowBin] * (1 - blend) + frequencies[lowBin + 1] * blend;
    const level = (amplitude / 255) ** 0.66;
    const length = 4 + level * 45;
    pen.strokeStyle = `hsla(${hue}, 66%, 77%, ${0.28 + level * 0.67})`;
    pen.beginPath();
    pen.moveTo(center + radius * x, center + radius * y);
    pen.lineTo(center + (radius + length) * x, center + (radius + length) * y);
    pen.stroke();
  }

  animationFrame = requestAnimationFrame(drawSpectrum);
}

function syncPlayback() {
  if (!audio.value) return;
  syncTime();
  playing.value = !audio.value.paused && !audio.value.ended;
  store.playerState = playing.value;
  cancelAnimationFrame(animationFrame);
  drawSpectrum();
}

function syncTime() {
  const element = audio.value;
  if (!element) return;
  const expectedSource = new URL(trackSource.value, document.baseURI).href;
  if (element.currentSrc !== expectedSource || element.readyState < HTMLMediaElement.HAVE_METADATA)
    return;

  elapsed.value = element.currentTime;
  duration.value = Number.isFinite(element.duration) ? element.duration : 0;
  if (
    duration.value > 0 &&
    (lyricMetadata.value?.track.id !== track.value.id ||
      lyricMetadata.value.seconds !== duration.value)
  ) {
    lyricMetadata.value = { track: track.value, seconds: duration.value };
  }
}

async function enableSpectrum() {
  if (!window.AudioContext) return;

  try {
    if (!context) context = new AudioContext();
    await context.resume();
    if (analyser || !audio.value) return;

    analyser = context.createAnalyser();
    analyser.fftSize = 4096;
    analyser.smoothingTimeConstant = 0.69;
    frequencies = new Uint8Array(analyser.frequencyBinCount);
    const binWidth = context.sampleRate / analyser.fftSize;
    const topFrequency = Math.min(8200, context.sampleRate / 2 - binWidth * 2);
    spectrumPoints = Array.from({ length: spectrumBars }, (_, index) => {
      const fraction = index / (spectrumBars - 1);
      const angle = (index * Math.PI * 2) / spectrumBars - Math.PI / 2;
      const bin = (45 * (topFrequency / 45) ** fraction) / binWidth;
      const lowBin = Math.floor(bin);
      return {
        x: Math.cos(angle),
        y: Math.sin(angle),
        lowBin,
        blend: bin - lowBin,
        hue: 96 + Math.sin(Math.PI * fraction) * 82,
      };
    });
    analyser.connect(context.destination);
    context.createMediaElementSource(audio.value).connect(analyser);
    syncPlayback();
  } catch {
    // Playback can continue when this browser cannot initialize Web Audio.
  }
}

async function startPlayback(automatic = false) {
  const request = ++currentRequest;
  waitingForGesture.value = false;
  playbackError.value = "";
  if (audio.value.error) audio.value.load();

  try {
    if (!automatic) enableSpectrum();
    await audio.value.play();
    if (automatic && request === currentRequest) enableSpectrum();
  } catch (error) {
    if (request !== currentRequest) return;
    if (automatic && error.name === "NotAllowedError") {
      waitingForGesture.value = store.playerAutoplay;
      return;
    }
    playbackError.value = "音乐未能播放，请再点一次或切换歌曲。";
  }
}

function pause() {
  currentRequest++;
  waitingForGesture.value = false;
  audio.value?.pause();
}

function playAfterGesture(event) {
  if (!waitingForGesture.value || !event.isTrusted || !(event.target instanceof Element)) return;
  if (event.target.closest(".record-player, .media-dialog, [data-media-action], a, input")) return;
  startPlayback();
}

function togglePlayback() {
  if (audio.value.paused) startPlayback();
  else pause();
}

async function selectTrack(index) {
  if (index === activeIndex.value) {
    if (audio.value.paused) startPlayback();
    return;
  }
  pause();
  lyricLines.value = [];
  lyricMetadata.value = null;
  lyricStatus.value = "loading";
  playing.value = false;
  store.playerState = false;
  const request = currentRequest;
  queuePosition.value = queue.value.indexOf(index);
  elapsed.value = 0;
  duration.value = 0;
  await nextTick();
  if (request === currentRequest) startPlayback();
}

function continuePlaylist() {
  syncPlayback();
  if (store.playerLoop === "none" && queuePosition.value === tracks.length - 1) return;
  moveTrack(1);
}

function moveTrack(offset) {
  const nextPosition = (queuePosition.value + offset + tracks.length) % tracks.length;
  selectTrack(queue.value[nextPosition]);
}

function seek(event) {
  audio.value.currentTime = elapsed.value = Number(event.target.value);
}

function setVolume(event) {
  audio.value.volume = volume.value = Number(event.target.value);
}

function formatTime(value) {
  const seconds = Math.floor(value);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

function closePanel() {
  expanded.value = false;
  panelToggle.value?.focus();
}

onMounted(() => {
  audio.value.volume = volume.value;
  drawSpectrum();
  document.addEventListener("click", playAfterGesture);
  if (store.playerAutoplay) startPlayback(true);
});

watch(
  () => store.playerOrder,
  (order) => {
    const currentTrack = activeIndex.value;
    queue.value = makeQueue(order);
    queuePosition.value = queue.value.indexOf(currentTrack);
  },
);

watch(
  () => store.playerAutoplay,
  (enabled) => {
    if (!enabled) waitingForGesture.value = false;
    else if (audio.value?.paused) startPlayback(true);
  },
);

watch([lyricMetadata, () => store.playerLrcShow], async ([metadata, enabled], _, onCleanup) => {
  if (!metadata || !enabled) return;

  lyricStatus.value = "loading";
  const controller = new AbortController();
  const timer = window.setTimeout(() => {
    lyricStatus.value = "unavailable";
    controller.abort();
  }, 14000);
  onCleanup(() => {
    clearTimeout(timer);
    controller.abort();
  });
  try {
    const lines = await loadLyrics(metadata.track, metadata.seconds, controller.signal);
    if (controller.signal.aborted) return;
    lyricLines.value = lines;
    lyricStatus.value = lines.length ? "ready" : "missing";
  } catch {
    if (!controller.signal.aborted) lyricStatus.value = "unavailable";
  } finally {
    clearTimeout(timer);
  }
});

watchEffect(() => {
  store.playerLrcBilingual = bilingualFooter.value;
  if (!playing.value || !store.playerLrcShow) {
    store.setPlayerLrc("");
    return;
  }
  const statusText = {
    loading: "正在匹配歌词",
    missing: "暂无同步歌词",
    unavailable: "歌词暂不可用",
  }[lyricStatus.value];
  const title = track.value.title;
  store.setPlayerLrc(
    lyricLines.value[lyricIndex.value]?.[1] || (statusText ? `${title} · ${statusText}` : title),
  );
});

watch([bilingualFooter, lyricLines, lyricIndex, lyricLanguage], async ([visible, lines, index, language], _, onCleanup) => {
  const [, original = "", local = ""] = lines[index] ?? [];
  store.playerLrcZh = visible ? local : "";
  if (!visible) return;

  let stale = false;
  onCleanup(() => { stale = true; });

  const source = original && !local && language && lineLyricLanguage(original, language);
  const pending = source ? translateLyricLine(original, source) : null;
  for (const [, next, translated] of lines.slice(index + 1, index + 3)) {
    const nextLanguage = !translated && next && language && lineLyricLanguage(next, language);
    if (nextLanguage) translateLyricLine(next, nextLanguage).catch(() => {});
  }
  if (!pending) return;
  try {
    const translated = await pending;
    if (!stale) store.playerLrcZh = translated;
  } catch {
    if (!stale) store.playerLrcZh = "译文暂不可用";
  }
});

onBeforeUnmount(() => {
  pause();
  store.playerState = false;
  store.playerLrcBilingual = false;
  store.playerLrcZh = "";
  store.setPlayerLrc("");
  document.removeEventListener("click", playAfterGesture);
  cancelAnimationFrame(animationFrame);
  context?.close();
});
</script>

<style scoped>
.record-player {
  --text: #f4f8f7;
  --muted: #b4c4ce;
  --accent: #c6f59d;
  --edge: #ffffff30;
  position: fixed;
  z-index: 5;
  inset: auto max(26px, env(safe-area-inset-right)) max(25px, env(safe-area-inset-bottom)) auto;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 24px;
}
.record-dock {
  display: flex;
  align-items: center;
  column-gap: 30px;
}
.track-chip {
  max-width: 177px;
  display: flex;
  align-items: center;
  gap: 10px;
  text-align: start;
  min-height: 50px;
  border: 1px solid var(--edge);
  border-radius: 27px 12px 12px 27px;
  padding: 7px 13px;
  background: rgba(13, 26, 35, 0.94);
  transition: border-color 0.2s ease;
}
.icon-button {
  display: grid;
  place-items: center;
  border: 1px solid var(--edge);
  border-radius: 50%;
  background: #ffffff0a;
  cursor: pointer;
}
.icon-button svg {
  width: 13px;
  height: 13px;
  color: inherit;
}
.icon-button:hover {
  border-color: var(--accent);
}
.track-chip:hover,
.track-chip[aria-expanded="true"] {
  border-color: var(--accent);
}
.track-chip svg {
  width: 13px;
  height: 13px;
  flex: none;
  color: var(--accent);
}
.track-chip span {
  min-width: 0;
}
.track-chip small {
  display: block;
  color: var(--muted);
  font-size: 0.67rem;
}
.track-chip strong {
  display: block;
  margin-top: 2px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 0.79rem;
}
.cover-button {
  position: relative;
  display: grid;
  place-items: center;
  width: 132px;
  aspect-ratio: 1;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: transparent;
  cursor: pointer;
}
.cover-button canvas {
  position: absolute;
  inset: -18% auto auto -18%;
  width: 136%;
  height: 136%;
  z-index: 1;
  pointer-events: none;
}
.cover-button::before {
  content: "";
  position: absolute;
  inset: 12%;
  border-radius: 50%;
  box-shadow: 0 0 28px 7px #96f5ce46;
  opacity: 0.35;
  pointer-events: none;
}
.cover-button.is-active::before {
  animation: cover-glow 3.8s ease-in-out infinite alternate;
}
@keyframes cover-glow {
  from {
    opacity: 0.36;
    transform: scale(0.99);
  }
  to {
    opacity: 0.78;
    transform: scale(1.14);
  }
}
.player-panel-enter-active,
.player-panel-leave-active {
  transition:
    opacity 0.24s ease,
    transform 0.34s cubic-bezier(0.22, 1, 0.36, 1);
  transform-origin: bottom right;
}
.player-panel-enter-from,
.player-panel-leave-to {
  opacity: 0;
  transform: translateY(10px) scale(0.96);
}
.player-panel-leave-active {
  pointer-events: none;
  transition-duration: 0.17s;
}
.cover-shell {
  position: relative;
  width: 76%;
  aspect-ratio: 1;
  border: 1px solid #e1f7f58a;
  border-radius: 50%;
  overflow: hidden;
  background: #1a2a38;
  box-shadow: 0 6px 20px #08122099;
  transition:
    transform 0.32s cubic-bezier(0.22, 1, 0.36, 1),
    border-color 0.25s ease;
}
.cover-button:hover .cover-shell,
.cover-button:focus-visible .cover-shell {
  border-color: #effffa;
  transform: scale(1.04);
}
.cover-button:active .cover-shell {
  transform: scale(0.95);
}
.cover-rotation {
  position: absolute;
  inset: 0;
  animation: spin 19s linear infinite paused;
}
.cover-rotation.spinning {
  animation-play-state: running;
}
.cover-rotation img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  border-radius: 50%;
  object-fit: cover;
}
.cover-art-enter-active,
.cover-art-leave-active {
  transition:
    opacity 0.42s ease,
    transform 0.48s cubic-bezier(0.22, 1, 0.36, 1);
}
.cover-art-enter-from {
  opacity: 0;
  transform: scale(0.91);
}
.cover-art-leave-to {
  opacity: 0;
  transform: scale(1.08);
}
.cover-art-leave-active {
  z-index: -1;
}
.cover-action {
  position: absolute;
  z-index: 2;
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: rgba(8, 19, 26, 0.73);
  transition:
    opacity 0.22s ease,
    transform 0.24s cubic-bezier(0.22, 1, 0.36, 1);
}
.cover-action svg {
  width: 12px;
  height: 12px;
}
.cover-action.is-playing {
  opacity: 0;
  transform: scale(0.82);
}
.cover-button:hover .cover-action,
.cover-button:focus-visible .cover-action {
  opacity: 1;
  transform: none;
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.player-panel,
.playback-error {
  width: min(320px, calc(100vw - 32px));
  margin-right: 10px;
  border: 1px solid var(--edge);
  border-radius: 17px;
  background: #111f2c;
  padding: 15px;
  box-shadow: 0 16px 60px #0007;
}
.playback-error {
  font-size: 0.82rem;
  padding: 10px 13px;
}
.panel-track {
  display: grid;
  gap: 3px;
}
.panel-track strong,
.playlist span,
.playlist small {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.panel-track small,
.playlist small,
.playlist-toggle small {
  font-size: 0.74rem;
  color: var(--muted);
}
.progress-row,
.player-actions,
.volume,
.playlist-toggle {
  display: flex;
  align-items: center;
  gap: 7px;
}
.progress-row {
  margin: 11px 0;
  color: var(--muted);
  font-size: 0.73rem;
  font-variant-numeric: tabular-nums;
}
.progress-row input,
.volume input {
  min-width: 0;
  flex: 1;
  accent-color: var(--accent);
  cursor: pointer;
}
.player-actions .icon-button {
  width: 34px;
  height: 34px;
}
.player-actions .transport {
  background: var(--accent);
  color: #121d13;
  border-color: transparent;
}
.volume {
  flex: 1;
  margin-left: 7px;
}
.volume svg,
.playlist-toggle svg {
  width: 13px;
  height: 13px;
  flex: none;
}
.playlist-toggle {
  width: 100%;
  margin-top: 12px;
  padding: 9px 0 2px;
  font-size: 0.82rem;
  color: var(--text);
  border: 0;
  border-top: 1px solid var(--edge);
  background: none;
}
.playlist-toggle small {
  margin-left: auto;
}
.playlist {
  margin-top: 6px;
  list-style: none;
  max-height: min(240px, 32dvh);
  overflow: auto;
  overscroll-behavior: contain;
}
.playlist button {
  display: grid;
  gap: 2px;
  width: 100%;
  text-align: start;
  padding: 7px 8px;
  background: transparent;
  border: 0;
  border-radius: 5px;
  font-size: 0.8rem;
}
.playlist button:hover,
.playlist button[aria-current="true"] {
  background: #ffffff12;
  color: var(--accent);
}
@media (max-width: 680px) {
  .cover-button {
    width: 106px;
  }
  .track-chip {
    max-width: 149px;
    min-height: 42px;
  }
  .player-panel,
  .playback-error {
    margin-right: 0;
  }
}
@media (prefers-reduced-motion: reduce) {
  .cover-button.is-active::before,
  .cover-rotation.spinning {
    animation: none;
  }
  .cover-button canvas {
    visibility: hidden;
  }
  .cover-art-enter-active,
  .cover-art-leave-active,
  .cover-action,
  .cover-shell,
  .player-panel-enter-active,
  .player-panel-leave-active {
    transition: none;
  }
}
</style>

<style scoped>
@media (max-width: 720px) {
  .record-player {
    bottom: max(64px, env(safe-area-inset-bottom));
  }
  .record-player.above-lyrics {
    bottom: max(108px, env(safe-area-inset-bottom));
  }
  .record-dock { column-gap: 21px; }
  .track-chip span {
    display: none;
  }
  .cover-button {
    width: 92px;
  }
}
</style>
