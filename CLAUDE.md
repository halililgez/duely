# Duely

## Tasarım

Seçilen yön: **sade ve rafine**, yerel uygulama hissi. Temalı kimlik yok; karakter tipografi, ölçek ve boşluktan gelir.
Ayrıntılı gerekçe: `docs/superpowers/specs/2026-12-15-ui-redesign-design.md`.

### Token'lar (tek kaynak: `src/assets/main.css`)

Açık/karanlık değerleri `:root` / `.dark` altında CSS değişkeni olarak tanımlı; bileşenlerde `dark:` varyantı yazılmaz.

| Token                           | Kullanım                                                           |
| ------------------------------- | ------------------------------------------------------------------ |
| `canvas`                        | sayfa zemini                                                       |
| `surface`                       | alanlar, alt panel                                                 |
| `surface-2`                     | sessiz dolgu: iskelet, seçili ay, önizleme kutusu                  |
| `line` / `line-strong`          | ayırıcı çizgi / alan kenarı, boş işaret dairesi                    |
| `fg` / `fg-muted` / `fg-subtle` | metin: ana / ikincil / en soluk                                    |
| `primary` (+ `-fg`, `-soft`)    | tek vurgu rengi (koyu çam yeşili): seçili, ödendi, gelir, bağlantı |
| `danger` (+ `-fg`, `-soft`)     | yalnızca gecikme, eksi tutar, hata                                 |
| `warn` (+ `-soft`)              | bugün düşen, uyarı                                                 |
| `scrim`, `on-swatch`            | moddan bağımsız sabitler: panel arkası, renk örneği üstü işaret    |

- Yazı: tek aile, **Onest Variable** (`@fontsource-variable/onest`, `main.ts`'te içe aktarılır). Tutarlar `tabular`.
  Ölçek: 12 / 13 / 15 (gövde) / 17 / 22 / `text-title` (28) / `text-display` (44).
- Köşe: `rounded-field` (8px, alan/bildirim), `rounded-control` (10px, düğme/toast), `rounded-group` (12px),
  `rounded-sheet` (18px, alt panel). Liste satırları ve bölümler köşesiz.
- Gölge: yalnızca yüzen öğelerde `shadow-float` (alt panel, harcama düğmesi, toast).

### Hazır sınıflar (`@layer components`)

`hero-label` / `hero-amount` (ekranın tek büyük tutarı), `section-title`, `list` / `list-row`, `stat-strip`,
`form-section`, `notice-danger` / `notice-warn`, `skeleton`, `empty` / `empty-text`, `error-box`,
`check` / `check-on` / `check-late`, `chip` / `chip-on`, `tabs` / `tab` / `tab-on`, `field` / `field-label` /
`field-hint` / `field-error`, `btn-primary` / `btn-secondary` / `btn-danger`, `link`, `icon-btn`.

### Kurallar

- Bileşenlerde ham Tailwind renkleri (`slate-*`, `red-*`, `emerald-*` …) ve rastgele hex yazılmaz; yalnızca token'lar.
  Tek istisna `MonthlyFlowChart`'taki `text-red-600`: testler bu sınıfı arar, `@theme`'de `danger`'a bağlıdır.
  Kategori renkleri veridir, `style` ile verilir.
- Kart kullanılmaz: içerik boşluk ve ince çizgiyle gruplanır. Her yerde aynı yuvarlak kart + gölge yok.
- Her ekranda tek yıldız vardır (`hero-amount`); geri kalan her şey sakin kalır.
- Bölüm başlıkları cümle düzeninde; büyük harfli etiket, emoji ikon, gradient kullanılmaz. İkonlar `lucide-vue-next`,
  çizgi kalınlığı 1.5–2.
- Her yeni ekran yükleniyor (`skeleton`), boş (`empty`) ve hata (`error-box` + "Tekrar dene") durumlarını içerir;
  mobilde (375px) taşmaz, açık ve karanlık modda kontrol edilir.
- Yeni renk/ölçü gerekirse önce `main.css`'e token olarak eklenir, sonra kullanılır.
