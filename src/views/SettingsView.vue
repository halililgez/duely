<script setup lang="ts">
import { useRouter } from 'vue-router'
import { LogOut } from 'lucide-vue-next'
import { useAuthStore } from '@/stores/auth'
import { useUiStore, type ThemePreference } from '@/stores/ui'

const auth = useAuthStore()
const ui = useUiStore()
const router = useRouter()
const year = new Date().getFullYear()

const themes: { value: ThemePreference; label: string }[] = [
  { value: 'system', label: 'Sistem' },
  { value: 'light', label: 'Açık' },
  { value: 'dark', label: 'Koyu' },
]

async function logout() {
  await auth.signOut()
  // Tam yeniden yükleme: bellekteki tüm veriler (store'lar) temizlensin.
  window.location.replace(router.resolve({ name: 'login' }).href)
}
</script>

<template>
  <div class="space-y-6">
    <section class="space-y-2">
      <h2
        class="px-1 text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400"
      >
        Görünüm
      </h2>
      <div class="space-y-4 rounded-2xl bg-white p-4 shadow-sm dark:bg-ink-900">
        <div>
          <p class="mb-2 text-sm font-medium">Tema</p>
          <div
            class="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-ink-800"
            role="radiogroup"
          >
            <button
              v-for="t in themes"
              :key="t.value"
              type="button"
              role="radio"
              :aria-checked="ui.theme === t.value"
              class="rounded-lg py-2 text-sm font-medium transition-colors"
              :class="
                ui.theme === t.value
                  ? 'bg-white shadow-sm dark:bg-ink-700'
                  : 'text-slate-500 dark:text-slate-400'
              "
              @click="ui.theme = t.value"
            >
              {{ t.label }}
            </button>
          </div>
        </div>
        <label class="flex items-center justify-between">
          <span class="text-sm font-medium">Rakamları gizle</span>
          <input v-model="ui.hideAmounts" type="checkbox" class="size-5 accent-brand-600" />
        </label>
      </div>
    </section>

    <section class="space-y-2">
      <h2
        class="px-1 text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400"
      >
        Hesap
      </h2>
      <div class="rounded-2xl bg-white p-4 shadow-sm dark:bg-ink-900">
        <p class="text-sm text-slate-500 dark:text-slate-400">{{ auth.email }}</p>
        <button
          type="button"
          class="mt-3 flex items-center gap-2 text-sm font-semibold text-red-600 dark:text-red-400"
          @click="logout"
        >
          <LogOut class="size-4" /> Çıkış yap
        </button>
      </div>
    </section>

    <section class="space-y-2">
      <h2
        class="px-1 text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400"
      >
        Hakkında
      </h2>
      <div class="space-y-1 rounded-2xl bg-white p-4 shadow-sm dark:bg-ink-900">
        <p class="text-sm font-medium">Duely</p>
        <p class="text-sm text-slate-500 dark:text-slate-400">
          Halil İlgez tarafından geliştirildi.
        </p>
        <p class="text-xs text-slate-400 dark:text-slate-500">
          © {{ year }} Halil İlgez. Tüm hakları saklıdır.
        </p>
      </div>
    </section>
  </div>
</template>
