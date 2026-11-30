import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '@/data/supabase'

export const useAuthStore = defineStore('auth', () => {
  const session = ref<Session | null>(null)
  let readyPromise: Promise<void> | null = null

  const isAuthenticated = computed(() => session.value !== null)
  const email = computed(() => session.value?.user.email ?? '')

  /** Mevcut oturumu yükler ve değişiklikleri dinler. Birden çok çağrı güvenlidir. */
  function ready(): Promise<void> {
    readyPromise ??= (async () => {
      const { data } = await supabase.auth.getSession()
      session.value = data.session
      supabase.auth.onAuthStateChange((_event, next) => {
        session.value = next
      })
    })()
    return readyPromise
  }

  async function signIn(emailInput: string, password: string): Promise<string | null> {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: emailInput.trim(),
      password,
    })
    if (error) return translateAuthError(error.message, error.status)
    session.value = data.session
    return null
  }

  async function signOut(): Promise<void> {
    await supabase.auth.signOut()
    session.value = null
  }

  return { session, isAuthenticated, email, ready, signIn, signOut }
})

function translateAuthError(message: string, status?: number): string {
  if (status === 429 || /rate limit/i.test(message))
    return 'Çok fazla deneme yapıldı. Biraz bekleyip tekrar dene.'
  if (/invalid login credentials/i.test(message)) return 'E-posta veya şifre hatalı.'
  if (/email not confirmed/i.test(message)) return 'E-posta adresi doğrulanmamış.'
  if (/fetch|network/i.test(message)) return 'Sunucuya ulaşılamadı. İnternet bağlantını kontrol et.'
  return 'Giriş yapılamadı. Lütfen tekrar dene.'
}
