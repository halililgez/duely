<script setup lang="ts">
import { computed, watch } from 'vue'
import { RouterView, useRoute } from 'vue-router'
import AppHeader from '@/components/AppHeader.vue'
import QuickAddButton from '@/components/QuickAddButton.vue'
import TabBar from '@/components/TabBar.vue'
import ToastHost from '@/components/ToastHost.vue'
import { useUiStore } from '@/stores/ui'

const ui = useUiStore() // temayı erkenden uygula
const route = useRoute()
// İlk yönlendirme (oturum kontrolü) bitmeden hiçbir şey çizme; aksi halde boş kabuk yanıp söner.
const resolved = computed(() => route.matched.length > 0)
const showShell = computed(() => resolved.value && !route.meta.public)
const QUICK_ADD_ROUTES = new Set(['dashboard', 'debts', 'cashflow'])
const showQuickAdd = computed(() => QUICK_ADD_ROUTES.has(String(route.name)))

// Sayfa değişince dinamik başlığı sıfırla.
watch(
  () => route.fullPath,
  () => (ui.pageTitle = null),
)
</script>

<template>
  <div v-if="!resolved" class="min-h-dvh" />
  <div v-else-if="showShell" class="mx-auto flex min-h-dvh max-w-xl flex-col">
    <AppHeader />
    <main class="flex-1 px-4 pt-2" :class="showQuickAdd ? 'pb-fab' : 'pb-28'">
      <RouterView />
    </main>
    <QuickAddButton v-if="showQuickAdd" />
    <TabBar />
  </div>
  <RouterView v-else />
  <ToastHost />
</template>
