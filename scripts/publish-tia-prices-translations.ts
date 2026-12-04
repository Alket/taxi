/**
 * Idempotent upsert of German (de), Turkish (tr), and Italian (it) translations
 * for /blog/tirana-airport-taxi-prices.
 *
 * Uses only @prisma/client so it runs cleanly inside the standalone Docker image.
 *
 * Usage:
 *   Local:      npx tsx scripts/publish-tia-prices-translations.ts
 *   Production: docker compose exec app tsx scripts/publish-tia-prices-translations.ts
 */
import { PrismaClient } from "@prisma/client"

const prisma = new PrismaClient()

const SLUG = "blog/tirana-airport-taxi-prices"
const PUBLISHED_AT = "2026-12-04"
const UPDATED_AT = "2026-12-04"
const HERO_IMG =
  "/uploads/pages/tirana-airport-transfers-taxi-uber-guide-2026-a6de0d.webp"

type LocalePack = {
  locale: "de" | "tr" | "it"
  label: string
  seoTitle: string
  seoDescription: string
  sections: object[]
}

const PACKS: LocalePack[] = [
  // =========================================================================
  // GERMAN (de)
  // =========================================================================
  {
    locale: "de",
    label: "Flughafen Tirana Taxi Preise (2026/2027)",
    seoTitle:
      "Flughafen Tirana Taxi Preise 2026/2027: Festpreise für Transfers",
    seoDescription:
      "Aktuelle Festpreise 2026/2027 ab Flughafen Tirana (TIA) für 20+ Ziele in Albanien & Kosovo: Tirana 20 €, Durrës 50 €, Berat 90 €, Shkodër 90 €, Vlorë 120 €, Sarandë 170 €, Ksamil 180 €.",
    sections: [
      {
        id: "tia-prices-de-title",
        type: "heading",
        key: "title.heading",
        heading:
          "Flughafen Tirana Taxi Preise: Komplette Festpreistabelle (2026/2027)",
        level: 1,
      },
      { id: "tia-prices-de-cat", type: "text", key: "meta.category", body: "airport-transport" },
      {
        id: "tia-prices-de-excerpt",
        type: "text",
        key: "meta.excerpt",
        body: "Aktuelle Festpreise 2026/2027 vom Flughafen Tirana (TIA) nach Tirana Zentrum, Durrës, Berat, Shkodër, Vlorë, Sarandë, Ksamil, Theth und Kosovo – inkl. Limousinen- und Minivan-Tarifen.",
      },
      {
        id: "tia-prices-de-takeaway",
        type: "text",
        key: "meta.quickTakeaway",
        body: "Private Flughafentransfers ab dem Flughafen Tirana (TIA) kosten 2026/2027 zum Festpreis ab 20 € ins Zentrum von Tirana, 50 € nach Durrës, 90 € nach Berat oder Shkodër, 120 € nach Vlorë, 170 € nach Sarandë und 180 € nach Ksamil (Limousine bis 4 Personen). Alle Preise gelten pro Fahrzeug – nicht pro Person – inklusive Flugverfolgung, Meet & Greet und Bar- oder Kartenzahlung.",
      },
      { id: "tia-prices-de-pub", type: "text", key: "meta.publishedAt", body: PUBLISHED_AT },
      { id: "tia-prices-de-upd", type: "text", key: "meta.updatedAt", body: UPDATED_AT },
      { id: "tia-prices-de-rt", type: "text", key: "meta.readTime", body: "6" },
      { id: "tia-prices-de-author", type: "text", key: "meta.authorId", body: "landed-team" },
      {
        id: "tia-prices-de-related",
        type: "text",
        key: "meta.relatedDestinations",
        body: "tirana, durres, berat, shkoder, vlore, sarande, ksamil",
      },
      {
        id: "tia-prices-de-hero",
        type: "image",
        key: "hero.image",
        src: HERO_IMG,
        alt: "Privates Transferfahrzeug vor dem Terminal des Flughafens Tirana",
      },
      {
        id: "tia-prices-de-b1",
        type: "text",
        key: "body.1",
        body: "Ob Städtereise nach Tirana, Winterurlaub in Berat oder Shkodër oder Sommerurlaub an der Albanischen Riviera in Sarandë und Ksamil: Wer die echten Taxipreise ab dem Flughafen Tirana (TIA / Rinas) vorab kennt, vermeidet überhöhte Spontanpreise am Terminal. Hier finden Sie unsere vollständige Festpreistabelle für 2026/2027.",
      },
      {
        id: "tia-prices-de-b2",
        type: "heading",
        key: "body.2",
        heading: "Was kostet ein Taxi vom Flughafen Tirana 2026/2027?",
        level: 2,
      },
      {
        id: "tia-prices-de-b3",
        type: "text",
        key: "body.3",
        body: "Alle untenstehenden Tarife sind garantierte Festpreise pro Fahrzeug ohne Nachtzuschlag. Eine Limousine bietet Platz für bis zu 4 Fahrgäste, ein Minivan für bis zu 8 Fahrgäste inklusive Gepäck.",
      },
      {
        id: "tia-prices-de-b4",
        type: "table",
        key: "body.4",
        heading: "Ganzjahres-Ziele & Zentralalbanien ab Flughafen Tirana (TIA)",
        headers: ["Ziel", "Fahrzeit", "Limousine (1–4 Pers.)", "Minivan (5–8 Pers.)"],
        rows: [
          ["Tirana Zentrum", "25–35 Min.", "€20", "€40"],
          ["Krujë", "35–45 Min.", "€45", "€90"],
          ["Durrës", "35–45 Min.", "€50", "€60"],
          ["Gjiri i Lalzit", "40–50 Min.", "€50", "€90"],
          ["Golem", "45–55 Min.", "€55", "€80"],
          ["Elbasan", "55–65 Min.", "€60", "€100"],
          ["Shëngjin", "1 Std. 05 Min.", "€65", "€100"],
          ["Shkodër", "1 Std. 30 Min.", "€90", "€100"],
          ["Berat", "1 Std. 45 Min.", "€90", "€110"],
          ["Vlorë", "2 Std. 00 Min.", "€120", "€150"],
        ],
      },
      {
        id: "tia-prices-de-b5",
        type: "mid_cta",
        key: "body.5",
        heading: "Festpreis vor Abflug sichern",
        question: "Flughafen-Tirana-Transfer in 60 Sekunden buchen",
        body: "Inklusive Flugverfolgung, Abholung mit Namensschild in der Ankunftshalle, kostenloser Stornierung und Bar- oder Kartenzahlung.",
        items: ["Jetzt Festpreis buchen", "Transfer nach Tirana (€20)"],
        headers: ["/book", "/transfers/tirana-airport-to-tirana"],
      },
      {
        id: "tia-prices-de-b6",
        type: "heading",
        key: "body.6",
        heading: "Taxipreise an die Albanische Riviera & Südküste",
        level: 2,
      },
      {
        id: "tia-prices-de-b7",
        type: "table",
        key: "body.7",
        heading: "Südalbanien & Riviera Festpreise ab Flughafen Tirana (TIA)",
        headers: ["Ziel", "Fahrzeit", "Limousine (1–4 Pers.)", "Minivan (5–8 Pers.)"],
        rows: [
          ["Radhimë", "2 Std. 15 Min.", "€130", "€180"],
          ["Dhërmi", "3 Std. 00 Min.", "€160", "€215"],
          ["Gjirokastër", "3 Std. 00 Min.", "€160", "€215"],
          ["Himarë", "3 Std. 15 Min.", "€165", "€225"],
          ["Përmet", "3 Std. 15 Min.", "€165", "€225"],
          ["Sarandë", "3 Std. 45 Min.", "€170", "€220"],
          ["Ksamil", "4 Std. 00 Min.", "€180", "€240"],
        ],
      },
      {
        id: "tia-prices-de-b8",
        type: "heading",
        key: "body.8",
        heading: "Albanische Alpen, Osten & Kosovo ab Flughafen Tirana",
        level: 2,
      },
      {
        id: "tia-prices-de-b9",
        type: "table",
        key: "body.9",
        heading: "Berge, Seen & Grenzüberschreitende Transfers ab TIA",
        headers: ["Ziel", "Fahrzeit", "Limousine (1–4 Pers.)", "Minivan (5–8 Pers.)"],
        rows: [
          ["Koman Fährterminal", "2 Std. 30 Min.", "€140", "€190"],
          ["Pogradec (Ohridsee)", "2 Std. 15 Min.", "€150", "€140"],
          ["Korçë", "2 Std. 45 Min.", "€170", "€180"],
          ["Theth (Alpen)", "3 Std. 15 Min.", "€200", "€270"],
          ["Valbonë", "4 Std. 30 Min.", "€350", "€400"],
          ["Prizren (Kosovo)", "2 Std. 15 Min.", "€155", "€220"],
          ["Pristina (Kosovo)", "3 Std. 00 Min.", "€190", "€250"],
        ],
      },
      {
        id: "tia-prices-de-b10",
        type: "heading",
        key: "body.10",
        heading: "Gibt es Uber oder Bolt am Flughafen Tirana?",
        level: 2,
      },
      {
        id: "tia-prices-de-b11",
        type: "text",
        key: "body.11",
        body: "Nein – weder Uber noch Bolt sind in Albanien verfügbar. Reisende nutzen vorab gebuchte Festpreis-Transfers, offizielle gelbe Flughafentaxis vor der Ankunftshalle oder den stündlichen Shuttlebus (4 € nach Tirana Zentrum). Mit einem vorab gebuchten Transfer vermeiden Sie Preisverhandlungen und zahlen auch bei Nachtflügen exakt denselben Tarif.",
      },
      {
        id: "tia-prices-de-b12",
        type: "mid_cta",
        key: "body.12",
        heading: "Direkt ans Meer oder in die Berge?",
        question: "Buchen Sie Ihren Flughafen-Tirana-Transfer zum Festpreis",
        body: "Sofortige Bestätigung, 24/7 WhatsApp-Support und lizenzierte Fahrer in ganz Albanien.",
        items: ["Transfer buchen", "Route nach Sarandë (€170)"],
        headers: ["/book", "/transfers/tirana-airport-to-saranda"],
      },
      {
        id: "tia-prices-de-faq1",
        type: "faq_item",
        key: "faq.1",
        question: "Was kostet ein Taxi vom Flughafen Tirana ins Zentrum?",
        answer:
          "Ein vorab gebuchter privater Festpreis-Transfer vom Flughafen Tirana (TIA) ins Stadtzentrum kostet 20 € für eine Limousine (bis 4 Personen) oder 40 € für einen Minivan (bis 8 Personen). Die Fahrt dauert 25–35 Minuten.",
      },
      {
        id: "tia-prices-de-faq2",
        type: "faq_item",
        key: "faq.2",
        question: "Gelten die Preise pro Person oder pro Auto?",
        answer:
          "Alle Festpreise gelten immer für das gesamte Fahrzeug, nicht pro Person. Ein Transfer nach Sarandë für 170 € kostet bei 4 Personen also nur 42,50 € pro Person.",
      },
      {
        id: "tia-prices-de-faq3",
        type: "faq_item",
        key: "faq.3",
        question: "Kann ich am Flughafen Tirana in Euro bezahlen?",
        answer:
          "Ja. Euro (EUR) werden überall für Flughafentransfers in Albanien akzeptiert. Sie können bar bei Ankunft in Euro oder vorab online mit Karte bezahlen.",
      },
      {
        id: "tia-prices-de-faq4",
        type: "faq_item",
        key: "faq.4",
        question: "Gibt es einen Nachtzuschlag bei späten Flügen?",
        answer:
          "Nein. Bei einem vorab gebuchten Transfer mit Landed Albania zahlen Sie rund um die Uhr denselben Festpreis – auch bei Landungen um 2:00 Uhr nachts oder bei Flugverspätungen.",
      },
    ],
  },

  // =========================================================================
  // TURKISH (tr)
  // =========================================================================
  {
    locale: "tr",
    label: "Tiran Havalimanı Taksi Fiyatları (2026/2027)",
    seoTitle:
      "Tiran Havalimanı Taksi Fiyatları 2026/2027: Sabit Transfer Ücretleri",
    seoDescription:
      "2026/2027 Tiran Havalimanı (TIA) sabit taksi ve özel transfer fiyatları: Tiran Merkez 20 €, Dıraç 50 €, Berat 90 €, İşkodra 90 €, Avlonya 120 €, Saranda 170 €, Ksamil 180 €.",
    sections: [
      {
        id: "tia-prices-tr-title",
        type: "heading",
        key: "title.heading",
        heading:
          "Tiran Havalimanı Taksi Fiyatları: Güncel Sabit Ücret Tablosu (2026/2027)",
        level: 1,
      },
      { id: "tia-prices-tr-cat", type: "text", key: "meta.category", body: "airport-transport" },
      {
        id: "tia-prices-tr-excerpt",
        type: "text",
        key: "meta.excerpt",
        body: "Tiran Uluslararası Havalimanı'ndan (TIA) Tiran şehir merkezi, Dıraç, Berat, İşkodra, Avlonya, Saranda, Ksamil ve Kosova'ya 2026/2027 sabit sedan ve minivan transfer fiyatları.",
      },
      {
        id: "tia-prices-tr-takeaway",
        type: "text",
        key: "meta.quickTakeaway",
        body: "2026/2027 yılında Tiran Havalimanı'ndan (TIA) sabit fiyatlı özel transferler sedan araç (1–4 kişi) için Tiran merkeze 20 €, Dıraç'a 50 €, Berat veya İşkodra'ya 90 €, Avlonya'ya 120 €, Saranda'ya 170 € ve Ksamil'e 180 €'dur. Fiyatlar kişi başı değil araç başıdır; uçuş takibi, isim tabelasıyla karşılama ve varışta nakit veya kartla ödeme dahildir.",
      },
      { id: "tia-prices-tr-pub", type: "text", key: "meta.publishedAt", body: PUBLISHED_AT },
      { id: "tia-prices-tr-upd", type: "text", key: "meta.updatedAt", body: UPDATED_AT },
      { id: "tia-prices-tr-rt", type: "text", key: "meta.readTime", body: "6" },
      { id: "tia-prices-tr-author", type: "text", key: "meta.authorId", body: "landed-team" },
      {
        id: "tia-prices-tr-related",
        type: "text",
        key: "meta.relatedDestinations",
        body: "tirana, durres, berat, shkoder, vlore, sarande, ksamil",
      },
      {
        id: "tia-prices-tr-hero",
        type: "image",
        key: "hero.image",
        src: HERO_IMG,
        alt: "Tiran Uluslararası Havalimanı terminali önünde bekleyen özel transfer aracı",
      },
      {
        id: "tia-prices-tr-b1",
        type: "text",
        key: "body.1",
        body: "Arnavutluk seyahatinizde Tiran Uluslararası Havalimanı'na (TIA / Rinas) indiğinizde güncel taksi ve transfer ücretlerini önceden bilmek sürpriz fiyatlardan kaçınmanızı sağlar. Aşağıda Arnavutluk ve Kosova'daki 20'den fazla destinasyon için 2026/2027 sabit araç fiyatlarını bulabilirsiniz.",
      },
      {
        id: "tia-prices-tr-b2",
        type: "heading",
        key: "body.2",
        heading: "Tiran Havalimanı taksi ücretleri 2026/2027 ne kadar?",
        level: 2,
      },
      {
        id: "tia-prices-tr-b3",
        type: "text",
        key: "body.3",
        body: "Tablodaki tüm fiyatlar gece tarifesi veya gizli ücret olmadan araç başı sabit fiyatlardır. Sedan araçlar 4 yolcuya, Minivan araçlar 8 yolcuya kadar uygundur.",
      },
      {
        id: "tia-prices-tr-b4",
        type: "table",
        key: "body.4",
        heading: "Orta Arnavutluk & dört mevsim rotaları (Tiran Havalimanı çıkışlı)",
        headers: ["Varış Noktası", "Süre", "Sedan (1–4 kişi)", "Minivan (5–8 kişi)"],
        rows: [
          ["Tiran Şehir Merkezi", "25–35 dk", "€20", "€40"],
          ["Krujë (Akçahisar)", "35–45 dk", "€45", "€90"],
          ["Dıraç (Durrës)", "35–45 dk", "€50", "€60"],
          ["Gjiri i Lalzit", "40–50 dk", "€50", "€90"],
          ["Golem", "45–55 dk", "€55", "€80"],
          ["Elbasan", "55–65 dk", "€60", "€100"],
          ["Shëngjin", "1 sa 05 dk", "€65", "€100"],
          ["İşkodra (Shkodër)", "1 sa 30 dk", "€90", "€100"],
          ["Berat", "1 sa 45 dk", "€90", "€110"],
          ["Avlonya (Vlorë)", "2 sa 00 dk", "€120", "€150"],
        ],
      },
      {
        id: "tia-prices-tr-b5",
        type: "mid_cta",
        key: "body.5",
        heading: "Uçuşunuzdan önce sabit fiyatı garantileyin",
        question: "Tiran Havalimanı özel transferinizi 60 saniyede ayırtın",
        body: "Uçuş takibi, gelen yolcu salonunda isimle karşılama, ücretsiz iptal ve varışta Euro nakit veya kartla ödeme.",
        items: ["Hemen rezervasyon yap", "Tiran Merkez transferi (€20)"],
        headers: ["/book", "/transfers/tirana-airport-to-tirana"],
      },
      {
        id: "tia-prices-tr-b6",
        type: "heading",
        key: "body.6",
        heading: "Arnavutluk Rivierası ve Güney Sahili transfer fiyatları",
        level: 2,
      },
      {
        id: "tia-prices-tr-b7",
        type: "table",
        key: "body.7",
        heading: "Güney Arnavutluk sabit fiyatları (TIA çıkışlı)",
        headers: ["Varış Noktası", "Süre", "Sedan (1–4 kişi)", "Minivan (5–8 kişi)"],
        rows: [
          ["Radhimë", "2 sa 15 dk", "€130", "€180"],
          ["Dhërmi", "3 sa 00 dk", "€160", "€215"],
          ["Ergiri (Gjirokastër)", "3 sa 00 dk", "€160", "€215"],
          ["Himarë", "3 sa 15 dk", "€165", "€225"],
          ["Përmet", "3 sa 15 dk", "€165", "€225"],
          ["Saranda (Sarandë)", "3 sa 45 dk", "€170", "€220"],
          ["Ksamil", "4 sa 00 dk", "€180", "€240"],
        ],
      },
      {
        id: "tia-prices-tr-b8",
        type: "heading",
        key: "body.8",
        heading: "Kuzey Dağları, Doğu Arnavutluk ve Kosova fiyatları",
        level: 2,
      },
      {
        id: "tia-prices-tr-b9",
        type: "table",
        key: "body.9",
        heading: "Alpler, göller ve sınır ötesi sabit transferler (TIA)",
        headers: ["Varış Noktası", "Süre", "Sedan (1–4 kişi)", "Minivan (5–8 kişi)"],
        rows: [
          ["Koman Feribot İskelesi", "2 sa 30 dk", "€140", "€190"],
          ["Pogradec (Ohri Gölü)", "2 sa 15 dk", "€150", "€140"],
          ["Görice (Korçë)", "2 sa 45 dk", "€170", "€180"],
          ["Theth", "3 sa 15 dk", "€200", "€270"],
          ["Valbonë", "4 sa 30 dk", "€350", "€400"],
          ["Prizren (Kosova)", "2 sa 15 dk", "€155", "€220"],
          ["Priştine (Kosova)", "3 sa 00 dk", "€190", "€250"],
        ],
      },
      {
        id: "tia-prices-tr-b10",
        type: "heading",
        key: "body.10",
        heading: "Tiran Havalimanı'nda Uber veya Bolt var mı?",
        level: 2,
      },
      {
        id: "tia-prices-tr-b11",
        type: "text",
        key: "body.11",
        body: "Hayır — Arnavutluk'ta Uber veya Bolt çalışmamaktadır. Tiran Havalimanı'ndan şehre veya sahil beldelerine ulaşmak için sabit fiyatlı özel transfer, terminal dışındaki resmi taksiler (Tiran merkeze 20–25 €) veya saatlik havalimanı otobüsü (4 €) kullanılır.",
      },
      {
        id: "tia-prices-tr-b12",
        type: "mid_cta",
        key: "body.12",
        heading: "Saranda, Ksamil veya şehir merkezine mi gidiyorsunuz?",
        question: "Sabit fiyatlı Tiran Havalimanı transferinizi şimdi ayırtın",
        body: "Anında onay, 7/24 WhatsApp desteği ve uçuş gecikmelerinde ücretsiz bekleme.",
        items: ["Transfer rezervasyonu", "Saranda rotası (€170)"],
        headers: ["/book", "/transfers/tirana-airport-to-saranda"],
      },
      {
        id: "tia-prices-tr-faq1",
        type: "faq_item",
        key: "faq.1",
        question: "Tiran Havalimanı'ndan Tiran merkeze taksi ne kadar tutar?",
        answer:
          "Tiran Havalimanı'ndan (TIA) şehir merkezine sabit fiyatlı özel transfer sedan (1–4 kişi) için 20 €, minivan (5–8 kişi) için 40 €'dur. Yolculuk trafiğe göre 25–35 dakika sürer.",
      },
      {
        id: "tia-prices-tr-faq2",
        type: "faq_item",
        key: "faq.2",
        question: "Fiyatlar kişi başı mı yoksa araç başı mı?",
        answer:
          "Tüm sabit transfer fiyatları kişi başı değil özel araç başıdır. Örneğin Saranda'ya 170 €'luk bir sedanı 4 kişi paylaştığında kişi başı 42,50 € olur.",
      },
      {
        id: "tia-prices-tr-faq3",
        type: "faq_item",
        key: "faq.3",
        question: "Tiran Havalimanı transferinde Euro ile ödeme yapabilir miyim?",
        answer:
          "Evet. Arnavutluk'ta havalimanı transferlerinde Euro (EUR) yaygın olarak kabul edilir. Varışta şoföre nakit Euro ödeyebilir veya rezervasyon sırasında kartla ödeyebilirsiniz.",
      },
      {
        id: "tia-prices-tr-faq4",
        type: "faq_item",
        key: "faq.4",
        question: "Gece uçuşlarında ek ücret alınıyor mu?",
        answer:
          "Hayır. Landed Albania ile önceden rezerve edilen tüm transferlerde gece tarifesi yoktur; gece 02:00 inişlerinde de gündüzle aynı sabit fiyat geçerlidir.",
      },
    ],
  },

  // =========================================================================
  // ITALIAN (it)
  // =========================================================================
  {
    locale: "it",
    label: "Prezzi Taxi Aeroporto Tirana (2026/2027)",
    seoTitle:
      "Prezzi Taxi Aeroporto Tirana 2026/2027: Tariffe Fisse Transfer",
    seoDescription:
      "Tariffe fisse 2026/2027 dall'Aeroporto di Tirana (TIA) per 20+ destinazioni in Albania e Kosovo: Tirana 20 €, Durazzo 50 €, Berat 90 €, Scutari 90 €, Valona 120 €, Saranda 170 €, Ksamil 180 €.",
    sections: [
      {
        id: "tia-prices-it-title",
        type: "heading",
        key: "title.heading",
        heading:
          "Prezzi Taxi Aeroporto di Tirana: Tabella Tariffe Fisse (2026/2027)",
        level: 1,
      },
      { id: "tia-prices-it-cat", type: "text", key: "meta.category", body: "airport-transport" },
      {
        id: "tia-prices-it-excerpt",
        type: "text",
        key: "meta.excerpt",
        body: "Tariffe fisse aggiornate 2026/2027 dall'Aeroporto Internazionale di Tirana (TIA) verso Tirana centro, Durazzo, Berat, Scutari, Valona, Saranda, Ksamil e Kosovo — auto berlina e minivan.",
      },
      {
        id: "tia-prices-it-takeaway",
        type: "text",
        key: "meta.quickTakeaway",
        body: "Nel 2026/2027 i transfer privati a tariffa fissa dall'Aeroporto di Tirana (TIA) costano 20 € per Tirana centro, 50 € per Durazzo, 90 € per Berat o Scutari, 120 € per Valona, 170 € per Saranda e 180 € per Ksamil (berlina fino a 4 passeggeri). I prezzi si intendono per veicolo — non a persona — e includono tracciamento volo, accoglienza agli Arrivi e pagamento in contanti o carta.",
      },
      { id: "tia-prices-it-pub", type: "text", key: "meta.publishedAt", body: PUBLISHED_AT },
      { id: "tia-prices-it-upd", type: "text", key: "meta.updatedAt", body: UPDATED_AT },
      { id: "tia-prices-it-rt", type: "text", key: "meta.readTime", body: "6" },
      { id: "tia-prices-it-author", type: "text", key: "meta.authorId", body: "landed-team" },
      {
        id: "tia-prices-it-related",
        type: "text",
        key: "meta.relatedDestinations",
        body: "tirana, durres, berat, shkoder, vlore, sarande, ksamil",
      },
      {
        id: "tia-prices-it-hero",
        type: "image",
        key: "hero.image",
        src: HERO_IMG,
        alt: "Auto privata in attesa fuori dal terminal dell'Aeroporto di Tirana",
      },
      {
        id: "tia-prices-it-b1",
        type: "text",
        key: "body.1",
        body: "Che tu stia atterrando all'Aeroporto Internazionale di Tirana (TIA / Rinas) per un weekend a Tirana, una visita a Berat o Scutari, o una vacanza al mare a Saranda e Ksamil, conoscere le tariffe reali prima di partire evita sorprese al terminal. Ecco la tabella completa dei prezzi fissi 2026/2027.",
      },
      {
        id: "tia-prices-it-b2",
        type: "heading",
        key: "body.2",
        heading: "Quanto costa un taxi dall'Aeroporto di Tirana nel 2026/2027?",
        level: 2,
      },
      {
        id: "tia-prices-it-b3",
        type: "text",
        key: "body.3",
        body: "Tutte le tariffe qui sotto sono fisse per veicolo, senza supplementi notturni. La berlina ospita fino a 4 passeggeri, il minivan fino a 8 passeggeri con bagagli.",
      },
      {
        id: "tia-prices-it-b4",
        type: "table",
        key: "body.4",
        heading: "Città principali e Albania centrale dall'Aeroporto di Tirana (TIA)",
        headers: ["Destinazione", "Durata", "Berlina (1–4 pax)", "Minivan (5–8 pax)"],
        rows: [
          ["Tirana Centro", "25–35 min", "€20", "€40"],
          ["Krujë", "35–45 min", "€45", "€90"],
          ["Durazzo (Durrës)", "35–45 min", "€50", "€60"],
          ["Gjiri i Lalzit", "40–50 min", "€50", "€90"],
          ["Golem", "45–55 min", "€55", "€80"],
          ["Elbasan", "55–65 min", "€60", "€100"],
          ["Shëngjin", "1h 05m", "€65", "€100"],
          ["Scutari (Shkodër)", "1h 30m", "€90", "€100"],
          ["Berat", "1h 45m", "€90", "€110"],
          ["Valona (Vlorë)", "2h 00m", "€120", "€150"],
        ],
      },
      {
        id: "tia-prices-it-b5",
        type: "mid_cta",
        key: "body.5",
        heading: "Blocca la tariffa fissa prima del volo",
        question: "Prenota il tuo transfer dall'Aeroporto di Tirana in 60 secondi",
        body: "Tracciamento volo, accoglienza con cartello agli Arrivi, cancellazione gratuita e pagamento in contanti o carta.",
        items: ["Prenota ora a prezzo fisso", "Transfer Tirana Centro (€20)"],
        headers: ["/book", "/transfers/tirana-airport-to-tirana"],
      },
      {
        id: "tia-prices-it-b6",
        type: "heading",
        key: "body.6",
        heading: "Prezzi taxi per la Riviera Albanese e il Sud",
        level: 2,
      },
      {
        id: "tia-prices-it-b7",
        type: "table",
        key: "body.7",
        heading: "Sud Albania e Riviera — tariffe fisse da TIA",
        headers: ["Destinazione", "Durata", "Berlina (1–4 pax)", "Minivan (5–8 pax)"],
        rows: [
          ["Radhimë", "2h 15m", "€130", "€180"],
          ["Dhërmi", "3h 00m", "€160", "€215"],
          ["Argirocastro (Gjirokastër)", "3h 00m", "€160", "€215"],
          ["Himara", "3h 15m", "€165", "€225"],
          ["Përmet", "3h 15m", "€165", "€225"],
          ["Saranda (Sarandë)", "3h 45m", "€170", "€220"],
          ["Ksamil", "4h 00m", "€180", "€240"],
        ],
      },
      {
        id: "tia-prices-it-b8",
        type: "heading",
        key: "body.8",
        heading: "Alpi Albanesi, Est e Kosovo dall'Aeroporto di Tirana",
        level: 2,
      },
      {
        id: "tia-prices-it-b9",
        type: "table",
        key: "body.9",
        heading: "Montagna, laghi e transfer transfrontalieri da TIA",
        headers: ["Destinazione", "Durata", "Berlina (1–4 pax)", "Minivan (5–8 pax)"],
        rows: [
          ["Terminal Traghetti Koman", "2h 30m", "€140", "€190"],
          ["Pogradec (Lago di Ocrida)", "2h 15m", "€150", "€140"],
          ["Coriza (Korçë)", "2h 45m", "€170", "€180"],
          ["Theth", "3h 15m", "€200", "€270"],
          ["Valbonë", "4h 30m", "€350", "€400"],
          ["Prizren (Kosovo)", "2h 15m", "€155", "€220"],
          ["Pristina (Kosovo)", "3h 00m", "€190", "€250"],
        ],
      },
      {
        id: "tia-prices-it-b10",
        type: "heading",
        key: "body.10",
        heading: "Esiste Uber o Bolt all'Aeroporto di Tirana?",
        level: 2,
      },
      {
        id: "tia-prices-it-b11",
        type: "text",
        key: "body.11",
        body: "No — né Uber né Bolt operano in Albania. Dall'Aeroporto di Tirana i viaggiatori scelgono un transfer privato a prezzo fisso prenotato online, i taxi ufficiali fuori dagli Arrivi (circa 20–25 € verso Tirana centro) oppure la navetta oraria Luna Travel (4 €).",
      },
      {
        id: "tia-prices-it-b12",
        type: "mid_cta",
        key: "body.12",
        heading: "Viaggi verso Saranda, Ksamil o Tirana?",
        question: "Prenota il tuo transfer privato a prezzo fisso",
        body: "Conferma immediata, supporto WhatsApp 24/7 e nessuna maggiorazione per voli notturni o in ritardo.",
        items: ["Prenota il transfer", "Tratta Saranda (€170)"],
        headers: ["/book", "/transfers/tirana-airport-to-saranda"],
      },
      {
        id: "tia-prices-it-faq1",
        type: "faq_item",
        key: "faq.1",
        question: "Quanto costa un taxi dall'Aeroporto di Tirana al centro?",
        answer:
          "Un transfer privato a tariffa fissa dall'Aeroporto di Tirana (TIA) al centro città costa 20 € in berlina (fino a 4 passeggeri) o 40 € in minivan (fino a 8 passeggeri), con durata di 25–35 minuti.",
      },
      {
        id: "tia-prices-it-faq2",
        type: "faq_item",
        key: "faq.2",
        question: "I prezzi sono a persona o per auto?",
        answer:
          "Tutte le tariffe fisse si intendono per l'intero veicolo privato, non a persona. Ad esempio, 170 € per Saranda divisi tra 4 viaggiatori equivalgono a 42,50 € a testa.",
      },
      {
        id: "tia-prices-it-faq3",
        type: "faq_item",
        key: "faq.3",
        question: "Si può pagare in Euro all'Aeroporto di Tirana?",
        answer:
          "Sì. L'Euro (EUR) è accettato ovunque per i transfer aeroportuali in Albania. Puoi pagare in contanti all'arrivo oppure con carta online al momento della prenotazione.",
      },
      {
        id: "tia-prices-it-faq4",
        type: "faq_item",
        key: "faq.4",
        question: "C'è un supplemento notturno per i voli in tarda serata?",
        answer:
          "No. Con Landed Albania la tariffa fissa è identica 24 ore su 24, senza alcun sovrapprezzo per arrivi notturni o ritardi del volo.",
      },
    ],
  },
]

async function main() {
  for (const pack of PACKS) {
    await prisma.pageContent.upsert({
      where: { slug_locale: { slug: SLUG, locale: pack.locale } },
      create: {
        slug: SLUG,
        locale: pack.locale,
        label: pack.label,
        title: pack.seoTitle,
        description: pack.seoDescription,
        ogImage: HERO_IMG,
        sections: pack.sections as unknown as object,
      },
      update: {
        label: pack.label,
        title: pack.seoTitle,
        description: pack.seoDescription,
        ogImage: HERO_IMG,
        sections: pack.sections as unknown as object,
      },
    })
    console.log(`OK: upserted ${SLUG} (${pack.locale})`)
  }
}

main()
  .catch((err) => {
    console.error(err)
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
