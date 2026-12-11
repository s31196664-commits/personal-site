<template>
  <div class="message">
    <div class="logo">
      <img :src="siteLogo" alt="站点头像" width="120" height="120" />
      <h1>{{ siteName }}</h1>
    </div>

    <section class="description cards" aria-labelledby="profile-heading">
      <h2 id="profile-heading">个人简介</h2>
      <p v-for="(paragraph, index) in paragraphs" :key="index">{{ paragraph }}</p>
      <ul v-if="skills.length" class="skills" aria-label="技能">
        <li v-for="skill in skills" :key="skill">{{ skill }}</li>
      </ul>
    </section>
  </div>
</template>

<script setup>
import bio from "@/assets/bio.txt?raw";
import skills from "@/assets/skills.json";

const siteLogo = import.meta.env.VITE_SITE_MAIN_LOGO;
const siteName = import.meta.env.VITE_SITE_ANTHOR;
const paragraphs = bio.trim().split(/\r?\n[\t ]*\r?\n+/).filter(Boolean);
</script>

<style lang="scss" scoped>
.message {
  max-width: 460px;
}
.logo {
  display: flex;
  align-items: center;
  gap: clamp(12px, 3vw, 22px);
  margin-bottom: 22px;
  animation: fade 0.5s;

  img {
    display: block;
    width: clamp(76px, 12vw, 120px);
    height: auto;
    aspect-ratio: 1;
    flex: none;
    border-radius: 50%;
    object-fit: cover;
  }
  h1 {
    font-family: "Pacifico-Regular", "HarmonyOS_Regular", "Microsoft YaHei", sans-serif;
    font-size: clamp(2.15rem, 5vw, 5rem);
    font-weight: 400;
    line-height: 1.13;
    white-space: nowrap;
  }
}
.description {
  padding: 18px 20px;
  animation: fade 0.5s;
  h2 { color: #e4edf6; font-size: 0.95rem; font-weight: 650; margin-bottom: 9px; }
  p { color: #f5f8fc; font-size: 0.89rem; line-height: 1.62; white-space: pre-line; overflow-wrap: anywhere; }
  p + p { margin-top: 6px; }
  &:hover, &:active { transform: none; }
}
.skills {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  list-style: none;
  margin-top: 13px;
  li {
    padding: 3px 9px;
    border: 1px solid #ffffff1c;
    border-radius: 999px;
    background: #ffffff1c;
    font-size: 0.75rem;
    line-height: 1.4;
  }
}
@media (max-width: 720px) {
  .message { max-width: 100%; }
  .logo { margin-bottom: 16px; }
  .description { padding: 14px; }
}
</style>
