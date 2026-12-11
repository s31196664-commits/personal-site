<template>
  <div v-if="siteLinks[0]" class="links">
    <div class="line">
      <Icon size="20">
        <Link />
      </Icon>
      <span class="title">网站列表</span>
    </div>
    <!-- 网站列表 -->
    <Swiper
      v-if="siteLinks[0]"
      :modules="[Pagination, Mousewheel]"
      :slides-per-view="1"
      :space-between="40"
      :pagination="{
        el: '.swiper-pagination',
        clickable: true,
        bulletElement: 'div',
      }"
      :mousewheel="{ releaseOnEdges: true }"
    >
      <SwiperSlide v-for="site in siteLinksList" :key="site">
        <el-row class="link-all" :gutter="20">
          <el-col v-for="item in site" :key="item.name" :span="8">
            <component
              :is="item.link ? 'a' : 'button'"
              class="item cards"
              v-bind="
                item.link
                  ? { href: item.link, target: '_blank', rel: 'noopener noreferrer' }
                  : { type: 'button', 'data-media-action': '' }
              "
              @click="!item.link && emit('open-video')"
            >
              <Icon size="26" aria-hidden="true">
                <component :is="siteIcon[item.icon]" />
              </Icon>
              <span class="name">{{ item.name }}</span>
            </component>
          </el-col>
        </el-row>
      </SwiperSlide>
      <div class="swiper-pagination" />
    </Swiper>
    <div class="friend-links">
      <span>友情链接</span>
      <a v-for="item in friendLinks" :key="item.link" :href="item.link"
         target="_blank" rel="noopener noreferrer">{{ item.name }}</a>
    </div>
  </div>
</template>

<script setup>
import { Icon } from "@vicons/utils";
// 可前往 https://www.xicons.org 自行挑选并在此处引入
import { Link, Cloud, Robot, Cube, Film, Server, MapMarkedAlt } from "@vicons/fa";
import { Swiper, SwiperSlide } from "swiper/vue";
import { Pagination, Mousewheel } from "swiper";
import siteLinks from "@/assets/siteLinks.json";
import friendLinks from "@/assets/friendLinks.json";

const emit = defineEmits(["open-video"]);

// 计算网站链接
const siteLinksList = computed(() => {
  const result = [];
  for (let i = 0; i < siteLinks.length; i += 6) {
    const subArr = siteLinks.slice(i, i + 6);
    result.push(subArr);
  }
  return result;
});

const siteIcon = { Cloud, Robot, Cube, Film, Server, MapMarkedAlt };
</script>

<style lang="scss" scoped>
.links {
  .line {
    margin: 2rem 0.25rem 1rem;
    font-size: 1.1rem;
    display: flex;
    align-items: center;
    animation: fade 0.5s;
    .title {
      margin-left: 8px;
      font-size: 1.15rem;
      text-shadow: 0 0 5px #00000050;
    }
  }
  .swiper {
    left: -10px;
    width: calc(100% + 20px);
    padding: 5px 10px 0;
    z-index: 0;
    .swiper-slide {
      height: 100%;
    }
    .swiper-pagination {
      position: static;
      margin-top: 4px;
      :deep(.swiper-pagination-bullet) {
        background-color: #fff;
        width: 18px;
        height: 4px;
        border-radius: 4px;
        transition: opacity 0.3s;
        &:hover {
          opacity: 1;
        }
      }
    }
  }
  .friend-links {
    display: flex;
    align-items: center;
    gap: 12px;
    flex-wrap: wrap;
    margin: 8px 4px 0;
    font-size: 0.88rem;
    a {
      padding: 4px 9px;
      border-radius: 5px;
      background: #0004;
    }
    a:hover {
      background: #0007;
    }
  }
  .link-all {
    row-gap: 20px;
    .item {
      height: 100px;
      width: 100%;
      display: flex;
      align-items: center;
      flex-direction: row;
      justify-content: center;
      padding: 0 10px;
      border: 0;
      cursor: pointer;
      font-family: inherit;
      animation: fade 0.5s;

      &:hover {
        transform: scale(1.02);
        background: rgb(0 0 0 / 40%);
        transition: 0.3s;
      }

      &:active {
        transform: scale(1);
      }

      .name {
        font-size: clamp(0.82rem, 1.3vw, 1.07rem);
        margin-left: 8px;
      }
      @media (max-width: 720px) {
        height: 80px;
      }
      @media (max-width: 650px) {
        flex-direction: column;
        .name {
          font-size: 0.82rem;
          line-height: 1.3;
          text-align: center;
          margin-left: 0;
          margin-top: 8px;
        }
      }
    }
    @media (max-width: 720px) {
      row-gap: 12px;
    }
  }
}
</style>
