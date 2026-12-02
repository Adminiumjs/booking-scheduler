/**
 * The legal texts Bookings carries itself (plan 84, W0), in the eight languages it ships: the EU's model withdrawal form,
 * and the locked lines no studio and no skin may change: the contract buttons' words, the early-start tick, the "no right
 * of withdrawal" line for a leisure booking on a set date, and the cancellation policy's line that the legal right stays.
 * Everything else legal is the studio's own text (its legal notice, privacy notice, terms and withdrawal information),
 * which the app never writes (CD4).
 *
 * Copied from Maker Shop's B0 and the Online Shop's OS-L (`src/legal/texts.ts` there), one file, so the later move onto
 * `@adminiumjs/legal-kit` is one import.
 *
 * Product research, not legal advice (`workplan/84-research/F-law-per-app.md`).
 *
 *   - The model form is the statutory one (Directive 2011/83/EU, Annex I(B); in Germany Anlage 2 to Art. 246a § 1
 *     EGBGB), in the official wording of each EU language the app ships (English, German, French, Danish, Czech). The
 *     studio's own name, address and e-mail fill its first line. Arabic and Chinese have no official version: theirs are
 *     translations, and say so.
 *   - The contract buttons carry the law's own words where a language has them: German "zahlungspflichtig buchen" and
 *     "zahlungspflichtig bestellen" (§ 312j(3) BGB); French, Danish and Czech the wording of the directive's own language
 *     versions; Arabic and Chinese an equally plain wording. Never the amount (CD32). A visit paid from a pack creates no
 *     duty to pay, so its button is a plain "Book" (plan 84 O3).
 *   - The early-start tick carries § 356(5) and § 357a(2) BGB in one sentence: the customer asks to start before the 14
 *     days end, knows the right lapses once the service is fully done, and owes value for what was done (plan 84 Q17).
 *   - "Cancel a contract" is § 356a BGB's "Vertrag widerrufen".
 *
 * Drafts until a native speaker and the owner's legal review have read them.
 */
import type { Tag } from "../manifest/labels.ts";

/** The model withdrawal form, line by line. `to` is the trader's line; `{to}` is where the shop's name and address go. */
export interface ModelForm {
  title: string;
  /** The form's own first line, in brackets. */
  intro: string;
  to: string;
  lines: string[];
  note: string;
  /** Set where the language has no official version: the line that says this is a translation. */
  translation: string | null;
}

