/**
 * The e-mails' words for the legal duties, in the eight languages: the receipt "Cancel a contract" sends,
 * the confirmations of a pack and of a gift card bought, and what a booking's confirmation carries below the booking:
 * the terms, the line that the legal right of withdrawal stays, the withdrawal information with the EU's model
 * form or the "no right of withdrawal" line (one or the other, never both), the version of the legal texts it was made
 * under and when it was accepted, and the record of an early start asked for. Their own file, so the e-mails' other
 * words stay as they were; the layout (`emails.ts`) reads them beside those.
 *
 * Every legal text is the studio's own, kept by Adminium per install (0.3.86): a confirmation prints the texts of the
 * version its booking or sale was made under (`{{booking.legal.*}}`, `{{purchase.legal.*}}`), never one published
 * since. Where that version holds no text of a kind (a row made before the update, or while nothing was published), the
 * texts 0.2.2 kept in the settings stand in, then the app's own short terms, or for the withdrawal information the
 * placeholder line (`notWritten`) so the owner sees what to fill. The locked lines and the model form are legal-kit's
 * (`../legal/texts.ts`); the business on the form's first line is the install's own (`{{legal.business.*}}`).
 *
 * The confirmations are the app's own templates, which an owner may edit in Adminium; each names the legal blocks every
 * copy must keep (`mustCarry`), and Adminium adds the app's own back to a copy that dropped one.
 *
 * Product research, not legal advice. Drafts until a native speaker has read them.
 */
import { LOCKED } from "../legal/locked.ts";
import { MODEL_FORM, type Locked, type ModelForm } from "../legal/texts.ts";
import type { Tag } from "./labels.ts";

export interface LegalEmailWords {
  receiptSubject: string;
  receiptPre: string;
  receiptHeading: string;
  receiptIntro: string;
  receiptAfter: string;
  /** The receipt's rows: what was sent, as typed. */
  reference: string;
  name: string;
  orderNumber: string;
  cancelling: string;
  whichPart: string;
  received: string;
  /** The receipt's footer line: why this address got it. */
  whyReceipt: string;
  /** Under a confirmation's heading: keep it. */
  keepIt: string;
  termsTitle: string;
  /** The app's own short terms, while the studio has written none (`{HOLD}` the hold's minutes). */
  appTerms: string;
  /** The same for a gift card or a pack bought. */
  appSaleTerms: string;
  policyTitle: string;
  withdrawTitle: string;
  /** In place of a withdrawal text the studio has not written yet. */
  notWritten: string;
  /** The version of the studio's legal texts the booking or the sale was made under (`{N}` its number). */
  versionLine: string;
  /** When the customer accepted them (`{AT}` the moment). */
  acceptedLine: string;
  earlyTitle: string;
  /** "On {AT} you asked us:", before the tick's own words. */
  earlyAsked: string;
  packSubject: string;
  packPre: string;
  packHeading: string;
  packIntro: string;
  pack: string;
  visits: string;
  paid: string;
  packPolicy: string;
  cardSubject: string;
  cardPre: string;
  cardHeading: string;
  cardIntro: string;
  amount: string;
  cardPolicy: string;
}

/**
 * The business behind the studio, as the model form's first line wants it: Adminium's for this install (0.3.86), the
 * owner's in Studio › Legal texts, else the studio's own settings, read live (`legal.identity`); never another
 * install's. `appName` is that business's name; an empty address or e-mail leaves its part out.
 */
const TRADER = "{{appName}}, {{legal.business.address|}}, {{legal.business.email|}}";

/** The model form as an e-mail prints it: the trader's line filled, a translation saying so in its first line. */
export type EmailForm = Omit<ModelForm, "translation">;

export const emailForm = (tag: Tag): EmailForm => {
  const { translation, ...form } = MODEL_FORM[tag];
  return { ...form, intro: translation === null ? form.intro : `${translation} ${form.intro}`, to: form.to.replace("{to}", TRADER) };
};

export const emailLocked = (tag: Tag): Locked => LOCKED[tag];

