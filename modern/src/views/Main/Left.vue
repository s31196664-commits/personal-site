<template>
  <div :class="store.mobileOpenState ? 'left hidden' : 'left'">
    <Message />
    <SocialLinks />
    <section v-if="sponsor" class="sponsor cards" aria-labelledby="sponsor-heading">
      <h2 id="sponsor-heading">赞助</h2>
      <p class="sponsor-lead">一杯咖啡，<strong>一份支持。</strong></p>
      <p>如果我的服务对你有一点帮助，欢迎扫描下方收款码。支持微信和支付宝，每一份心意都会被认真珍藏。</p>
      <p class="sponsor-thanks">你的赞助将是我最大的动力。</p>
      <img :src="sponsor" alt="赞助二维码" width="2018" height="1440" />
    </section>
  </div>
</template>

<script setup>
import { mainStore } from "@/store";
import Message from "@/components/Message.vue";
import SocialLinks from "@/components/SocialLinks.vue";

const store = mainStore();
const sponsor = import.meta.env.VITE_SPONSOR_IMAGE;
</script>

<style lang="scss" scoped>
.left {
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 50%;
  min-width: 0;
  margin-right: 10px;

  > * {
    max-width: 460px;
  }
  &.hidden {
    display: none;
  }
  @media (max-width: 720px) {
    margin-right: 0;
    width: 100%;
    > * {
      max-width: 100%;
    }
  }
}
.sponsor {
  width: 100%;
  max-width: 484px;
  padding: 12px 14px 14px;
  &:hover,
  &:active {
    transform: none;
  }
  h2 {
    color: #e4edf6;
    font-size: 0.95rem;
    font-weight: 650;
    margin-bottom: 8px;
  }
  img {
    display: block;
    width: 100%;
    height: auto;
    border-radius: 6px;
    margin-top: 10px;
  }
  p {
    margin-top: 4px;
    color: #e6edf7;
    font-size: 0.83rem;
    line-height: 1.55;
  }
  .sponsor-lead { font-weight: 650; }
  .sponsor-lead strong { color: #c4d9ff; }
  .sponsor-thanks { color: #ffdaae; }
}
</style>
