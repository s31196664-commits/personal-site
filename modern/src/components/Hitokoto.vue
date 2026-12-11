<template>
  <button type="button" class="hitokoto cards" title="换一句" @click="nextQuote">
    <Transition name="fade" mode="out-in">
      <span :key="quote.text" class="content" aria-live="polite">
        <span class="text">{{ quote.text }}</span>
        <span class="from">—— {{ quote.source }}</span>
      </span>
    </Transition>
  </button>
</template>

<script setup>
import { computed, ref } from "vue";

const quotes = [
  { text: "行到水穷处，坐看云起时。", source: "王维《终南别业》" },
  { text: "及时当勉励，岁月不待人。", source: "陶渊明《杂诗》" },
  { text: "岁寒，然后知松柏之后凋也。", source: "《论语·子罕》" },
  { text: "长风破浪会有时，直挂云帆济沧海。", source: "李白《行路难》" },
  { text: "竹杖芒鞋轻胜马，谁怕？一蓑烟雨任平生。", source: "苏轼《定风波》" },
  { text: "山重水复疑无路，柳暗花明又一村。", source: "陆游《游山西村》" },
  { text: "问渠那得清如许？为有源头活水来。", source: "朱熹《观书有感》" },
  { text: "纸上得来终觉浅，绝知此事要躬行。", source: "陆游《冬夜读书示子聿》" },
  { text: "海日生残夜，江春入旧年。", source: "王湾《次北固山下》" },
  { text: "沉舟侧畔千帆过，病树前头万木春。", source: "刘禹锡《酬乐天扬州初逢席上见赠》" },
  { text: "海内存知己，天涯若比邻。", source: "王勃《送杜少府之任蜀州》" },
  { text: "欲穷千里目，更上一层楼。", source: "王之涣《登鹳雀楼》" },
  { text: "不畏浮云遮望眼，自缘身在最高层。", source: "王安石《登飞来峰》" },
  { text: "天生我材必有用，千金散尽还复来。", source: "李白《将进酒》" },
  { text: "会当凌绝顶，一览众山小。", source: "杜甫《望岳》" },
  { text: "野火烧不尽，春风吹又生。", source: "白居易《赋得古原草送别》" },
  { text: "千磨万击还坚劲，任尔东西南北风。", source: "郑燮《竹石》" },
  { text: "春风又绿江南岸，明月何时照我还。", source: "王安石《泊船瓜洲》" },
  { text: "采菊东篱下，悠然见南山。", source: "陶渊明《饮酒》" },
  { text: "山光悦鸟性，潭影空人心。", source: "常建《题破山寺后禅院》" },
  { text: "但愿人长久，千里共婵娟。", source: "苏轼《水调歌头》" },
  { text: "众鸟高飞尽，孤云独去闲。", source: "李白《独坐敬亭山》" },
  { text: "博观而约取，厚积而薄发。", source: "苏轼《稼说送张琥》" },
  { text: "千淘万漉虽辛苦，吹尽狂沙始到金。", source: "刘禹锡《浪淘沙》" },
  { text: "横看成岭侧成峰，远近高低各不同。", source: "苏轼《题西林壁》" },
];

const index = ref(Math.floor(Math.random() * quotes.length));
const quote = computed(() => quotes[index.value]);

function nextQuote() {
  index.value = (index.value + 1) % quotes.length;
}
</script>

<style lang="scss" scoped>
.hitokoto {
  display: block;
  width: 100%;
  height: 100%;
  min-height: 132px;
  padding: 18px;
  border: 0;
  text-align: left;
  font: inherit;
  cursor: pointer;
  animation: fade 0.5s;
}
.content {
  display: flex;
  height: 100%;
  flex-direction: column;
  justify-content: center;
  gap: 14px;
}
.text {
  font-size: 1rem;
  line-height: 1.48;
}
.from {
  align-self: flex-end;
  color: #e4edf6;
  font-size: 0.79rem;
  text-align: right;
}
</style>
