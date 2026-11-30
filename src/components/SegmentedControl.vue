<script setup lang="ts" generic="T extends string">
const model = defineModel<T>({ required: true })
defineProps<{ options: readonly { value: T; label: string }[]; label?: string }>()
</script>

<template>
  <div
    class="grid gap-1 rounded-xl bg-slate-200/70 p-1 dark:bg-ink-800"
    :style="{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }"
    role="radiogroup"
    :aria-label="label"
  >
    <button
      v-for="o in options"
      :key="o.value"
      type="button"
      role="radio"
      :aria-checked="model === o.value"
      class="truncate rounded-lg px-1 py-2 text-sm font-medium transition-colors"
      :class="
        model === o.value
          ? 'bg-white shadow-sm dark:bg-ink-700'
          : 'text-slate-500 dark:text-slate-400'
      "
      @click="model = o.value"
    >
      {{ o.label }}
    </button>
  </div>
</template>
