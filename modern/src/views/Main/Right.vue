<template>
  <div :class="store.mobileOpenState ? 'right' : 'right hidden'">
    <!-- 移动端 Logo -->
    <div class="logo text-hidden">
      <span class="bg">{{ siteName }}</span>
    </div>
    <!-- 功能区 -->
    <Func />
    <!-- 网站链接 -->
    <Link @open-video="emit('open-video')" />
  </div>
</template>

<script setup>
import { mainStore } from "@/store";
import Func from "@/views/Func/index.vue";
import Link from "@/components/Links.vue";
const store = mainStore();
const emit = defineEmits(["open-video"]);

// 站点名称
const siteName = import.meta.env.VITE_SITE_ANTHOR;
</script>

<style lang="scss" scoped>
.right {
  // flex: 1 0 0%;
  width: 50%;
  margin-left: 0.75rem;
  .logo {
    width: 100%;
    font-family: "Pacifico-Regular", "HarmonyOS_Regular", "Microsoft YaHei", sans-serif;
    font-size: 1.75rem;
    margin-bottom: 15px;
    text-align: center;
    transition: transform 0.3s;
    animation: fade 0.5s;
    @media (min-width: 720px) {
      display: none;
    }
  }
  @media (max-width: 720px) {
    margin-left: 0;
    width: 100%;
    &.hidden {
      display: none;
    }
  }
}
</style>
