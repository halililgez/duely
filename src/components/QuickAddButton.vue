<script setup lang="ts">
import { ref } from 'vue'
import { Plus } from 'lucide-vue-next'
import QuickExpenseSheet from '@/components/QuickExpenseSheet.vue'

const open = ref(false)
</script>

<template>
  <div
    class="pointer-events-none fixed inset-x-0 z-30 mx-auto flex max-w-xl justify-end px-4"
    style="bottom: calc(env(safe-area-inset-bottom) + 5rem)"
  >
    <button
      type="button"
      class="pointer-events-auto flex h-12 items-center gap-1.5 rounded-control bg-fg pr-4 pl-3 text-[15px] font-semibold text-canvas shadow-float active:opacity-90"
      aria-label="Harcama ekle"
      @click="open = true"
    >
      <Plus class="size-5" :stroke-width="2.25" />
      Harcama ekle
    </button>
  </div>
  <QuickExpenseSheet v-model:open="open" />
</template>
