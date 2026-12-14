<script setup lang="ts" generic="T extends string">
const model = defineModel<T>({ required: true })
defineProps<{ options: readonly { value: T; label: string }[]; label?: string }>()
</script>

<template>
  <div
    class="tabs"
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
      class="tab"
      :class="model === o.value ? 'tab-on' : ''"
      @click="model = o.value"
    >
      {{ o.label }}
    </button>
  </div>
</template>
