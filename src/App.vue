<script setup lang="ts">
import { computed, watch } from 'vue'
import { RouterView, useRoute } from 'vue-router'
import AppHeader from '@/components/AppHeader.vue'
import TabBar from '@/components/TabBar.vue'
import ToastHost from '@/components/ToastHost.vue'
import { useUiStore } from '@/stores/ui'

const ui = useUiStore() // temayı erkenden uygula
const route = useRoute()
// İlk yönlendirme (oturum kontrolü) bitmeden hiçbir şey çizme; aksi halde boş kabuk yanıp söner.
const resolved = computed(() => route.matched.length > 0)
const showShell = computed(() => resolved.value && !route.meta.public)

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
    <main class="flex-1 px-4 pt-2 pb-28">
      <RouterView />
    </main>
    <TabBar />
  </div>
  <RouterView v-else />
  <ToastHost />
</template>
