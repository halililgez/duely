<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{ value: number; tone?: 'brand' | 'danger' }>()
const percent = computed(() => Math.round(Math.min(1, Math.max(0, props.value)) * 100))
</script>

<template>
  <div
    class="h-1.5 overflow-hidden rounded-full bg-surface-2"
    role="progressbar"
    :aria-valuenow="percent"
    aria-valuemin="0"
    aria-valuemax="100"
  >
    <div
      class="h-full rounded-full transition-[width] duration-500"
      :class="tone === 'danger' ? 'bg-danger' : 'bg-primary'"
      :style="{ width: `${percent}%` }"
    />
  </div>
</template>
