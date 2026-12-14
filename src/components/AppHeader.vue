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
  <header class="pt-safe sticky top-0 z-20 bg-canvas/90 backdrop-blur-md">
    <div class="flex h-14 items-center gap-1 px-2">
      <button
        v-if="route.meta.back"
        type="button"
        class="grid size-10 shrink-0 place-items-center rounded-full text-fg active:bg-surface-2"
        aria-label="Geri"
        @click="goBack"
      >
        <ChevronLeft class="size-6" :stroke-width="1.75" />
      </button>
      <h1
        class="min-w-0 flex-1 truncate"
        :class="route.meta.back ? 'text-[17px] font-semibold' : 'pl-2 text-title font-semibold'"
      >
        {{ title }}
      </h1>
      <div id="header-actions" class="flex items-center" />
      <button
        type="button"
        class="icon-btn"
        :aria-label="ui.hideAmounts ? 'Rakamları göster' : 'Rakamları gizle'"
        :aria-pressed="ui.hideAmounts"
        @click="ui.toggleHideAmounts"
      >
        <EyeOff v-if="ui.hideAmounts" class="size-5" :stroke-width="1.75" />
        <Eye v-else class="size-5" :stroke-width="1.75" />
      </button>
    </div>
  </header>
</template>
