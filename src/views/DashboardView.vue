<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Search } from 'lucide-vue-next'
import HeaderAction from '@/components/HeaderAction.vue'
import SegmentedControl from '@/components/SegmentedControl.vue'
import DashboardMonth from '@/components/DashboardMonth.vue'
import DashboardOverview from '@/components/DashboardOverview.vue'
import { useDebtsStore } from '@/stores/debts'
import { useCashflowStore } from '@/stores/cashflow'
import { useCategoriesStore } from '@/stores/categories'
import { isYearMonth, todayInIstanbul, toYearMonth, type YearMonth } from '@/domain/dates'
import { errorMessage } from '@/data/errors'

const route = useRoute()
const router = useRouter()
const debts = useDebtsStore()
const cashflow = useCashflowStore()
const categories = useCategoriesStore()
const currentMonth = toYearMonth(todayInIstanbul())

type Mode = 'month' | 'overview'
const modes = [
  { value: 'month', label: 'Bu ay' },
  { value: 'overview', label: 'Genel' },
] as const

// Görünüm ve ay URL'de tutulur: başka sayfadan geri gelince aynı yer açılsın.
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

const error = ref<string | null>(null)
async function load(force = false) {
  error.value = null
  try {
    await Promise.all([debts.load(force), cashflow.load(force), categories.load(force)])
  } catch (e) {
    error.value = errorMessage(e)
  }
}
onMounted(() => load())

const ready = computed(() => debts.loaded && cashflow.loaded && categories.loaded)
</script>

<template>
  <HeaderAction :icon="Search" label="Ara" @click="router.push({ name: 'search' })" />
  <div class="space-y-6">
    <SegmentedControl v-model="mode" :options="modes" label="Görünüm" />

    <div v-if="error" class="error-box">
      <p>{{ error }}</p>
      <button type="button" class="btn-secondary" @click="load(true)">Tekrar dene</button>
    </div>

    <div v-else-if="!ready" class="space-y-4" aria-busy="true">
      <div class="skeleton h-5 w-28" />
      <div class="skeleton h-11 w-52" />
      <div class="skeleton h-16" />
      <div class="skeleton h-40" />
    </div>

    <template v-else>
      <DashboardMonth v-if="mode === 'month'" v-model:month="month" />
      <DashboardOverview v-else />
    </template>
  </div>
</template>
