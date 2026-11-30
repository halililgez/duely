import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

if (!url || !key) {
  throw new Error(
    'Supabase ayarları eksik: .env dosyasında VITE_SUPABASE_URL ve VITE_SUPABASE_PUBLISHABLE_KEY tanımlı olmalı (bkz. .env.example).',
  )
}

/**
 * Tek Supabase istemcisi. Publishable key uygulamada görünür olabilir;
 * veriye erişimi Row Level Security korur. Service role key ASLA burada kullanılmaz.
 */
export const supabase = createClient(url, key, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
    storageKey: 'duely.auth',
  },
})
