<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()
const router = useRouter()
const route = useRoute()

const email = ref('')
const password = ref('')
const error = ref<string | null>(null)
const loading = ref(false)

async function submit() {
  if (loading.value) return
  error.value = null
  loading.value = true
  try {
    error.value = await auth.signIn(email.value, password.value)
    if (!error.value) {
      const target =
        typeof route.query.r === 'string' && route.query.r.startsWith('/') ? route.query.r : '/'
      await router.replace(target)
    }
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="pt-safe pb-safe flex min-h-dvh items-center justify-center px-6">
    <form class="w-full max-w-sm space-y-6" @submit.prevent="submit">
      <div class="flex flex-col items-center gap-3 text-center">
        <img src="/icon.svg" alt="" class="size-16 rounded-2xl" />
        <h1 class="text-3xl font-bold tracking-tight">Duely</h1>
        <p class="text-sm text-slate-500 dark:text-slate-400">Borçlarını ve ödemelerini takip et</p>
      </div>

      <div class="space-y-3">
        <label class="block">
          <span class="mb-1 block text-sm font-medium">E-posta</span>
          <input
            v-model="email"
            type="email"
            autocomplete="username"
            inputmode="email"
            required
            class="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-base outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30 dark:border-ink-700 dark:bg-ink-900"
          />
        </label>
        <label class="block">
          <span class="mb-1 block text-sm font-medium">Şifre</span>
          <input
            v-model="password"
            type="password"
            autocomplete="current-password"
            required
            class="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-base outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30 dark:border-ink-700 dark:bg-ink-900"
          />
        </label>
      </div>

      <p
        v-if="error"
        role="alert"
        class="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-300"
      >
        {{ error }}
      </p>

      <button
        type="submit"
        :disabled="loading"
        class="w-full rounded-xl bg-brand-600 py-3 text-base font-semibold text-white active:scale-[0.99] disabled:opacity-60"
      >
        {{ loading ? 'Giriş yapılıyor…' : 'Giriş yap' }}
      </button>
    </form>
  </div>
</template>
