# Borçlar: Bu ay / Genel

## Neden

Uygulamanın odağı o ayın bilançosu. Borçlar ekranı şu an yalnızca uzun vadeli tabloyu (toplam kalan, borçsuzluk)
gösteriyor; kullanıcı önce "bu ay hangi taksitler var, ne ödedim, ne kaldı" sorusunu görmek istiyor.

## Kararlar (kullanıcı)

- Borçlar ekranında iki görünüm: **Bu ay** (varsayılan) ve **Genel** (bugünkü ekranın aynısı).
- Önceki aylardan kalan ödenmemiş taksitler Bu ay'da **ayrı kırmızı "Gecikmiş" bölümünde**; ayın toplamına girmez.

## Kararlar (öneri olarak sunuldu, itiraz edilmedi)

- Ay değiştirici (Gelir-Gider'deki `MonthSwitcher`). Gecikmiş bölümü yalnızca içinde bulunulan ay seçiliyken görünür;
  geçmiş bir ayda o ayın ödenmemiş taksitleri listede "gecikmiş" etiketiyle durur.
- Listede tek dokunuşla "Ödendi" (tam tutar); farklı tutar için satır → borç detayı.
- Ekran her açılışta Bu ay; detaydan geri dönünce görünüm ve ay adresten korunur (`?gorunum=genel`, `?ay=YYYY-MM`).

## Yaklaşım

Seçilen: saf hesap fonksiyonu `src/domain/debt.ts`'te (birim testli, Faz 4 bilançosu da kullanır) + ekran iki parça
(`DebtsMonth`, `DebtsOverview`). Elenen: hesabı ekrana gömmek (test edilemez, Faz 4'te tekrar yazılır); iki ayrı
sayfa (geçişte ay/kaydırma kaybolur).

## Benim kararlarım

- Arşivlenmiş borçların taksitleri Bu ay'da görünmez.
- Ay toplamı = o ayda vadesi olan taksitlerin `amount` toplamı; Ödenen = ödenmişlerin `paidAmount ?? amount` toplamı;
  Kalan = ödenmemişlerin `amount` toplamı.
- Liste sırası: vade tarihi, sonra borç adı.