export const MODEL_FORM: Record<Tag, ModelForm> = {
  "en-US": {
    title: "Model withdrawal form",
    intro: "(Complete and return this form only if you wish to withdraw from the contract.)",
    to: "To {to}:",
    lines: [
      "I/We (*) hereby give notice that I/We (*) withdraw from my/our (*) contract of sale of the following goods (*)/for the provision of the following service (*),",
      "Ordered on (*)/received on (*),",
      "Name of consumer(s),",
      "Address of consumer(s),",
      "Signature of consumer(s) (only if this form is notified on paper),",
      "Date",
    ],
    note: "(*) Delete as appropriate.",
    translation: null,
  },
  "de-DE": {
    title: "Muster-Widerrufsformular",
    intro: "(Wenn Sie den Vertrag widerrufen wollen, dann füllen Sie bitte dieses Formular aus und senden Sie es zurück.)",
    to: "An {to}:",
    lines: [
      "Hiermit widerrufe(n) ich/wir (*) den von mir/uns (*) abgeschlossenen Vertrag über den Kauf der folgenden Waren (*)/die Erbringung der folgenden Dienstleistung (*)",
      "Bestellt am (*)/erhalten am (*)",
      "Name des/der Verbraucher(s)",
      "Anschrift des/der Verbraucher(s)",
      "Unterschrift des/der Verbraucher(s) (nur bei Mitteilung auf Papier)",
      "Datum",
    ],
    note: "(*) Unzutreffendes streichen.",
    translation: null,
  },
  "fr-FR": {
    title: "Formulaire de rétractation",
    intro: "(Veuillez compléter et renvoyer le présent formulaire uniquement si vous souhaitez vous rétracter du contrat.)",
    to: "À l'attention de {to} :",
    lines: [
      "Je/Nous (*) vous notifie/notifions (*) par la présente ma/notre (*) rétractation du contrat portant sur la vente du bien (*)/pour la prestation de services (*) ci-dessous :",
      "Commandé le (*)/reçu le (*) :",
      "Nom du (des) consommateur(s) :",
      "Adresse du (des) consommateur(s) :",
      "Signature du (des) consommateur(s) (uniquement en cas de notification du présent formulaire sur papier) :",
      "Date :",
    ],
    note: "(*) Rayez la mention inutile.",
    translation: null,
  },
  "da-DK": {
    title: "Standardfortrydelsesformular",
    intro: "(Denne formular udfyldes og returneres kun, hvis fortrydelsesretten gøres gældende)",
    to: "Til {to}:",
    lines: [
      "Jeg/Vi (*) meddeler herved, at jeg/vi (*) ønsker at gøre fortrydelsesretten gældende i forbindelse med min/vores (*) købsaftale om følgende varer (*)/levering af følgende tjenesteydelser (*)",
      // Spaced round the slash: "/mo" is a run the release sweep bans in built output.
      "Bestilt den (*) / modtaget den (*)",
      "Forbrugerens/forbrugernes navn",
      "Forbrugerens/forbrugernes adresse",
      "Forbrugerens/forbrugernes underskrift (kun hvis formularens indhold meddeles på papir)",
      "Dato",
    ],
    note: "(*) Det ikke-relevante udstreges.",
    translation: null,
  },
  "cs-CZ": {
    title: "Vzorový formulář pro odstoupení od smlouvy",
    intro: "(vyplňte tento formulář a pošlete jej zpět pouze v případě, že chcete odstoupit od smlouvy)",
    to: "Adresát: {to}",
    lines: [
      "Oznamuji/oznamujeme (*), že tímto odstupuji/odstupujeme (*) od smlouvy o nákupu tohoto zboží (*)/o poskytnutí těchto služeb (*)",
      "Datum objednání (*)/datum obdržení (*)",
      "Jméno a příjmení spotřebitele/spotřebitelů",
      "Adresa spotřebitele/spotřebitelů",
      "Podpis spotřebitele/spotřebitelů (pouze pokud je tento formulář zasílán v listinné podobě)",
      "Datum",
    ],
    note: "(*) Nehodící se škrtněte nebo údaje doplňte.",
    translation: null,
  },
  "ar-EG": {
    title: "نموذج الانسحاب من العقد",
    intro: "(املأ هذا النموذج وأرسله فقط إذا كنت ترغب في الانسحاب من العقد)",
    to: "إلى {to}:",
    lines: [
      "أُخطركم/نُخطركم (*) بموجب هذا بأنني/بأننا (*) أنسحب/ننسحب (*) من عقد شراء البضائع التالية (*)/تقديم الخدمة التالية (*)",
      "تاريخ الطلب (*)/تاريخ الاستلام (*)",
      "اسم المستهلك/المستهلكين",
      "عنوان المستهلك/المستهلكين",
      "توقيع المستهلك/المستهلكين (فقط إذا أُرسل هذا النموذج ورقيًا)",
      "التاريخ",
    ],
    note: "(*) احذف ما لا ينطبق.",
    translation: "ترجمة لنموذج الاتحاد الأوروبي، للاطلاع فقط.",
  },
  "zh-CN": {
    title: "示范撤销表格",
    intro: "（仅在您希望撤销合同时，才填写并寄回此表格）",
    to: "致 {to}：",
    lines: [
      "本人/我们（*）特此通知，本人/我们（*）撤销本人/我们（*）关于购买以下商品（*）/提供以下服务（*）的合同",
      "订购日期（*）/收货日期（*）",
      "消费者姓名",
      "消费者地址",
      "消费者签名（仅在以纸质方式发送本表格时）",
      "日期",
    ],
    note: "（*）请删去不适用者。",
    translation: "欧盟示范表格的译文，仅供参考。",
  },
  "zh-TW": {
    title: "示範撤銷表格",
    intro: "（僅在您希望撤銷合約時，才填寫並寄回此表格）",
    to: "致 {to}：",
    lines: [
      "本人/我們（*）特此通知，本人/我們（*）撤銷本人/我們（*）關於購買以下商品（*）/提供以下服務（*）的合約",
      "訂購日期（*）/收貨日期（*）",
      "消費者姓名",
      "消費者地址",
      "消費者簽名（僅在以紙本方式寄送本表格時）",
      "日期",
    ],
    note: "（*）請刪去不適用者。",
    translation: "歐盟示範表格的譯文，僅供參考。",
  },
};

