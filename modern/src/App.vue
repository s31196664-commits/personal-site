<template>
  <!-- 加载 -->
  <Loading />
  <!-- 壁纸 -->
  <Background @loadComplete="loadComplete" />
  <!-- 主界面 -->
  <Transition name="fade" mode="out-in">
    <main id="main" v-if="store.imgLoadStatus" :class="{ 'lyrics-expanded': store.playerLrcBilingual }">
      <div ref="content" class="container" v-show="!store.backgroundShow">
        <section class="all" v-show="!store.setOpenState">
          <MainLeft />
          <MainRight v-show="!store.boxOpenState" @open-video="openVideo" />
          <Box v-show="store.boxOpenState" />
        </section>
        <section class="more" v-show="store.setOpenState" @click="store.setOpenState = false">
          <MoreSet />
        </section>
      </div>
      <!-- 移动端菜单按钮 -->
      <button
        class="menu"
        type="button"
        :aria-label="store.mobileOpenState ? '返回个人简介' : '打开网站列表'"
        v-show="!store.backgroundShow"
        @click="store.mobileOpenState = !store.mobileOpenState"
      >
        <Icon size="24" aria-hidden="true">
          <component :is="store.mobileOpenState ? CloseSmall : HamburgerButton" />
        </Icon>
      </button>
      <!-- 页脚 -->
      <Transition name="fade" mode="out-in">
        <Footer v-show="!store.backgroundShow && !store.setOpenState" />
      </Transition>
    </main>
  </Transition>
  <RecordPlayer
    v-show="store.imgLoadStatus && !store.backgroundShow"
    ref="player"
    :avatar="avatar"
  />

  <dialog
    ref="dialog"
    class="media-dialog"
    aria-labelledby="media-title"
    @click.self="dialog.close()"
    @close="videoOpen = false"
  >
    <div class="dialog-content">
      <header class="dialog-header">
        <h2 id="media-title">演示短片</h2>
        <button type="button" aria-label="关闭" class="icon-button" @click="dialog.close()">
          <Times aria-hidden="true" />
        </button>
      </header>
      <video
        v-if="videoOpen"
        :src="`${mediaRoot}wallpapers/blue-hour.mp4`"
        controls
        playsinline
        preload="metadata"
      ></video>
    </div>
  </dialog>
</template>
<script setup>
import { helloInit, checkDays } from "@/utils/getTime.js";
import { HamburgerButton, CloseSmall } from "@icon-park/vue-next";
import { mainStore } from "@/store";
import { Icon } from "@vicons/utils";
import { Times } from "@vicons/fa";
import RecordPlayer from "@/components/RecordPlayer.vue";
import Loading from "@/components/Loading.vue";
import MainLeft from "@/views/Main/Left.vue";
import MainRight from "@/views/Main/Right.vue";
import Background from "@/components/Background.vue";
import Footer from "@/components/Footer.vue";
import Box from "@/views/Box/index.vue";
import MoreSet from "@/views/MoreSet/index.vue";
import cursorInit from "@/utils/cursor.js";
import config from "@/../package.json";

const store = mainStore();
const mediaRoot = `${import.meta.env.BASE_URL}media/`;
const avatar = import.meta.env.VITE_SITE_MAIN_LOGO;
const player = ref(null);
const dialog = ref(null);
const content = ref(null);
const videoOpen = ref(false);

async function openVideo() {
  player.value?.pause();
  videoOpen.value = true;
  await nextTick();
  if (!dialog.value.open) dialog.value.showModal();
}

// 页面宽度
const getWidth = () => {
  store.setInnerWidth(window.innerWidth);
};

// 加载完成事件
const loadComplete = () => {
  nextTick(() => {
    // 欢迎提示
    helloInit();
    // 默哀模式
    checkDays();
  });
};

// 监听宽度变化
watch(
  () => store.innerWidth,
  (value) => {
    if (value < 990) {
      store.boxOpenState = false;
    }
  },
);

watch(
  () => store.mobileOpenState,
  () => {
    content.value?.scrollTo(0, 0);
  },
);

