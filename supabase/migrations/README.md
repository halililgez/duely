# Veritabanı migration'ları

Şema değişiklikleri burada sıralı SQL dosyaları olarak tutulur (`YYYYMMDDHHMMSS_aciklama.sql`).

Uygulamak için (sırayla, daha önce uygulanmamış olanlar):
Supabase panel → **SQL Editor** → dosya içeriğini yapıştır → **Run**.

Kurallar:

- Her tabloda `user_id uuid not null default auth.uid() references auth.users on delete cascade`.
- Her tabloda RLS açık ve tek politika: `user_id = (select auth.uid())`.
- Para alanları `numeric(14,2)`, vade tarihleri `date`.
