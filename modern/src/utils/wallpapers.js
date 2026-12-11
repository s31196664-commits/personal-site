import { computed } from "vue";
import { mainStore } from "@/store";

const media = `${import.meta.env.BASE_URL}media/wallpapers/`;

export const wallpapers = [
  { id: "blue-hour", name: "蓝调时刻" },
  { id: "dusk", name: "紫色黄昏" },
].map((wallpaper) => ({
  ...wallpaper,
  video: `${media}${wallpaper.id}.mp4`,
  poster: `${media}${wallpaper.id}.jpg`,
}));

export function useWallpaperMotion() {
  const store = mainStore();
  const prefersReducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  return computed({
    get: () => store.wallpaperMotion ?? !prefersReducedMotion,
    set: (value) => {
      store.wallpaperMotion = value;
    },
  });
}
