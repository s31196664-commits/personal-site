<template>
  <div class="weather">
    <template v-if="report">
      <span>{{ report.city }} {{ report.weather }} {{ report.temperature }}℃</span>
      <span v-if="report.winddirection && report.windpower" class="sm-hidden">
        {{
          report.winddirection === "无风向" || report.winddirection.endsWith("风")
            ? report.winddirection
            : `${report.winddirection}风`
        }}
        {{ report.windpower }}级
      </span>
    </template>
    <span v-else>{{ status }}</span>
  </div>
</template>

<script setup>
import { onMounted, ref } from "vue";
import { getAdcode, getWeather } from "@/api";
import { getJsWeather } from "@/api/amapWeather";

const key = import.meta.env.VITE_WEATHER_KEY?.trim();
const jsKey = import.meta.env.VITE_AMAP_JS_KEY?.trim();
const fixedDistrict = import.meta.env.VITE_WEATHER_ADCODE?.trim();
const report = ref(null);
const status = ref(key || (jsKey && fixedDistrict) ? "天气加载中…" : "天气待配置");

onMounted(async () => {
  if (!key && !(jsKey && fixedDistrict)) return;

  try {
    if (jsKey && fixedDistrict) {
      report.value = await getJsWeather(jsKey, fixedDistrict);
      return;
    }
    let district = fixedDistrict;
    if (!district) {
      const location = await getAdcode(key);
      district = location.adcode;
    }
    if (typeof district !== "string" || !/^\d{6}$/.test(district)) {
      status.value = "未定位到城市";
      return;
    }

    const data = await getWeather(key, district);
    const reading = data.lives?.[0];
    if (data.status !== "1" || !reading?.weather || reading.temperature == null) {
      throw new Error("未获取到实况天气");
    }
    report.value = reading;
  } catch {
    status.value = "天气暂不可用";
  }
});
</script>

<style scoped>
.weather {
  font-size: 0.89rem;
  line-height: 1.5;
  text-align: center;
}
.weather span + span {
  margin-left: 6px;
}
</style>