onMounted(() => {
  // 自定义鼠标
  cursorInit();

  // 屏蔽右键
  document.oncontextmenu = () => {
    ElMessage({
      message: "为了浏览体验，本站禁用右键",
      grouping: true,
      duration: 2000,
    });
    return false;
  };

  // 鼠标中键事件
  window.addEventListener("mousedown", (event) => {
    if (event.button == 1) {
      store.backgroundShow = !store.backgroundShow;
      ElMessage({
        message: `已${store.backgroundShow ? "开启" : "退出"}壁纸展示状态`,
        grouping: true,
      });
    }
  });

  // 监听当前页面宽度
  getWidth();
  window.addEventListener("resize", getWidth);

  // 控制台输出
  const styleTitle1 = "font-size: 20px;font-weight: 600;color: rgb(244,167,89);";
  const styleTitle2 = "font-size:12px;color: rgb(244,167,89);";
  const styleContent = "color: rgb(30,152,255);";
  const title1 = import.meta.env.VITE_SITE_NAME;
  const title2 = `
 _____ __  __  _______     ____     __
|_   _|  \\/  |/ ____\\ \\   / /\\ \\   / /
  | | | \\  / | (___  \\ \\_/ /  \\ \\_/ /
  | | | |\\/| |\\___ \\  \\   /    \\   /
 _| |_| |  | |____) |  | |      | |
|_____|_|  |_|_____/   |_|      |_|`;
  const content = `\n\n版本: ${config.version}\n主页: ${config.home}\nGithub: ${config.github}`;
  console.info(`%c${title1} %c${title2} %c${content}`, styleTitle1, styleTitle2, styleContent);
});

onBeforeUnmount(() => {
  window.removeEventListener("resize", getWidth);
});
</script>

<style lang="scss" scoped>
.media-dialog {
  --text: #f4f8f7;
  --edge: #ffffff30;
}
.dialog-header .icon-button {
  display: grid;
  place-items: center;
  height: 34px;
  width: 34px;
  border-radius: 50%;
  border: 1px solid var(--edge);
  background: #ffffff12;
  cursor: pointer;
}
.dialog-header .icon-button svg {
  width: 13px;
  height: 13px;
}
.media-dialog {
  position: fixed;
  inset: 0;
  width: min(900px, calc(100% - 28px));
  max-height: calc(100dvh - 28px);
  margin: auto;
  padding: 0;
  color: var(--text);
  border: 1px solid var(--edge);
  border-radius: 18px;
  background: #13222e;
  box-shadow: 0 28px 90px #0009;
}
.media-dialog::backdrop {
  background: #070d15c9;
  backdrop-filter: blur(6px);
}
.dialog-content {
  padding: 14px;
}
.dialog-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
}
.dialog-header h2 {
  font-size: 1.08rem;
  padding-left: 3px;
}
.dialog-content video {
  display: block;
  width: 100%;
  height: auto;
  max-height: calc(100dvh - 120px);
  border-radius: 9px;
  object-fit: contain;
  background: #070b11;
}

#main {
  --footer-height: 46px;
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  transform: scale(1.2);
  transition: transform 0.3s;
  animation: fade-blur-main-in 0.65s cubic-bezier(0.25, 0.46, 0.45, 0.94) forwards;
  animation-delay: 0.5s;
  &.lyrics-expanded { --footer-height: 76px; }
  .container {
    width: 100%;
    height: calc(100% - var(--footer-height));
    margin: 0 auto;
    overflow: auto;
    scrollbar-width: thin;
    scrollbar-color: #c8d8ed80 transparent;
    .all {
      width: 100%;
      min-height: 100%;
      padding: 22px 0.75rem 24px;
      display: flex;
      flex-direction: row;
      justify-content: center;
      align-items: center;
    }
    .more {
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      background-color: #00000080;
      backdrop-filter: blur(20px);
      z-index: 2;
      animation: fade 0.5s;
    }
    @media (max-width: 1200px) {
      padding: 0 2vw;
    }
    @media (max-width: 720px) {
      .all {
        align-items: flex-start;
        padding: 66px 0.7rem 110px;
      }
    }
  }
  .menu {
    position: fixed;
    display: flex;
    justify-content: center;
    align-items: center;
    bottom: 60px;
    left: calc(50% - 28px);
    width: 56px;
    height: 34px;
    background: rgb(0 0 0 / 20%);
    backdrop-filter: blur(10px);
    border-radius: 6px;
    border: 1px solid #ffffff30;
    cursor: pointer;
    transition: transform 0.3s;
    animation: fade 0.5s;
    &:active {
      transform: scale(0.95);
    }
    .i-icon {
      transform: translateY(2px);
    }
    @media (min-width: 721px) {
      display: none;
    }
  }
  @media (max-width: 720px) {
    &.lyrics-expanded { --footer-height: 88px; }
  }
}
</style>
