<script setup lang="ts">
import { useRoute } from 'vue-router'
import { Eye, EyeOff } from 'lucide-vue-next'
import { useUiStore } from '@/stores/ui'

const route = useRoute()
const ui = useUiStore()
</script>

<template>
  <header class="pt-safe sticky top-0 z-20 bg-slate-50/85 backdrop-blur-md dark:bg-ink-950/85">
    <div class="flex h-14 items-center justify-between px-4">
      <h1 class="text-2xl font-bold tracking-tight">{{ route.meta.title }}</h1>
      <button
        type="button"
        class="grid size-10 place-items-center rounded-full text-slate-500 hover:bg-slate-200/70 active:scale-95 dark:text-slate-400 dark:hover:bg-ink-800"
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
