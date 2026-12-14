<script setup lang="ts">
import { RouterLink, useRoute } from 'vue-router'
import { ArrowLeftRight, Landmark, LayoutDashboard, Settings } from 'lucide-vue-next'

const route = useRoute()

const tabs = [
  { to: '/', label: 'Özet', icon: LayoutDashboard },
  { to: '/borclar', label: 'Borçlar', icon: Landmark },
  { to: '/gelir-gider', label: 'Gelir-Gider', icon: ArrowLeftRight },
  { to: '/ayarlar', label: 'Ayarlar', icon: Settings },
] as const

/** Alt sayfalarda da (ör. /borclar/123) ilgili sekme seçili görünsün. */
function isActive(to: string) {
  return to === '/' ? route.path === '/' : route.path === to || route.path.startsWith(`${to}/`)
}
</script>

<template>
  <nav
    class="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-line bg-canvas/90 backdrop-blur-md"
    aria-label="Ana menü"
  >
    <ul class="mx-auto grid max-w-xl grid-cols-4">
      <li v-for="tab in tabs" :key="tab.to">
        <RouterLink
          :to="tab.to"
          class="relative flex flex-col items-center gap-1 pt-2.5 pb-1.5 text-[11px] font-medium transition-colors"
          :class="isActive(tab.to) ? 'text-fg' : 'text-fg-subtle'"
          :aria-current="isActive(tab.to) ? 'page' : undefined"
        >
          <span
            v-if="isActive(tab.to)"
            class="absolute top-0 h-0.5 w-8 rounded-b-full bg-primary"
            aria-hidden="true"
          />
          <component :is="tab.icon" class="size-6" :stroke-width="isActive(tab.to) ? 2 : 1.5" />
          {{ tab.label }}
        </RouterLink>
      </li>
    </ul>
  </nav>
</template>
