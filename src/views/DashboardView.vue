<script setup lang="ts">
import MoneyText from '@/components/MoneyText.vue'
import PlaceholderSection from '@/components/PlaceholderSection.vue'
import { formatTRMonth, todayInIstanbul, toYearMonth } from '@/domain/dates'

const month = formatTRMonth(toYearMonth(todayInIstanbul()))
</script>

<template>
  <div class="space-y-4">
    <section class="rounded-2xl bg-white p-5 shadow-sm dark:bg-ink-900">
      <p class="text-sm text-slate-500 dark:text-slate-400">{{ month }} · Net durum</p>
      <p class="mt-1 text-3xl font-bold"><MoneyText :kurus="0" /></p>
    </section>
    <PlaceholderSection title="Aylık özet, yaklaşan ödemeler ve grafikler" :phase="4" />
  </div>
</template>
