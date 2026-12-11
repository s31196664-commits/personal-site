<template>
  <div :class="store.backgroundShow ? 'cover show' : 'cover'" aria-hidden="true">
    <img class="bg" :src="wallpaper.poster" alt="" />
    <video
      v-if="motion"
      :key="wallpaper.id"
      class="bg video"
      :class="{ visible: playingId === wallpaper.id }"
      :src="wallpaper.video"
      :poster="wallpaper.poster"
      autoplay
      muted
      loop
      playsinline
      @playing="playingId = wallpaper.id"
      @error="playingId = null"
    ></video>
    <div :class="store.backgroundShow ? 'gray hidden' : 'gray'" />
  </div>

  <div ref="picker" class="wallpaper-picker" @keydown.esc="closePicker">
    <button
      ref="trigger"
      class="wallpaper-trigger cards"
      type="button"
      :aria-expanded="pickerOpen"
      aria-controls="wallpaper-options"
      @click="pickerOpen = !pickerOpen"
    >
      <ImageIcon width="15" aria-hidden="true" /> 壁纸
    </button>
    <Transition name="wallpaper-menu">
      <div v-show="pickerOpen" id="wallpaper-options" class="wallpaper-options" aria-label="选择视频壁纸">
        <button type="button" class="motion-toggle" :aria-pressed="motion" @click="motion = !motion">
          {{ motion ? "关闭视频动效" : "开启视频动效" }}
        </button>
        <button
          v-for="item in wallpapers"
          :key="item.id"
          type="button"
          :aria-pressed="item.id === wallpaper.id"
          @click="selectWallpaper(item.id)"
        >
          <img :src="item.poster" alt="" loading="lazy" />
          <span>{{ item.name }}</span>
        </button>
      </div>
    </Transition>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { Image as ImageIcon } from "@vicons/fa";
import { mainStore } from "@/store";
import { wallpapers, useWallpaperMotion } from "@/utils/wallpapers";

const store = mainStore();
const emit = defineEmits(["loadComplete"]);
const picker = ref(null);
const trigger = ref(null);
const pickerOpen = ref(false);
const motion = useWallpaperMotion();
const wallpaper = computed(
  () => wallpapers.find(({ id }) => id === store.coverType) ?? wallpapers[0],
);
const playingId = ref(null);

function closePicker(event) {
  if (!pickerOpen.value) return;
  event?.stopPropagation();
  pickerOpen.value = false;
  trigger.value?.focus();
}

function dismissOutside(event) {
  if (pickerOpen.value && !picker.value?.contains(event.target)) pickerOpen.value = false;
}

function selectWallpaper(id) {
  store.coverType = id;
  closePicker();
}

watch(motion, () => {
  playingId.value = null;
});
onMounted(() => {
  document.addEventListener("pointerdown", dismissOutside);
  store.setImgLoadStatus(true);
  emit("loadComplete");
});
onBeforeUnmount(() => document.removeEventListener("pointerdown", dismissOutside));
</script>

<style lang="scss" scoped>
.cover {
  position: absolute;
  inset: 0;
  background: #202631;
  overflow: hidden;
  z-index: -1;

  &.show {
    z-index: 1;
    .bg { transform: scale(1.035); }
  }
  .bg,
  .gray {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }
  .bg {
    object-fit: cover;
    transition: transform 0.68s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.45s ease;
  }
  .video {
    opacity: 0;
  }
  .video.visible {
    opacity: 1;
  }
  .gray {
    opacity: 1;
    background: radial-gradient(transparent 8%, #0007 100%), #0005;
    transition: opacity 0.45s;
    &.hidden {
      opacity: 0;
    }
  }
}

.wallpaper-picker {
  position: fixed;
  top: max(18px, env(safe-area-inset-top));
  right: max(18px, env(safe-area-inset-right));
  z-index: 3;
  .wallpaper-trigger {
    cursor: pointer;
    display: flex;
    gap: 7px;
    align-items: center;
    padding: 8px 12px;
    border: 1px solid #ffffff36;
    font: inherit;
    &[aria-expanded="true"] { border-color: #ffffff92; }
  }
}
.wallpaper-options {
  position: absolute;
  top: calc(100% + 8px);
  right: 0;
  width: min(292px, calc(100vw - 36px));
  padding: 10px;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  border-radius: 10px;
  background: #17202ce8;
  border: 1px solid #ffffff36;
  backdrop-filter: blur(12px);
  box-shadow: 0 16px 34px #050c16a8;
  button {
    background: #ffffff12;
    border: 1px solid #ffffff36;
    border-radius: 6px;
    padding: 5px;
    font: inherit;
    font-size: 0.8rem;
    cursor: pointer;
    &:hover,
    &[aria-pressed="true"] {
      border-color: #fff;
    }
    img {
      display: block;
      width: 100%;
      aspect-ratio: 2;
      object-fit: cover;
      border-radius: 3px;
    }
    span {
      display: block;
      margin-top: 4px;
    }
  }
  .motion-toggle {
    grid-column: 1 / -1;
  }
}
.wallpaper-menu-enter-active,
.wallpaper-menu-leave-active {
  transform-origin: top right;
  transition: opacity 0.2s ease, transform 0.32s cubic-bezier(0.22, 1, 0.36, 1);
}
.wallpaper-menu-leave-active { pointer-events: none; transition-duration: 0.16s; }
.wallpaper-menu-enter-from,
.wallpaper-menu-leave-to { opacity: 0; transform: translateY(-8px) scale(0.95); }
@media (prefers-reduced-motion: reduce) {
  .cover .bg,
  .cover .gray,
  .wallpaper-menu-enter-active,
  .wallpaper-menu-leave-active {
    transition: none;
  }
  .cover.show .bg { transform: none; }
}
</style>
