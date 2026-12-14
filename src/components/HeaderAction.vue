<script setup lang="ts">
import type { Component } from 'vue'

defineProps<{ icon: Component; label: string }>()
defineEmits<{ click: [] }>()
</script>

<template>
  <Teleport to="#header-actions" defer>
    <button
      type="button"
      class="icon-btn text-fg"
      :aria-label="label"
      :title="label"
      @click="$emit('click')"
    >
      <component :is="icon" class="size-[22px]" :stroke-width="1.75" />
    </button>
  </Teleport>
</template>
