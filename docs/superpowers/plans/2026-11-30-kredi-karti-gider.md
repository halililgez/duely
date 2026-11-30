# Kredi kartı = tek seferlik gider — Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Kartlar özelliğini kaldırmak; kart ödemesi Gelir-Gider'de normal gider olarak girilir.

**Architecture:** Kod silme + bir kategori önerisi + doküman güncellemesi. Veritabanı değişikliği yok.

**Tech Stack:** Vue 3, Vue Router, Pinia, Vitest (jsdom), @vue/test-utils.

**Spec:** `docs/superpowers/specs/2026-11-30-kredi-karti-gider-design.md`

## Global Constraints

- Arayüz metinleri Türkçe.
- Commit mesajlarında Claude/Co-Authored-By satırı yok.

## Review Focus

- `/kartlar` adresine eski bir yer imiyle gelen kullanıcı: mevcut catch-all yönlendirmesiyle `/`'a düşmeli (Task 1 testi).
- Alt menü 4 sekmeye inince ızgara `grid-cols-4` olmalı; boş beşinci sütun kalmamalı (Task 1 testi).
- Kategorileri zaten eklemiş kullanıcı (önerilenler yalnızca liste boşken sunuluyor): "Kredi kartı" kendisi eklemeli — bu kullanıcı için tarayıcıdan elle eklenir (Task 3).

---

### Task 1: Kartlar sekmesini ve sayfasını kaldır

**Files:**
- Delete: `src/views/CardsView.vue`
- Modify: `src/router/index.ts` (`/kartlar` rotası), `src/components/TabBar.vue` (sekme, `CreditCard` importu, `grid-cols-5` → `grid-cols-4`)
- Modify: `src/components/PlaceholderSection.vue` — `phase` tipinden kullanılmayan değerler kalabilir (dokunma)
- Test: `src/components/__tests__/TabBar.spec.ts`, `src/router/__tests__/routes.spec.ts`

- [ ] **Step 1: Failing testler**
  - `TabBar.spec.ts` › `"Kartlar sekmesi yok, 4 sekme var"`: router-link stub ile mount; link `to` değerleri tam olarak `['/', '/borclar', '/gelir-gider', '/ayarlar']`; `ul` sınıfında `grid-cols-4` var.
  - `routes.spec.ts` › `"/kartlar rotası tanımlı değil"`: `router.getRoutes().some(r => r.path === '/kartlar')` → `false`; `router.hasRoute('cards')` → `false`.
- [ ] **Step 2:** `npx vitest run src/components src/router` → FAIL
- [ ] **Step 3:** Değişiklikleri uygula, `CardsView.vue`'yu sil.
- [ ] **Step 4:** `npx vitest run` → PASS; `npm run type-check` → hata yok.

### Task 2: "Kredi kartı" önerilen kategorisi

**Files:**
- Modify: `src/stores/categories.ts` — `SUGGESTED_CATEGORIES`'e `{ name: 'Kredi kartı', color: '#f97316', kind: 'expense' }`, `'Diğer'`den hemen önce.
- Test: `src/stores/__tests__/categories.spec.ts`

- [ ] **Step 1: Failing test** › `"önerilenlerde Kredi kartı gider olarak var, Diğer sonda"`: `find(c => c.name === 'Kredi kartı')?.kind === 'expense'`; son eleman `'Diğer'`; isimler tekrar etmiyor.
- [ ] **Step 2:** FAIL → **Step 3:** ekle → **Step 4:** PASS.

### Task 3: Doküman, doğrulama, commit

- [ ] `docs/DESIGN.md`: domain modelinden `credit_cards`/`card_statements`/`statement_payments`/`card_purchases` ve `payment_card_id`; iş kurallarından kart maddeleri (kısmi ödeme, karttan ödenen gider, tahmini ekstre) çıkar; "Kredi kartı ödemesi Gelir-Gider'de gider olarak girilir" ekle; klasör yapısındaki `card`/`cards` adlarını çıkar; fazları güncelle (3: kartları kaldırma + Borçlar'da Bu ay / Genel; 4: aylık bilanço dashboard'u, arama, hızlı ekleme; 5: değişmez).
- [ ] `npx vitest run`, `npm run build`, `npm run lint` → temiz.
- [ ] Tarayıcı: alt menüde 4 sekme; `/kartlar` → `/`. Kullanıcının hesabına Kategoriler ekranından "Kredi kartı" (gider, turuncu) ekle.
- [ ] Commit (`main`): `feat: kredi kartını ayrı özellik yerine gider olarak ele al` + push.
