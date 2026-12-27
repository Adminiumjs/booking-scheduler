/** The words of `translations/customer/*.json` (`catch.*`), here because the file that carries them may be the one that is gone. */
type Words = readonly [title: string, body: string, again: string];
export const AGAIN: Readonly<Record<string, Words>> = {
  en: ["This page could not be opened", "It was probably updated a moment ago. Load it again and go on where you were.", "Load again"],
  de: ["Diese Seite ließ sich nicht öffnen", "Sie wurde wahrscheinlich gerade aktualisiert. Laden Sie sie neu und machen Sie weiter, wo Sie waren.", "Neu laden"],
  fr: ["Cette page n’a pas pu s’ouvrir", "Elle vient probablement d’être mise à jour. Rechargez-la et reprenez où vous en étiez.", "Recharger"],
  cs: ["Tuto stránku se nepodařilo otevřít", "Nejspíš se právě aktualizovala. Načtěte ji znovu a pokračujte, kde jste skončili.", "Načíst znovu"],
  da: ["Siden kunne ikke åbnes", "Den er sikkert lige blevet opdateret. Indlæs den igen, og fortsæt, hvor du slap.", "Indlæs igen"],
  "zh-CN": ["无法打开此页面", "它可能刚刚更新过。重新加载后即可继续。", "重新加载"],
  "zh-TW": ["無法開啟此頁面", "它可能剛剛更新過。重新載入後即可繼續。", "重新載入"],
  ar: ["تعذّر فتح هذه الصفحة", "ربما جرى تحديثها قبل قليل. أعد تحميلها وتابع من حيث توقفت.", "إعادة التحميل"],
};

/** In the first of the reader's languages the app speaks, or English. */
export function againWords(languages: readonly string[]): Words {
  for (const one of languages) {
    const words = AGAIN[one] ?? AGAIN[one.slice(0, 2)];
    if (words !== undefined) return words;
  }
  return AGAIN["en"]!;
}
