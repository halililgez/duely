<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ChevronLeft, Eye, EyeOff } from 'lucide-vue-next'
import { useUiStore } from '@/stores/ui'

const route = useRoute()
const router = useRouter()
const ui = useUiStore()

const title = computed(() => ui.pageTitle ?? route.meta.title ?? '')

function goBack() {
  // Uygulama içinden gelindiyse geri git, doğrudan açıldıysa üst sayfaya dön.
  if (window.history.state?.back) router.back()
  else if (route.meta.back) router.replace({ name: route.meta.back })
}
</script>

<template>
  <header class="pt-safe sticky top-0 z-20 bg-slate-50/85 backdrop-blur-md dark:bg-ink-950/85">
    <div class="flex h-14 items-center gap-1 px-2">
      <button
        v-if="route.meta.back"
        type="button"
        class="grid size-10 shrink-0 place-items-center rounded-full text-brand-600 active:scale-95 dark:text-brand-400"
        aria-label="Geri"
        @click="goBack"
      >
        <ChevronLeft class="size-7" />
      </button>
      <h1
        class="min-w-0 flex-1 truncate font-bold tracking-tight"
        :class="route.meta.back ? 'text-lg' : 'pl-2 text-2xl'"
      >
        {{ title }}
      </h1>
      <div id="header-actions" class="flex items-center gap-1" />
      <button
        type="button"
        class="grid size-10 shrink-0 place-items-center rounded-full text-slate-500 hover:bg-slate-200/70 active:scale-95 dark:text-slate-400 dark:hover:bg-ink-800"
        :aria-label="ui.hideAmounts ? 'Rakamları göster' : 'Rakamları gizle'"
        :aria-pressed="ui.hideAmounts"
        @click="ui.toggleHideAmounts"
      >
        <EyeOff v-if="ui.hideAmounts" class="size-5" />
        <Eye v-else class="size-5" />
      </button>
    </div>
  </header>
</template>
