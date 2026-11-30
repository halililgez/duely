<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { ArrowLeftRight, CreditCard, Landmark, LayoutDashboard, Settings } from 'lucide-vue-next'

const tabs = [
  { to: '/', label: 'Özet', icon: LayoutDashboard },
  { to: '/borclar', label: 'Borçlar', icon: Landmark },
  { to: '/kartlar', label: 'Kartlar', icon: CreditCard },
  { to: '/gelir-gider', label: 'Gelir-Gider', icon: ArrowLeftRight },
  { to: '/ayarlar', label: 'Ayarlar', icon: Settings },
] as const
</script>

<template>
  <nav
    class="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/90 backdrop-blur-md dark:border-ink-800 dark:bg-ink-900/90"
    aria-label="Ana menü"
  >
    <ul class="mx-auto grid max-w-xl grid-cols-5">
      <li v-for="tab in tabs" :key="tab.to">
        <RouterLink
          :to="tab.to"
          class="flex flex-col items-center gap-1 pt-2 pb-1.5 text-[11px] font-medium text-slate-500 transition-colors dark:text-slate-400"
          exact-active-class="!text-brand-600 dark:!text-brand-400"
        >
          <component :is="tab.icon" class="size-6" :stroke-width="1.75" />
          {{ tab.label }}
        </RouterLink>
      </li>
    </ul>
  </nav>
</template>
