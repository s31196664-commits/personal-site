<template>
  <div class="function">
    <Hitokoto />
    <section class="clock cards" aria-label="天气时钟">
      <div class="date">{{ time.year }} 年 {{ time.month }} 月 {{ time.day }} 日 {{ time.weekday }}</div>
      <time :datetime="clock" class="time">{{ clock }}</time>
      <Weather />
    </section>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { getCurrentTime } from "@/utils/getTime";
import Hitokoto from "@/components/Hitokoto.vue";
import Weather from "@/components/Weather.vue";

const time = ref(getCurrentTime());
const clock = computed(() => `${time.value.hour}:${time.value.minute}:${time.value.second}`);
let ticker;

onMounted(() => {
  ticker = setInterval(() => { time.value = getCurrentTime(); }, 1000);
});
onBeforeUnmount(() => clearInterval(ticker));
</script>

<style lang="scss" scoped>
.function {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
}
.clock {
  min-height: 165px;
  padding: 14px 11px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 5px;
  animation: fade 0.5s;
  .date { font-size: clamp(0.79rem, 1vw, 1rem); text-align: center; }
  .time { color: #fff; font-family: "UnidreamLED", monospace; font-size: clamp(2rem, 4vw, 3.25rem); line-height: 1.12; white-space: nowrap; }
}
@media (min-width: 721px) and (max-width: 860px) {
  .function { gap: 10px; }
}
@media (max-width: 440px) {
  .function { grid-template-columns: 1fr; gap: 10px; }
  .clock { min-height: 126px; }
}
</style>
