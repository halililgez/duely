<script setup lang="ts">
import type { Component } from 'vue'

defineProps<{ icon: Component; label: string }>()
defineEmits<{ click: [] }>()
</script>

<template>
  <Teleport to="#header-actions" defer>
    <button
      type="button"
      class="grid size-10 place-items-center rounded-full text-brand-600 hover:bg-slate-200/70 active:scale-95 dark:text-brand-400 dark:hover:bg-ink-800"
      :aria-label="label"
      :title="label"
      @click="$emit('click')"
    >
      <component :is="icon" class="size-6" />
    </button>
  </Teleport>
</template>