/** The locked lines, one set per language. */
export interface Locked {
  /** A booking that creates a duty to pay: online, by deposit, or at the studio. */
  bookPay: string;
  /** A gift card or a pack. */
  buyPay: string;
  /** A visit paid from a pack: nothing is paid at it (O3). */
  book: string;
  /** The withdrawal button (§ 356a BGB). */
  cancelContract: string;
  /** The early-start tick (§ 356(5), § 357a(2) BGB). */
  earlyStart: string;
  earlyRequired: string;
  /** A leisure booking on a set date (§ 312g(2) no. 9 BGB). */
  noWithdrawal: string;
  /** The cancellation policy's line that the legal right stays (plan 84 Q17). */
  rightStays: string;
}

export const LOCKED: Record<Tag, Locked> = {
  "en-US": {
    bookPay: "Book and pay",
    buyPay: "Buy and pay",
    book: "Book",
    cancelContract: "Cancel a contract",
    earlyStart: "I ask you to start before my 14-day withdrawal period ends. I know that my right of withdrawal ends once the service is fully done, and that if I withdraw earlier I pay for what was already done.",
    earlyRequired: "Required to book this time.",
    noWithdrawal: "No right of withdrawal: a booking for a set date",
    rightStays: "Your legal right of withdrawal is not affected: within 14 days of booking you may withdraw at no cost as long as we have not started.",
  },
  "de-DE": {
    bookPay: "Zahlungspflichtig buchen",
    buyPay: "Zahlungspflichtig bestellen",
    book: "Buchen",
    cancelContract: "Vertrag widerrufen",
    earlyStart: "Ich bitte Sie, vor Ablauf meiner 14-tägigen Widerrufsfrist zu beginnen. Mir ist bekannt, dass mein Widerrufsrecht erlischt, sobald die Leistung vollständig erbracht ist, und dass ich bei einem früheren Widerruf für die bereits erbrachte Leistung zahle.",
    earlyRequired: "Erforderlich, um diesen Termin zu buchen.",
    noWithdrawal: "Kein Widerrufsrecht: eine Buchung für einen festen Termin",
    rightStays: "Ihr gesetzliches Widerrufsrecht bleibt unberührt: Innerhalb von 14 Tagen nach der Buchung können Sie kostenlos widerrufen, solange wir noch nicht begonnen haben.",
  },
  "fr-FR": {
    bookPay: "Réservation avec obligation de paiement",
    buyPay: "Commande avec obligation de paiement",
    book: "Réserver",
    cancelContract: "Se rétracter du contrat",
    earlyStart: "Je vous demande de commencer avant la fin de mon délai de rétractation de 14 jours. Je sais que mon droit de rétractation prend fin une fois la prestation entièrement exécutée, et que si je me rétracte plus tôt, je paie ce qui a déjà été fait.",
    earlyRequired: "Nécessaire pour réserver ce créneau.",
    noWithdrawal: "Pas de droit de rétractation : une réservation pour une date fixe",
    rightStays: "Votre droit légal de rétractation n'est pas affecté : dans les 14 jours suivant la réservation, vous pouvez vous rétracter sans frais tant que nous n'avons pas commencé.",
  },
  "da-DK": {
    bookPay: "Booking med betalingsforpligtelse",
    buyPay: "Ordre med betalingsforpligtelse",
    book: "Book",
    cancelContract: "Fortryd aftalen",
    earlyStart: "Jeg beder jer om at begynde, før min fortrydelsesfrist på 14 dage udløber. Jeg ved, at min fortrydelsesret ophører, når ydelsen er fuldt udført, og at jeg betaler for det, der allerede er udført, hvis jeg fortryder før.",
    earlyRequired: "Påkrævet for at booke denne tid.",
    noWithdrawal: "Ingen fortrydelsesret: en booking til en fast dato",
    rightStays: "Din lovbestemte fortrydelsesret berøres ikke: inden for 14 dage efter bookingen kan du fortryde uden omkostninger, så længe vi ikke er gået i gang.",
  },
  "cs-CZ": {
    bookPay: "Rezervace zavazující k platbě",
    buyPay: "Objednávka zavazující k platbě",
    book: "Rezervovat",
    cancelContract: "Odstoupit od smlouvy",
    earlyStart: "Žádám vás, abyste začali před uplynutím mé čtrnáctidenní lhůty pro odstoupení od smlouvy. Beru na vědomí, že mé právo na odstoupení zaniká úplným poskytnutím služby a že při dřívějším odstoupení zaplatím za to, co již bylo poskytnuto.",
    earlyRequired: "Nutné pro rezervaci tohoto termínu.",
    noWithdrawal: "Bez práva na odstoupení od smlouvy: rezervace na pevný termín",
    rightStays: "Vaše zákonné právo na odstoupení od smlouvy tím není dotčeno: do 14 dnů od rezervace můžete bezplatně odstoupit, dokud jsme nezačali.",
  },
  "ar-EG": {
    bookPay: "احجز مع الالتزام بالدفع",
    buyPay: "اشترِ مع الالتزام بالدفع",
    book: "احجز",
    cancelContract: "إلغاء العقد",
    earlyStart: "أطلب منكم البدء قبل انتهاء مهلة الانسحاب البالغة 14 يومًا. أعلم أن حقي في الانسحاب ينتهي بمجرد تقديم الخدمة كاملةً، وأنني إذا انسحبت قبل ذلك أدفع مقابل ما قُدِّم بالفعل.",
    earlyRequired: "مطلوب لحجز هذا الموعد.",
    noWithdrawal: "لا يوجد حق في الانسحاب: حجز لموعد محدد",
    rightStays: "لا يتأثر حقك القانوني في الانسحاب: خلال 14 يومًا من الحجز يمكنك الانسحاب دون أي تكلفة ما دمنا لم نبدأ.",
  },
  "zh-CN": {
    bookPay: "预订并付款",
    buyPay: "购买并付款",
    book: "预订",
    cancelContract: "撤销合同",
    earlyStart: "我请求你们在我的14天撤销期结束前开始提供服务。我知道服务全部完成后我的撤销权即告终止，且如果我在此之前撤销，需为已提供的部分付费。",
    earlyRequired: "预订此时段时必须勾选。",
    noWithdrawal: "无撤销权：固定日期的预约",
    rightStays: "您的法定撤销权不受影响：预约后14天内，只要我们尚未开始，您可以免费撤销。",
  },
  "zh-TW": {
    bookPay: "預訂並付款",
    buyPay: "購買並付款",
    book: "預訂",
    cancelContract: "撤銷合約",
    earlyStart: "我請求你們在我的14天撤銷期結束前開始提供服務。我知道服務全部完成後我的撤銷權即告終止，且如果我在此之前撤銷，需為已提供的部分付費。",
    earlyRequired: "預訂此時段時必須勾選。",
    noWithdrawal: "無撤銷權：固定日期的預約",
    rightStays: "您的法定撤銷權不受影響：預約後14天內，只要我們尚未開始，您可以免費撤銷。",
  },
};

/** One language's locked lines; English for a language the app does not ship. */
export const lockedFor = (tag: string): Locked => LOCKED[tag as Tag] ?? LOCKED["en-US"];

/** The model form in one language; English for a language the app does not ship. */
export const modelFormFor = (tag: string): ModelForm => MODEL_FORM[tag as Tag] ?? MODEL_FORM["en-US"];
