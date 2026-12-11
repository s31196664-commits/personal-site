/* eslint-disable no-undef */
import { defineConfig, loadEnv } from "vite";
import { ElementPlusResolver } from "unplugin-vue-components/resolvers";
import { resolve } from "path";
import { VitePWA } from "vite-plugin-pwa";
import vue from "@vitejs/plugin-vue";
import AutoImport from "unplugin-auto-import/vite";
import Components from "unplugin-vue-components/vite";
import { amapWeatherProxy } from "./amap-weather-proxy.mjs";
import { kugouLyricsProxy } from "./kugou-lyrics.mjs";

// https://vitejs.dev/config/
export default ({ mode }) => {
  const weatherEnv = loadEnv(mode, process.cwd(), "AMAP_");
  return defineConfig({
    plugins: [
      vue(),
      amapWeatherProxy(weatherEnv.AMAP_WEATHER_KEY, weatherEnv.AMAP_WEATHER_SECRET),
      kugouLyricsProxy(),
      AutoImport({
        imports: ["vue"],
        resolvers: [ElementPlusResolver()],
      }),
      Components({
        resolvers: [ElementPlusResolver()],
      }),
      VitePWA({
        registerType: "autoUpdate",
        workbox: {
          skipWaiting: true,
          clientsClaim: true,
          runtimeCaching: [
            {
              urlPattern: /(.*?)\.(js|css|woff2|woff|ttf)/, // js / css 静态资源缓存
              handler: "CacheFirst",
              options: {
                cacheName: "js-css-cache",
              },
            },
            {
              urlPattern: /(.*?)\.(png|jpe?g|svg|gif|bmp|psd|tiff|tga|eps)/, // 图片缓存
              handler: "CacheFirst",
              options: {
                cacheName: "image-cache",
              },
            },
          ],
        },
        manifest: {
          name: loadEnv(mode, process.cwd()).VITE_SITE_NAME,
          short_name: loadEnv(mode, process.cwd()).VITE_SITE_NAME,
          description: loadEnv(mode, process.cwd()).VITE_SITE_DES,
          display: "standalone",
          lang: "zh-CN",
          start_url: "/",
          theme_color: "#0a141e",
          background_color: "#0a141e",
          icons: [
            { src: "media/avatar-192.png", sizes: "192x192", type: "image/png" },
            { src: "media/avatar-512.png", sizes: "512x512", type: "image/png" },
          ],
        },
      }),
    ],
    server: {
      port: 3000,
      watch: { ignored: ["**/dist/**"] },
    },
    resolve: {
      alias: [
        {
          find: "@",
          replacement: resolve(__dirname, "src"),
        },
      ],
    },
    css: {
      preprocessorOptions: {
        scss: {
          charset: false,
          additionalData: `@import "./src/style/global.scss";`,
        },
      },
    },
    build: {
      minify: "terser",
      terserOptions: {
        compress: {
          pure_funcs: ["console.log"],
        },
      },
    },
  });
};
