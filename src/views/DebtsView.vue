<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { AlertTriangle, Plus } from 'lucide-vue-next'
import HeaderAction from '@/components/HeaderAction.vue'
import MoneyText from '@/components/MoneyText.vue'
import ProgressBar from '@/components/ProgressBar.vue'
import { useDebtsStore } from '@/stores/debts'
import { DEBT_TYPE_LABELS, summarizeDebt } from '@/domain/debt'
import { formatTRDate, todayInIstanbul } from '@/domain/dates'
import { errorMessage } from '@/data/errors'

const store = useDebtsStore()
const router = useRouter()
const tab = ref<'active' | 'closed'>('active')
const error = ref<string | null>(null)
const today = todayInIstanbul()

async function load(force = false) {
  error.value = null
  try {
    await store.load(force)
  } catch (e) {
    error.value = errorMessage(e)
  }
}
onMounted(() => load())

const rows = computed(() =>
  store.debts.map((debt) => ({ debt, summary: summarizeDebt(debt.installments, today) })),
)

const visible = computed(() =>
  rows.value
    .filter(({ debt, summary }) =>
      tab.value === 'active'
        ? !debt.isArchived && !summary.isClosed
        : debt.isArchived || summary.isClosed,
    )
    .sort((a, b) => {
      // Gecikmişler önce, sonra en yakın vade
      if (a.summary.overdueCount !== b.summary.overdueCount) {
        return b.summary.overdueCount - a.summary.overdueCount
      }
      return (a.summary.next?.dueDate ?? '9999').localeCompare(b.summary.next?.dueDate ?? '9999')
    }),
)

const activeRows = computed(() =>
  rows.value.filter(({ debt, summary }) => !debt.isArchived && !summary.isClosed),
)
const overdueTotal = computed(() =>
  activeRows.value.reduce((sum, r) => sum + r.summary.overdueAmount, 0),
)
const debtFreeDate = computed(() =>
  activeRows.value.reduce<string | null>(
    (max, r) => (r.summary.endDate && (!max || r.summary.endDate > max) ? r.summary.endDate : max),
    null,
  ),
)
</script>

<template>
  <HeaderAction :icon="Plus" label="Borç ekle" @click="router.push({ name: 'debt-new' })" />

  <div class="space-y-4">
    <section class="card">
      <p class="text-sm text-slate-500 dark:text-slate-400">Toplam kalan borç</p>
      <p class="mt-1 text-3xl font-bold"><MoneyText :kurus="store.totalRemaining" /></p>
      <div class="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-500 dark:text-slate-400">
        <span>{{ activeRows.length }} aktif borç</span>
        <span v-if="debtFreeDate">Borçsuz: {{ formatTRDate(debtFreeDate) }}</span>
      </div>
      <p
        v-if="overdueTotal > 0"
        class="mt-3 flex items-center gap-2 rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700 dark:bg-red-950/50 dark:text-red-300"
      >
        <AlertTriangle class="size-4 shrink-0" />
        Gecikmiş ödeme: <MoneyText :kurus="overdueTotal" />
      </p>
    </section>

    <div
      class="grid grid-cols-2 gap-1 rounded-xl bg-slate-200/70 p-1 dark:bg-ink-800"
      role="tablist"
    >
      <button
        v-for="t in [
          { v: 'active', l: 'Aktif' },
          { v: 'closed', l: 'Kapanan / Arşiv' },
        ] as const"
        :key="t.v"
        type="button"
        role="tab"
        :aria-selected="tab === t.v"
        class="rounded-lg py-2 text-sm font-medium"
        :class="
          tab === t.v ? 'bg-white shadow-sm dark:bg-ink-700' : 'text-slate-500 dark:text-slate-400'
        "
        @click="tab = t.v"
      >
        {{ t.l }}
      </button>
    </div>

    <div v-if="error" class="card space-y-3 text-sm">
      <p class="text-red-600 dark:text-red-400">{{ error }}</p>
      <button type="button" class="btn-secondary" @click="load(true)">Tekrar dene</button>
    </div>

    <div v-else-if="!store.loaded" class="space-y-3" aria-busy="true">
      <div v-for="i in 3" :key="i" class="card h-28 animate-pulse" />
    </div>

    <div v-else-if="visible.length === 0" class="card py-10 text-center">
      <p class="font-medium">
        {{ tab === 'active' ? 'Aktif borcun yok' : 'Kapanmış ya da arşivlenmiş borç yok' }}
      </p>
      <RouterLink
        v-if="tab === 'active'"
        :to="{ name: 'debt-new' }"
        class="mt-4 inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white"
      >
        <Plus class="size-4" /> Borç ekle
      </RouterLink>
    </div>

    <ul v-else class="space-y-3">
      <li v-for="{ debt, summary } in visible" :key="debt.id">
        <RouterLink
          :to="{ name: 'debt', params: { id: debt.id } }"
          class="card block space-y-3 active:scale-[0.99]"
        >
          <div class="flex items-start justify-between gap-3">
            <div class="min-w-0">
              <p class="truncate font-semibold">{{ debt.name }}</p>
              <p class="truncate text-sm text-slate-500 dark:text-slate-400">
                {{ DEBT_TYPE_LABELS[debt.type]
                }}<template v-if="debt.creditor"> · {{ debt.creditor }}</template>
              </p>
            </div>
            <div class="text-right">
              <p class="font-semibold"><MoneyText :kurus="summary.remaining" /></p>
              <p class="text-xs text-slate-500 dark:text-slate-400">kalan</p>
            </div>
          </div>

          <ProgressBar
            :value="summary.progress"
            :tone="summary.overdueCount ? 'danger' : 'brand'"
          />

          <div class="flex items-center justify-between gap-2 text-sm">
            <span class="text-slate-500 dark:text-slate-400">
              {{ summary.paidCount }}/{{ debt.installments.length }} taksit
            </span>
            <span
              v-if="summary.overdueCount"
              class="rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-700 dark:bg-red-950 dark:text-red-300"
            >
              {{ summary.overdueCount }} gecikmiş
            </span>
            <span v-else-if="summary.next" class="text-slate-500 dark:text-slate-400">
              Sonraki: {{ formatTRDate(summary.next.dueDate) }} ·
              <MoneyText :kurus="summary.next.amount" />
            </span>
            <span v-else-if="debt.isArchived" class="text-slate-500">Arşivde</span>
            <span v-else class="font-medium text-brand-600 dark:text-brand-400">Tamamlandı</span>
          </div>
        </RouterLink>
      </li>
    </ul>
  </div>
</template>
