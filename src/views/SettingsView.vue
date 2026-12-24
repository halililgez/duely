<script setup lang="ts">
import BackupSection from '@/components/BackupSection.vue'
import { useUiStore, type ThemePreference } from '@/stores/ui'

const ui = useUiStore()
const year = new Date().getFullYear()

const themes: { value: ThemePreference; label: string }[] = [
  { value: 'system', label: 'Sistem' },
  { value: 'light', label: 'Açık' },
  { value: 'dark', label: 'Koyu' },
]
</script>

<template>
  <div class="space-y-8">
    <section class="space-y-2">
      <h2 class="section-title">Görünüm</h2>
      <div class="list">
        <div class="space-y-1 py-3.5">
          <p class="text-sm text-fg-muted">Tema</p>
          <div class="tabs grid-cols-3" role="radiogroup">
            <button
              v-for="t in themes"
              :key="t.value"
              type="button"
              role="radio"
              :aria-checked="ui.theme === t.value"
              class="tab"
              :class="ui.theme === t.value ? 'tab-on' : ''"
              @click="ui.theme = t.value"
            >
              {{ t.label }}
            </button>
          </div>
        </div>
        <label class="list-row justify-between">
          <span class="font-medium">Rakamları gizle</span>
          <input v-model="ui.hideAmounts" type="checkbox" class="size-5 accent-primary" />
        </label>
      </div>
    </section>

    <BackupSection />

    <section class="space-y-2">
      <h2 class="section-title">Hakkında</h2>
      <div class="space-y-1 border-y border-line py-3.5">
        <p class="font-medium">Duely</p>
        <p class="text-sm text-fg-muted">Halil İlgez tarafından geliştirildi.</p>
        <p class="text-xs text-fg-subtle">© {{ year }} Halil İlgez. Tüm hakları saklıdır.</p>
      </div>
    </section>
  </div>
</template>
