<script setup lang="ts">
defineProps<{ title: string; phase: 1 | 2 | 3 | 4 | 5 }>()

// Türkçe bulunma eki: 1'de, 2'de, 3'te, 4'te, 5'te
const suffix: Record<number, string> = { 1: 'de', 2: 'de', 3: 'te', 4: 'te', 5: 'te' }
</script>

<template>
  <section
    class="rounded-field border border-dashed border-line-strong p-6 text-center text-sm text-fg-muted"
  >
    <p class="font-medium text-fg">{{ title }}</p>
    <p class="mt-1">Faz {{ phase }}'{{ suffix[phase] }} eklenecek.</p>
  </section>
</template>
