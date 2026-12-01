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
      class="pointer-events-auto grid size-14 place-items-center rounded-full bg-brand-600 text-white shadow-lg shadow-brand-600/30 active:scale-95 dark:bg-brand-500"
      aria-label="Harcama ekle"
      title="Harcama ekle"
      @click="open = true"
    >
      <Plus class="size-7" />
    </button>
  </div>
  <QuickExpenseSheet v-model:open="open" />
</template>
