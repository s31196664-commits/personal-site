const pendingTranslations = new Map();
const browserTranslators = new Map();
const hangul = /\p{Script=Hangul}/u;
const kana = /[\p{Script=Hiragana}\p{Script=Katakana}]/u;
const han = /\p{Script=Han}/u;
const latin = /\p{Script=Latin}/u;
const englishWord = /\b(?:i|you|your|me|my|we|our|the|and|to|is|are|that|with|it|don't|can't|love)\b/i;
const russian = /\p{Script=Cyrillic}/u;
const portuguese = /(?:[ãõ]|\b(?:você|também|quando|nunca|comigo)\b)/iu;

export function lineLyricLanguage(text, songLanguage) {
  if (hangul.test(text)) return "ko";
  if (kana.test(text)) return "ja";
  if (han.test(text)) return songLanguage === "ja" ? "ja" : "";
  if (russian.test(text)) return "ru";
  if (!latin.test(text)) return "";
  if (portuguese.test(text)) return "pt";
  if (englishWord.test(text) || songLanguage !== "pt") return "en";
  return "pt";
}

export function songLyricLanguage(lines) {
  const sample = lines.map(([, text]) => text).join(" ");
  if ((sample.match(/\p{Script=Hangul}/gu)?.length ?? 0) >= 8) return "ko";
  if ((sample.match(/[\p{Script=Hiragana}\p{Script=Katakana}]/gu)?.length ?? 0) >= 8) return "ja";
  if (han.test(sample)) return "";
  if (russian.test(sample)) return "ru";
  if (portuguese.test(sample)) return "pt";
  return latin.test(sample) ? "en" : "";
}

async function getBrowserTranslator(sourceLanguage) {
  if (!globalThis.Translator) return null;
  const options = { sourceLanguage, targetLanguage: "zh" };
  try {
    if ((await globalThis.Translator.availability(options)) === "available") {
      return await globalThis.Translator.create(options);
    }
  } catch {
    // Browser translation is optional.
  }
  return null;
}

async function translate(text, sourceLanguage) {
  if (!browserTranslators.has(sourceLanguage)) {
    browserTranslators.set(sourceLanguage, getBrowserTranslator(sourceLanguage));
  }
  const native = await browserTranslators.get(sourceLanguage);
  if (native) {
    try {
      const translated = await native.translate(text);
      if (han.test(translated)) return translated;
    } catch {
      // Fall back when the local model is unavailable.
    }
  }

  if (new TextEncoder().encode(text).length > 500) return "";
  const query = new URLSearchParams({ q: text, langpair: `${sourceLanguage}|zh-CN` });
  const response = await fetch(`https://api.mymemory.translated.net/get?${query}`, {
    signal: AbortSignal.timeout(8500),
  });
  if (!response.ok) throw new Error("翻译服务请求失败");
  const data = await response.json();
  if (Number(data.responseStatus) !== 200) throw new Error("翻译服务暂不可用");
  const translation = data.responseData?.translatedText;
  if (typeof translation !== "string" || !han.test(translation)) return "";
  const decoded = document.createElement("textarea");
  decoded.innerHTML = translation;
  return decoded.value.trim();
}

export function translateLyricLine(text, sourceLanguage) {
  const normalized = text.trim().replace(/\s+/g, " ");
  const key = `${sourceLanguage}:${normalized}`;
  if (!pendingTranslations.has(key)) {
    pendingTranslations.set(key, translate(normalized, sourceLanguage).catch((error) => {
      pendingTranslations.delete(key);
      throw error;
    }));
  }
  return pendingTranslations.get(key);
}