export const LEGAL_EMAIL_WORDS: Record<Tag, LegalEmailWords> = {
  "en-US": {
    receiptSubject: "We received your cancellation {{withdrawal.number}}",
    receiptPre: "Received {{withdrawal.received_at}}. This is your receipt.",
    receiptHeading: "We received your cancellation",
    receiptIntro: "This is your receipt. It repeats what you sent us, as you typed it.",
    receiptAfter: "{{appName}} checks it against your booking or purchase and replies.",
    reference: "Reference",
    name: "Name",
    orderNumber: "Booking or order number",
    cancelling: "Cancelling",
    whichPart: "Which part",
    received: "Received",
    whyReceipt: "You're getting this e-mail because this address was given when a contract with {{appName}} was cancelled.",
    keepIt: "Keep this e-mail: it holds your booking, our terms, the cancellation policy and, where it applies, how to withdraw.",
    termsTitle: "Terms",
    appTerms: "A booking is made when we e-mail you that you're booked. While a deposit is paid, we hold the time for {HOLD} minutes. Prices are what you pay: there is no tax line, tip or service charge. Payments are made on the payment service's own page; we never see your card.",
    appSaleTerms: "A gift card or a pack is bought when we e-mail you this confirmation. Prices are what you pay: there is no tax line, tip or service charge. Payments are made on the payment service's own page; we never see your card.",
    policyTitle: "Cancellation policy",
    withdrawTitle: "Your right of withdrawal",
    notWritten: "The studio has not written this text yet.",
    versionLine: "The legal texts that apply are version {N}.",
    acceptedLine: "You accepted them on {AT}.",
    earlyTitle: "You asked us to start early",
    earlyAsked: "On {AT} you asked us:",
    packSubject: "Your pack {{purchase.pack_name}} ({{purchase.code}})",
    packPre: "Thank you. Your pack is ready to book with.",
    packHeading: "Your pack is ready",
    packIntro: "Thank you for buying it. Choose it when you book a visit while you're signed in.",
    pack: "Pack",
    visits: "Visits",
    paid: "Paid",
    packPolicy: "A visit booked from your pack can be cancelled or moved for free up to {H} hours before. After that, or if you don't come, the visit is used.",
    cardSubject: "Your gift card purchase ({{purchase.code}})",
    cardPre: "Thank you. The gift card goes out by e-mail.",
    cardHeading: "Thank you for your gift card",
    cardIntro: "We e-mail the gift card to the person it is for, on the day you chose. It pays for any service at the studio.",
    amount: "Amount",
    cardPolicy: "What a gift card pays for a visit comes back to the card if the visit is cancelled up to {H} hours before. After that, or if nobody comes, it is kept.",
  },
  "de-DE": {
    receiptSubject: "Ihr Widerruf {{withdrawal.number}} ist bei uns eingegangen",
    receiptPre: "Eingegangen am {{withdrawal.received_at}}. Dies ist Ihre Eingangsbestätigung.",
    receiptHeading: "Ihr Widerruf ist bei uns eingegangen",
    receiptIntro: "Dies ist Ihre Eingangsbestätigung. Sie wiederholt, was Sie uns geschickt haben, so wie Sie es eingegeben haben.",
    receiptAfter: "{{appName}} prüft ihn anhand Ihrer Buchung oder Ihres Kaufs und antwortet Ihnen.",
    reference: "Referenz",
    name: "Name",
    orderNumber: "Buchungs- oder Bestellnummer",
    cancelling: "Widerrufen wird",
    whichPart: "Welcher Teil",
    received: "Eingegangen",
    whyReceipt: "Sie erhalten diese E-Mail, weil diese Adresse bei einem Widerruf eines Vertrags mit {{appName}} angegeben wurde.",
    keepIt: "Bewahren Sie diese E-Mail auf: Sie enthält Ihre Buchung, unsere Bedingungen, die Stornierungsbedingungen und, wo es gilt, wie Sie widerrufen.",
    termsTitle: "Bedingungen",
    appTerms: "Eine Buchung ist zustande gekommen, wenn wir Ihnen per E-Mail bestätigen, dass Sie gebucht sind. Während eine Anzahlung bezahlt wird, halten wir den Termin {HOLD} Minuten frei. Die Preise sind das, was Sie zahlen: ohne Steuerzeile, Trinkgeld oder Servicegebühr. Bezahlt wird auf der eigenen Seite des Zahlungsdienstes; Ihre Karte sehen wir nie.",
    appSaleTerms: "Eine Geschenkkarte oder ein Paket ist gekauft, wenn wir Ihnen diese Bestätigung per E-Mail schicken. Die Preise sind das, was Sie zahlen: ohne Steuerzeile, Trinkgeld oder Servicegebühr. Bezahlt wird auf der eigenen Seite des Zahlungsdienstes; Ihre Karte sehen wir nie.",
    policyTitle: "Stornierungsbedingungen",
    withdrawTitle: "Ihr Widerrufsrecht",
    notWritten: "Das Studio hat diesen Text noch nicht geschrieben.",
    versionLine: "Es gilt Version {N} unserer Rechtstexte.",
    acceptedLine: "Sie haben sie am {AT} akzeptiert.",
    earlyTitle: "Sie haben uns gebeten, früher zu beginnen",
    earlyAsked: "Am {AT} haben Sie uns gebeten:",
    packSubject: "Ihr Paket {{purchase.pack_name}} ({{purchase.code}})",
    packPre: "Vielen Dank. Sie können mit Ihrem Paket jetzt buchen.",
    packHeading: "Ihr Paket ist bereit",
    packIntro: "Vielen Dank für Ihren Kauf. Wählen Sie es aus, wenn Sie angemeldet einen Termin buchen.",
    pack: "Paket",
    visits: "Termine",
    paid: "Bezahlt",
    packPolicy: "Ein Termin aus Ihrem Paket lässt sich bis {H} Stunden vorher kostenlos stornieren oder verschieben. Danach, oder wenn Sie nicht kommen, ist der Termin verbraucht.",
    cardSubject: "Ihr Geschenkkarten-Kauf ({{purchase.code}})",
    cardPre: "Vielen Dank. Die Geschenkkarte geht per E-Mail hinaus.",
    cardHeading: "Vielen Dank für Ihre Geschenkkarte",
    cardIntro: "Wir schicken die Geschenkkarte am gewählten Tag per E-Mail an die beschenkte Person. Sie gilt für jede Leistung im Studio.",
    amount: "Betrag",
    cardPolicy: "Was eine Geschenkkarte für einen Termin bezahlt, geht auf die Karte zurück, wenn der Termin bis {H} Stunden vorher storniert wird. Danach, oder wenn niemand kommt, bleibt es einbehalten.",
  },
  "fr-FR": {
    receiptSubject: "Nous avons reçu votre rétractation {{withdrawal.number}}",
    receiptPre: "Reçue le {{withdrawal.received_at}}. Voici votre accusé de réception.",
    receiptHeading: "Nous avons reçu votre rétractation",
    receiptIntro: "Voici votre accusé de réception. Il reprend ce que vous nous avez envoyé, tel que vous l'avez saisi.",
    receiptAfter: "{{appName}} la vérifie au regard de votre réservation ou de votre achat et vous répond.",
    reference: "Référence",
    name: "Nom",
    orderNumber: "Numéro de réservation ou de commande",
    cancelling: "Rétractation de",
    whichPart: "Quelle partie",
    received: "Reçue",
    whyReceipt: "Vous recevez cet e-mail parce que cette adresse a été indiquée lors d'une rétractation d'un contrat avec {{appName}}.",
    keepIt: "Conservez cet e-mail : il contient votre réservation, nos conditions, la politique d'annulation et, le cas échéant, la façon de vous rétracter.",
    termsTitle: "Conditions",
    appTerms: "Une réservation est faite lorsque nous vous confirmons par e-mail que vous êtes réservé. Pendant le paiement d'un acompte, nous gardons le créneau {HOLD} minutes. Les prix sont ce que vous payez : sans ligne de taxe, pourboire ni frais de service. Le paiement se fait sur la page du service de paiement ; nous ne voyons jamais votre carte.",
    appSaleTerms: "Une carte cadeau ou un forfait est acheté lorsque nous vous envoyons cette confirmation par e-mail. Les prix sont ce que vous payez : sans ligne de taxe, pourboire ni frais de service. Le paiement se fait sur la page du service de paiement ; nous ne voyons jamais votre carte.",
    policyTitle: "Politique d'annulation",
    withdrawTitle: "Votre droit de rétractation",
    notWritten: "Le studio n'a pas encore rédigé ce texte.",
    versionLine: "La version {N} de nos textes juridiques s'applique.",
    acceptedLine: "Vous les avez acceptés le {AT}.",
    earlyTitle: "Vous nous avez demandé de commencer plus tôt",
    earlyAsked: "Le {AT}, vous nous avez demandé :",
    packSubject: "Votre forfait {{purchase.pack_name}} ({{purchase.code}})",
    packPre: "Merci. Vous pouvez réserver avec votre forfait.",
    packHeading: "Votre forfait est prêt",
    packIntro: "Merci de votre achat. Choisissez-le quand vous réservez une visite en étant connecté.",
    pack: "Forfait",
    visits: "Visites",
    paid: "Payé",
    packPolicy: "Une visite réservée avec votre forfait peut être annulée ou déplacée gratuitement jusqu'à {H} heures avant. Ensuite, ou si vous ne venez pas, la visite est utilisée.",
    cardSubject: "Votre achat de carte cadeau ({{purchase.code}})",
    cardPre: "Merci. La carte cadeau part par e-mail.",
    cardHeading: "Merci pour votre carte cadeau",
    cardIntro: "Nous envoyons la carte cadeau par e-mail à la personne à qui elle est destinée, le jour choisi. Elle paie toute prestation du studio.",
    amount: "Montant",
    cardPolicy: "Ce qu'une carte cadeau paie pour une visite revient sur la carte si la visite est annulée jusqu'à {H} heures avant. Ensuite, ou si personne ne vient, c'est conservé.",
  },
  "da-DK": {
    receiptSubject: "Vi har modtaget din fortrydelse {{withdrawal.number}}",
    receiptPre: "Modtaget {{withdrawal.received_at}}. Dette er din kvittering.",
    receiptHeading: "Vi har modtaget din fortrydelse",
    receiptIntro: "Dette er din kvittering. Den gentager det, du sendte os, som du skrev det.",
    receiptAfter: "{{appName}} tjekker den mod din booking eller dit køb og svarer dig.",
    reference: "Referencenummer",
    name: "Navn",
    orderNumber: "Booking- eller ordrenummer",
    cancelling: "Fortrydelse af",
    whichPart: "Hvilken del",
    received: "Modtaget",
    whyReceipt: "Du får denne e-mail, fordi denne adresse blev oplyst, da en aftale med {{appName}} blev fortrudt.",
    keepIt: "Gem denne e-mail: den indeholder din booking, vores vilkår, afbestillingsreglerne og, hvor det gælder, hvordan du fortryder.",
    termsTitle: "Vilkår",
    appTerms: "En booking er indgået, når vi skriver til dig, at du er booket. Mens et depositum betales, holder vi tiden i {HOLD} minutter. Priserne er det, du betaler: ingen momslinje, drikkepenge eller servicegebyr. Der betales på betalingstjenestens egen side; vi ser aldrig dit kort.",
    appSaleTerms: "Et gavekort eller et klippekort er købt, når vi sender dig denne bekræftelse på e-mail. Priserne er det, du betaler: ingen momslinje, drikkepenge eller servicegebyr. Der betales på betalingstjenestens egen side; vi ser aldrig dit kort.",
    policyTitle: "Afbestillingsregler",
    withdrawTitle: "Din fortrydelsesret",
    notWritten: "Studiet har ikke skrevet denne tekst endnu.",
    versionLine: "Version {N} af vores juridiske tekster gælder.",
    acceptedLine: "Du accepterede dem den {AT}.",
    earlyTitle: "Du bad os om at begynde tidligere",
    earlyAsked: "Den {AT} bad du os om:",
    packSubject: "Dit klippekort {{purchase.pack_name}} ({{purchase.code}})",
    packPre: "Tak. Du kan nu booke med dit klippekort.",
    packHeading: "Dit klippekort er klar",
    packIntro: "Tak for købet. Vælg det, når du booker et besøg, mens du er logget ind.",
    pack: "Klippekort",
    visits: "Besøg",
    paid: "Betalt",
    packPolicy: "Et besøg booket med dit klippekort kan aflyses eller flyttes gratis op til {H} timer før. Derefter, eller hvis du ikke kommer, er besøget brugt.",
    cardSubject: "Dit køb af gavekort ({{purchase.code}})",
    cardPre: "Tak. Gavekortet sendes på e-mail.",
    cardHeading: "Tak for dit gavekort",
    cardIntro: "Vi sender gavekortet på e-mail til den, det er til, på den dag, du valgte. Det betaler for enhver behandling i studiet.",
    amount: "Beløb",
    cardPolicy: "Det, et gavekort betaler for et besøg, går tilbage på kortet, hvis besøget aflyses op til {H} timer før. Derefter, eller hvis ingen kommer, beholdes det.",
  },
  "cs-CZ": {
    receiptSubject: "Vaše odstoupení {{withdrawal.number}} jsme přijali",
    receiptPre: "Přijato {{withdrawal.received_at}}. Toto je vaše potvrzení.",
    receiptHeading: "Vaše odstoupení jsme přijali",
    receiptIntro: "Toto je vaše potvrzení. Opakuje, co jste nám poslali, tak jak jste to napsali.",
    receiptAfter: "{{appName}} ho porovná s vaší rezervací nebo nákupem a odpoví vám.",
    reference: "Číslo podání",
    name: "Jméno",
    orderNumber: "Číslo rezervace nebo objednávky",
    cancelling: "Odstoupení od",
    whichPart: "Která část",
    received: "Přijato",
    whyReceipt: "Tento e-mail dostáváte, protože tato adresa byla uvedena při odstoupení od smlouvy s {{appName}}.",
    keepIt: "Tento e-mail si uschovejte: obsahuje vaši rezervaci, naše podmínky, storno podmínky a tam, kde to platí, jak odstoupit od smlouvy.",
    termsTitle: "Podmínky",
    appTerms: "Rezervace vznikne, když vám e-mailem potvrdíme, že jste rezervováni. Během platby zálohy vám termín držíme {HOLD} minut. Ceny jsou to, co platíte: bez řádku daně, spropitného či servisního poplatku. Platí se na vlastní stránce platební služby; vaši kartu nikdy nevidíme.",
    appSaleTerms: "Dárková karta nebo balíček je zakoupen, když vám pošleme toto potvrzení e-mailem. Ceny jsou to, co platíte: bez řádku daně, spropitného či servisního poplatku. Platí se na vlastní stránce platební služby; vaši kartu nikdy nevidíme.",
    policyTitle: "Storno podmínky",
    withdrawTitle: "Vaše právo na odstoupení od smlouvy",
    notWritten: "Studio tento text zatím nenapsalo.",
    versionLine: "Platí verze {N} našich právních textů.",
    acceptedLine: "Přijali jste je dne {AT}.",
    earlyTitle: "Požádali jste nás o dřívější začátek",
    earlyAsked: "Dne {AT} jste nás požádali:",
    packSubject: "Váš balíček {{purchase.pack_name}} ({{purchase.code}})",
    packPre: "Děkujeme. S balíčkem můžete rezervovat.",
    packHeading: "Váš balíček je připraven",
    packIntro: "Děkujeme za nákup. Vyberte ho při rezervaci návštěvy, když jste přihlášeni.",
    pack: "Balíček",
    visits: "Návštěvy",
    paid: "Zaplaceno",
    packPolicy: "Návštěvu rezervovanou z balíčku můžete zdarma zrušit nebo přesunout až {H} hodin předem. Poté, nebo pokud nepřijdete, je návštěva vyčerpána.",
    cardSubject: "Váš nákup dárkové karty ({{purchase.code}})",
    cardPre: "Děkujeme. Dárková karta odchází e-mailem.",
    cardHeading: "Děkujeme za dárkovou kartu",
    cardIntro: "Dárkovou kartu pošleme e-mailem obdarovanému ve vybraný den. Platí za jakoukoli službu ve studiu.",
    amount: "Částka",
    cardPolicy: "Co dárková karta zaplatí za návštěvu, se na kartu vrátí, pokud se návštěva zruší až {H} hodin předem. Poté, nebo pokud nikdo nepřijde, zůstává zadrženo.",
  },
  "ar-EG": {
    receiptSubject: "استلمنا انسحابك {{withdrawal.number}}",
    receiptPre: "تم الاستلام في {{withdrawal.received_at}}. هذا إيصالك.",
    receiptHeading: "استلمنا انسحابك",
    receiptIntro: "هذا إيصالك. يكرر ما أرسلته إلينا كما كتبته.",
    receiptAfter: "يراجعه {{appName}} مقابل حجزك أو شرائك ويرد عليك.",
    reference: "المرجع",
    name: "الاسم",
    orderNumber: "رقم الحجز أو الطلب",
    cancelling: "الانسحاب من",
    whichPart: "أي جزء",
    received: "تاريخ الاستلام",
    whyReceipt: "تصلك هذه الرسالة لأن هذا العنوان ذُكر عند الانسحاب من عقد مع {{appName}}.",
    keepIt: "احتفظ بهذه الرسالة: فهي تتضمن حجزك وشروطنا وسياسة الإلغاء، وطريقة الانسحاب حيث ينطبق ذلك.",
    termsTitle: "الشروط",
    appTerms: "يتم الحجز عندما نؤكد لك بالبريد الإلكتروني أنك حجزت. أثناء دفع العربون نحجز الموعد لمدة {HOLD} دقيقة. الأسعار هي ما تدفعه: بلا سطر ضريبة أو بقشيش أو رسوم خدمة. يتم الدفع على صفحة خدمة الدفع نفسها؛ لا نرى بطاقتك أبدًا.",
    appSaleTerms: "يتم شراء بطاقة الهدية أو الباقة عندما نرسل إليك هذا التأكيد بالبريد الإلكتروني. الأسعار هي ما تدفعه: بلا سطر ضريبة أو بقشيش أو رسوم خدمة. يتم الدفع على صفحة خدمة الدفع نفسها؛ لا نرى بطاقتك أبدًا.",
    policyTitle: "سياسة الإلغاء",
    withdrawTitle: "حقك في الانسحاب",
    notWritten: "لم يكتب الاستوديو هذا النص بعد.",
    versionLine: "يسري الإصدار {N} من نصوصنا القانونية.",
    acceptedLine: "قبلتها في {AT}.",
    earlyTitle: "طلبت منا البدء مبكرًا",
    earlyAsked: "في {AT} طلبت منا:",
    packSubject: "باقتك {{purchase.pack_name}} ({{purchase.code}})",
    packPre: "شكرًا لك. باقتك جاهزة للحجز.",
    packHeading: "باقتك جاهزة",
    packIntro: "شكرًا لشرائك. اخترها عند حجز زيارة وأنت مسجّل الدخول.",
    pack: "الباقة",
    visits: "الزيارات",
    paid: "المدفوع",
    packPolicy: "يمكن إلغاء الزيارة المحجوزة من باقتك أو نقلها مجانًا حتى {H} ساعة قبل موعدها. بعد ذلك، أو إذا لم تحضر، تُحتسب الزيارة.",
    cardSubject: "شراؤك لبطاقة الهدية ({{purchase.code}})",
    cardPre: "شكرًا لك. ستُرسل بطاقة الهدية بالبريد الإلكتروني.",
    cardHeading: "شكرًا على بطاقة الهدية",
    cardIntro: "نرسل بطاقة الهدية بالبريد الإلكتروني إلى الشخص المهداة إليه في اليوم الذي اخترته. وهي تدفع ثمن أي خدمة في الاستوديو.",
    amount: "المبلغ",
    cardPolicy: "ما تدفعه بطاقة الهدية لزيارة يعود إلى البطاقة إذا أُلغيت الزيارة حتى {H} ساعة قبل موعدها. بعد ذلك، أو إذا لم يحضر أحد، يُحتفظ به.",
  },
  "zh-CN": {
    receiptSubject: "我们已收到您的撤销 {{withdrawal.number}}",
    receiptPre: "收到时间 {{withdrawal.received_at}}。这是您的回执。",
    receiptHeading: "我们已收到您的撤销",
    receiptIntro: "这是您的回执。它按您填写的原样重复您发给我们的内容。",
    receiptAfter: "{{appName}} 会对照您的预约或购买核对后回复您。",
    reference: "编号",
    name: "姓名",
    orderNumber: "预约号或订单号",
    cancelling: "撤销内容",
    whichPart: "哪一部分",
    received: "收到时间",
    whyReceipt: "您收到此邮件，是因为在撤销与 {{appName}} 的合同时填写了此地址。",
    keepIt: "请保存此邮件：其中包含您的预约、我们的条款、取消政策，以及适用时的撤销方法。",
    termsTitle: "条款",
    appTerms: "我们通过邮件确认您已预约时，预约即告成立。支付定金期间，我们为您保留该时段 {HOLD} 分钟。价格即您所付金额：没有税费、小费或服务费。付款在支付服务自己的页面上完成；我们从不会看到您的银行卡。",
    appSaleTerms: "我们通过邮件向您发送此确认时，礼品卡或套餐即告购买成功。价格即您所付金额：没有税费、小费或服务费。付款在支付服务自己的页面上完成；我们从不会看到您的银行卡。",
    policyTitle: "取消政策",
    withdrawTitle: "您的撤销权",
    notWritten: "工作室尚未撰写此文本。",
    versionLine: "适用我们法律文本的第 {N} 版。",
    acceptedLine: "您于 {AT} 接受了这些文本。",
    earlyTitle: "您请求我们提前开始",
    earlyAsked: "您于 {AT} 向我们请求：",
    packSubject: "您的套餐 {{purchase.pack_name}}（{{purchase.code}}）",
    packPre: "谢谢。您现在可以用套餐预约了。",
    packHeading: "您的套餐已就绪",
    packIntro: "感谢您的购买。登录后预约到访时选择它即可。",
    pack: "套餐",
    visits: "次数",
    paid: "已付",
    packPolicy: "用套餐预约的到访，最迟可在 {H} 小时前免费取消或改期。此后取消或未到场，该次到访即视为已使用。",
    cardSubject: "您购买的礼品卡（{{purchase.code}}）",
    cardPre: "谢谢。礼品卡将通过邮件发出。",
    cardHeading: "感谢您购买礼品卡",
    cardIntro: "我们会在您选择的日期，通过邮件把礼品卡发给受赠人。它可用于工作室的任何服务。",
    amount: "金额",
    cardPolicy: "礼品卡为某次到访支付的金额，如果该到访最迟在 {H} 小时前取消，会退回卡中。此后取消或无人到场，则不予退回。",
  },
  "zh-TW": {
    receiptSubject: "我們已收到您的撤銷 {{withdrawal.number}}",
    receiptPre: "收到時間 {{withdrawal.received_at}}。這是您的回執。",
    receiptHeading: "我們已收到您的撤銷",
    receiptIntro: "這是您的回執。它依您填寫的原樣重述您寄給我們的內容。",
    receiptAfter: "{{appName}} 會對照您的預約或購買核對後回覆您。",
    reference: "編號",
    name: "姓名",
    orderNumber: "預約編號或訂單編號",
    cancelling: "撤銷內容",
    whichPart: "哪一部分",
    received: "收到時間",
    whyReceipt: "您收到此郵件，是因為在撤銷與 {{appName}} 的合約時填寫了此地址。",
    keepIt: "請保存此郵件：其中包含您的預約、我們的條款、取消政策，以及適用時的撤銷方式。",
    termsTitle: "條款",
    appTerms: "我們以電子郵件確認您已預約時，預約即告成立。支付訂金期間，我們為您保留該時段 {HOLD} 分鐘。價格即您所付金額：沒有稅金、小費或服務費。付款在支付服務自己的頁面上完成；我們從不會看到您的信用卡。",
    appSaleTerms: "我們以電子郵件寄出此確認時，禮物卡或套餐即告購買成功。價格即您所付金額：沒有稅金、小費或服務費。付款在支付服務自己的頁面上完成；我們從不會看到您的信用卡。",
    policyTitle: "取消政策",
    withdrawTitle: "您的撤銷權",
    notWritten: "工作室尚未撰寫此文字。",
    versionLine: "適用我們法律文本的第 {N} 版。",
    acceptedLine: "您於 {AT} 接受了這些文本。",
    earlyTitle: "您請求我們提前開始",
    earlyAsked: "您於 {AT} 向我們請求：",
    packSubject: "您的套餐 {{purchase.pack_name}}（{{purchase.code}}）",
    packPre: "謝謝。您現在可以用套餐預約了。",
    packHeading: "您的套餐已就緒",
    packIntro: "感謝您的購買。登入後預約到訪時選擇它即可。",
    pack: "套餐",
    visits: "次數",
    paid: "已付",
    packPolicy: "用套餐預約的到訪，最遲可在 {H} 小時前免費取消或改期。此後取消或未到場，該次到訪即視為已使用。",
    cardSubject: "您購買的禮物卡（{{purchase.code}}）",
    cardPre: "謝謝。禮物卡將以電子郵件寄出。",
    cardHeading: "感謝您購買禮物卡",
    cardIntro: "我們會在您選擇的日期，以電子郵件把禮物卡寄給受贈人。它可用於工作室的任何服務。",
    amount: "金額",
    cardPolicy: "禮物卡為某次到訪支付的金額，如果該到訪最遲在 {H} 小時前取消，會退回卡中。此後取消或無人到場，則不予退回。",
  },
};
