<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Plus, Search } from 'lucide-vue-next'
import HeaderAction from '@/components/HeaderAction.vue'
import SegmentedControl from '@/components/SegmentedControl.vue'
import DebtsMonth from '@/components/DebtsMonth.vue'
import DebtsOverview from '@/components/DebtsOverview.vue'
import { isYearMonth, todayInIstanbul, toYearMonth, type YearMonth } from '@/domain/dates'

const route = useRoute()
const router = useRouter()
const currentMonth = toYearMonth(todayInIstanbul())

type Mode = 'month' | 'overview'
const modes = [
  { value: 'month', label: 'Bu ay' },
  { value: 'overview', label: 'Genel' },
] as const

// Görünüm ve ay URL'de tutulur: detaydan geri gelince aynı yer açılsın.
const mode = computed<Mode>({
  get: () => (route.query.gorunum === 'genel' ? 'overview' : 'month'),
  set: (value) =>
    router.replace({
      query: { ...route.query, gorunum: value === 'overview' ? 'genel' : undefined },
    }),
})

const month = computed<YearMonth>({
  get: () => (isYearMonth(route.query.ay) ? route.query.ay : currentMonth),
  set: (value) =>
    router.replace({ query: { ...route.query, ay: value === currentMonth ? undefined : value } }),
})
</script>

<template>
  <HeaderAction :icon="Search" label="Ara" @click="router.push({ name: 'search' })" />
  <HeaderAction
    :icon="Plus"
    label="Borç ekle"
    @click="router.push({ name: 'debt-new', query: month === currentMonth ? {} : { ay: month } })"
  />

  <div class="space-y-4">
    <SegmentedControl v-model="mode" :options="modes" label="Görünüm" />
    <DebtsMonth v-if="mode === 'month'" v-model:month="month" />
    <DebtsOverview v-else />
  </div>
</template>
