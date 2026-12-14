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
    <form class="w-full max-w-sm space-y-8" @submit.prevent="submit">
      <div class="space-y-5">
        <img src="/icon.svg" alt="" class="size-12 rounded-group" />
        <div>
          <h1 class="text-title font-semibold">Duely</h1>
          <p class="mt-1 text-fg-muted">Borçlarını ve ödemelerini takip et</p>
        </div>
      </div>

      <div class="space-y-4">
        <label class="block">
          <span class="field-label">E-posta</span>
          <input
            v-model="email"
            type="email"
            autocomplete="username"
            inputmode="email"
            required
            class="field"
          />
        </label>
        <label class="block">
          <span class="field-label">Şifre</span>
          <input
            v-model="password"
            type="password"
            autocomplete="current-password"
            required
            class="field"
          />
        </label>
      </div>

      <p v-if="error" role="alert" class="notice-danger font-normal">
        {{ error }}
      </p>

      <button type="submit" :disabled="loading" class="btn-primary">
        {{ loading ? 'Giriş yapılıyor…' : 'Giriş yap' }}
      </button>
    </form>
  </div>
</template>
