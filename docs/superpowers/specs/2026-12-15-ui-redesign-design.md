# Arayüz yeniden tasarımı (deneme: `ui-redesign-test`)

## Neden

Arayüz "yapay zeka yapmış" gibi duruyordu: sistem fontu, her şey aynı `rounded-2xl` kart + `shadow-sm`,
büyük harfli bölüm başlıkları, slate griler. Temalı bir kimlik (kâğıt, takvim, gece) denendi ve beğenilmedi.
İstenen: klasik kalıplardan uzak, sade ve rafine; iyi bir yerel uygulama hissi.

## Hedefler / hedef olmayanlar

- Hedef: tek yazı ailesi, neredeyse tek renkli palet, kart yerine boşluk ve ince ayırıcılarla gruplama,
  ekranın tek yıldızı ay sonu bakiyesi.
- Hedef değil: iş mantığı, store, router, API, testler, PWA ayarları (renk dışında) değişmez.
  Bileşen props/emit isimleri ve davranışları aynı kalır.
- Başarısızlık sayılır: herhangi bir özelliğin kaybolması, mobilde taşma, karanlık modun bozulması.

## Yaklaşımlar

1. Temalı kimlik (Hesap Cüzdanı / Yaprak Takvim / Gece Hesabı) — demo olarak gösterildi, reddedildi.
2. **Sade ve rafine (seçilen)** — yerel uygulama disiplini; karakter tipografi, ölçek ve boşluktan gelir.
3. Mevcut stili rötuşlamak — "klasik" hissi çözmez, elendi.

## Tokenlar (tek yer: `src/assets/main.css`)

- Renk anlamsal: `canvas`, `surface`, `surface-2`, `line`, `line-strong`, `fg`, `fg-muted`, `fg-subtle`,
  `primary` (koyu çam yeşili), `primary-fg`, `primary-soft`, `danger`, `danger-fg`, `danger-soft`, `warn`, `warn-soft`; sabitler `scrim`, `on-swatch`.
  Açık/karanlık değerleri CSS değişkenleriyle `:root` / `.dark` altında; bileşenler `dark:` varyantı yazmaz.
- Yazı: Onest Variable (`@fontsource-variable/onest`, çevrimdışı çalışır). Tutarlar eşit genişlikte rakam.
- Köşe: alan 8px, düğme 10px, alt panel 18px; liste satırları ve bölümler köşesiz.
- Gölge: yalnızca yüzen öğeler (alt panel, harcama düğmesi, toast).
- Kırmızı yalnızca gecikme/eksi/hata; bölüm başlıkları cümle düzeninde, büyük harf yok.

## Kural

Bileşenlerde ham Tailwind renkleri (`slate-*`, `red-*`, `brand-*` …) ve rastgele hex kullanılmaz; yalnızca tokenlar.
