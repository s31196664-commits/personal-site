export function getJsWeather(key, district) {
  return new Promise((resolve, reject) => {
    const timeout = window.setTimeout(() => reject(new Error("高德天气响应超时")), 12000);
    const readWeather = () => {
      window.AMap.plugin("AMap.Weather", () => {
        new window.AMap.Weather().getLive(district, (error, data) => {
          clearTimeout(timeout);
          if (error || !data?.weather) {
            reject(new Error("高德地图天气请求失败"));
            return;
          }
          resolve({
            city: data.city,
            weather: data.weather,
            temperature: data.temperature,
            winddirection: data.windDirection,
            windpower: data.windPower,
          });
        });
      });
    };

    if (window.AMap?.plugin) {
      readWeather();
      return;
    }

    window._AMapSecurityConfig = {
      serviceHost: import.meta.env.VITE_AMAP_SERVICE_HOST || `${window.location.origin}/_AMapService`,
    };
    const script = document.createElement("script");
    const params = new URLSearchParams({ v: "2.0", key, plugin: "AMap.Weather" });
    script.src = `https://webapi.amap.com/maps?${params}`;
    script.onload = () => {
      if (window.AMap?.plugin) readWeather();
      else {
        clearTimeout(timeout);
        reject(new Error("高德地图 JS API 加载失败"));
      }
    };
    script.onerror = () => {
      clearTimeout(timeout);
      reject(new Error("高德地图 JS API 加载失败"));
    };
    document.head.append(script);
  });
}
