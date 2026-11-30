<script setup lang="ts">
import { useUiStore } from '@/stores/ui'

const ui = useUiStore()
</script>

<template>
  <div
    class="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex flex-col items-center gap-2 px-4"
    aria-live="assertive"
  >
    <TransitionGroup
      enter-from-class="translate-y-2 opacity-0"
      leave-to-class="opacity-0"
      enter-active-class="transition duration-200"
      leave-active-class="transition duration-200"
    >
      <button
        v-for="t in ui.toasts"
        :key="t.id"
        type="button"
        class="pointer-events-auto w-full max-w-md rounded-xl px-4 py-3 text-left text-sm font-medium shadow-lg"
        :class="
          t.kind === 'error'
            ? 'bg-red-600 text-white'
            : 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
        "
        @click="ui.dismissToast(t.id)"
      >
        {{ t.message }}
      </button>
    </TransitionGroup>
  </div>
</template>
