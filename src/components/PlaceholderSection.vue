<script setup lang="ts">
defineProps<{ title: string; phase: 1 | 2 | 3 | 4 | 5 }>()

// Türkçe bulunma eki: 1'de, 2'de, 3'te, 4'te, 5'te
const suffix: Record<number, string> = { 1: 'de', 2: 'de', 3: 'te', 4: 'te', 5: 'te' }
</script>

<template>
  <section
    class="rounded-2xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500 dark:border-ink-700 dark:text-slate-400"
  >
    <p class="font-medium text-slate-700 dark:text-slate-200">{{ title }}</p>
    <p class="mt-1">Faz {{ phase }}'{{ suffix[phase] }} eklenecek.</p>
  </section>
</template>
