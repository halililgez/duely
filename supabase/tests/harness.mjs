// Migration'ları gerçek bir Postgres'te (PGlite, WASM) çalıştırıp RLS ve fonksiyonları test eder.
// Supabase'in auth şeması ve rolleri minimal olarak taklit edilir.
import { PGlite } from '@electric-sql/pglite'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

export const U1 = '11111111-1111-1111-1111-111111111111'
export const U2 = '22222222-2222-2222-2222-222222222222'

export async function createDb(migrationsDir) {
  const db = new PGlite()
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth;
    create table auth.users (id uuid primary key);
    insert into auth.users values ('${U1}'), ('${U2}');
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema public, auth to anon, authenticated;
    grant execute on function auth.uid() to anon, authenticated;
  `)
  for (const file of readdirSync(migrationsDir)
    .filter((f) => f.endsWith('.sql'))
    .sort()) {
    await db.exec(readFileSync(join(migrationsDir, file), 'utf8'))
  }
  // Supabase varsayılanı: tablo yetkileri açık, erişimi RLS kısıtlar.
  await db.exec(
    'grant select, insert, update, delete on all tables in schema public to anon, authenticated',
  )

  /** Sorguyu verilen kullanıcı (null = anon) olarak çalıştırır. */
  async function as(uid, sql, params) {
    await db.exec(
      `reset role; set request.jwt.claim.sub = '${uid ?? ''}'; set role ${uid ? 'authenticated' : 'anon'};`,
    )
    try {
      return await db.query(sql, params)
    } finally {
      await db.exec('reset role')
    }
  }

  /** Hata fırlatmasını bekler, mesajı döner (fırlatmazsa null). */
  async function errorOf(promise) {
    try {
      await promise
      return null
    } catch (e) {
      return e.message
    }
  }

  return { db, as, errorOf }
}
