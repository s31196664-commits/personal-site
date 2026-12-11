<template>
  <section class="social cards" aria-labelledby="contact-heading">
    <div class="heading">
      <h2 id="contact-heading">联系方式</h2>
      <button
        v-if="store.getInnerWidth >= 990"
        class="box-toggle"
        type="button"
        :aria-pressed="store.boxOpenState"
        title="时光胶囊"
        aria-label="时光胶囊"
        @click="store.boxOpenState = !store.boxOpenState"
      >
        <HourglassHalf width="12" aria-hidden="true" />
      </button>
    </div>
    <div class="links">
      <template v-for="item in socialLinks" :key="item.name">
        <a v-if="item.url" :href="item.url" target="_blank" rel="noopener noreferrer">{{ item.name }} · {{ item.value }}</a>
        <button v-else type="button" :title="`复制${item.name}`" @click="copyContact(item)">
          {{ item.name }} · {{ item.value }}
        </button>
      </template>
    </div>
    <p role="status" v-if="status" class="copy-status">{{ status }}</p>
  </section>
</template>

<script setup>
import { ref } from "vue";
import { HourglassHalf } from "@vicons/fa";
import { mainStore } from "@/store";
import socialLinks from "@/assets/socialLinks.json";

const status = ref("");
const store = mainStore();

async function copyContact(item) {
  try {
    await navigator.clipboard.writeText(item.value);
    status.value = `已复制${item.name}`;
  } catch {
    status.value = "可选中文字手动复制";
  }
}
</script>

<style lang="scss" scoped>
.social {
  padding: 12px 14px 13px;
  &:hover, &:active { transform: none; }
  .heading { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 8px; }
  h2 { color: #e4edf6; font-size: 0.95rem; font-weight: 650; }
  .links { display: flex; flex-wrap: wrap; gap: 6px; }
  button, a {
    display: inline-flex;
    align-items: center;
    padding: 3px 8px;
    border: 1px solid #ffffff25;
    border-radius: 6px;
    background: #ffffff14;
    font: inherit;
    font-size: 0.75rem;
    line-height: 1.45;
    overflow-wrap: anywhere;
    max-width: 100%;
    cursor: pointer;
    user-select: text;
    &:hover { background: #ffffff2c; }
  }
  .box-toggle { justify-content: center; width: 25px; height: 25px; padding: 0; }
  .copy-status { margin-top: 5px; color: #e4edf6; font-size: 0.76rem; }
}
</style>
