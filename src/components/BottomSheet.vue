<script setup lang="ts">
import { onBeforeUnmount, watch } from 'vue'

const open = defineModel<boolean>('open', { required: true })
defineProps<{ title: string }>()

function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') open.value = false
}

watch(open, (value) => {
  document.body.style.overflow = value ? 'hidden' : ''
  if (value) window.addEventListener('keydown', onKey)
  else window.removeEventListener('keydown', onKey)
})

onBeforeUnmount(() => {
  document.body.style.overflow = ''
  window.removeEventListener('keydown', onKey)
})
</script>

<template>
  <Teleport to="body">
    <Transition
      enter-from-class="opacity-0"
      leave-to-class="opacity-0"
      enter-active-class="transition-opacity duration-200"
      leave-active-class="transition-opacity duration-200"
    >
      <div v-if="open" class="fixed inset-0 z-40 bg-scrim" @click="open = false" />
    </Transition>
    <Transition
      enter-from-class="translate-y-full"
      leave-to-class="translate-y-full"
      enter-active-class="transition-transform duration-250 ease-out"
      leave-active-class="transition-transform duration-200 ease-in"
    >
      <div
        v-if="open"
        role="dialog"
        aria-modal="true"
        :aria-label="title"
        class="pb-safe fixed inset-x-0 bottom-0 z-50 mx-auto max-h-[85dvh] max-w-xl overflow-y-auto rounded-t-sheet bg-surface px-5 pt-2.5 shadow-float"
      >
        <div class="mx-auto mb-4 h-1 w-9 rounded-full bg-line-strong" />
        <h2 class="mb-5 text-[17px] font-semibold">{{ title }}</h2>
        <div class="pb-4">
          <slot />
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
