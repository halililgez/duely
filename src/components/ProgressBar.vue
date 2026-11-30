<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{ value: number; tone?: 'brand' | 'danger' }>()
const percent = computed(() => Math.round(Math.min(1, Math.max(0, props.value)) * 100))
</script>

<template>
  <div
    class="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-ink-700"
    role="progressbar"
    :aria-valuenow="percent"
    aria-valuemin="0"
    aria-valuemax="100"
  >
    <div
      class="h-full rounded-full transition-[width] duration-500"
      :class="tone === 'danger' ? 'bg-red-500' : 'bg-brand-500'"
      :style="{ width: `${percent}%` }"
    />
  </div>
</template>
