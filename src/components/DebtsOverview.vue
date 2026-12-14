<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import MoneyText from '@/components/MoneyText.vue'
import ProgressBar from '@/components/ProgressBar.vue'
import { useDebtsStore } from '@/stores/debts'
import { DEBT_TYPE_LABELS, summarizeDebt } from '@/domain/debt'
import { formatTRDate, todayInIstanbul } from '@/domain/dates'
import { errorMessage } from '@/data/errors'

const store = useDebtsStore()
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
import { AlertTriangle, Plus } from 'lucide-vue-next'
</script>

<template>
  <div class="space-y-6">
    <section class="space-y-3">
      <div>
        <p class="hero-label">Toplam kalan borç</p>
        <p class="hero-amount"><MoneyText :kurus="store.totalRemaining" /></p>
      </div>
      <div class="flex flex-wrap gap-x-4 gap-y-1 text-sm text-fg-muted">
        <span>{{ activeRows.length }} aktif borç</span>
        <span v-if="debtFreeDate">Borçsuz: {{ formatTRDate(debtFreeDate) }}</span>
      </div>
      <p v-if="overdueTotal > 0" class="notice-danger">
        <AlertTriangle class="size-4 shrink-0" />
        Gecikmiş ödeme: <MoneyText :kurus="overdueTotal" />
      </p>
    </section>

    <div class="flex gap-2" role="tablist">
      <button
        v-for="t in [
          { v: 'active', l: 'Aktif' },
          { v: 'closed', l: 'Kapanan / Arşiv' },
        ] as const"
        :key="t.v"
        type="button"
        role="tab"
        :aria-selected="tab === t.v"
        class="chip py-1.5"
        :class="tab === t.v ? 'chip-on' : ''"
        @click="tab = t.v"
      >
        {{ t.l }}
      </button>
    </div>

    <div v-if="error" class="error-box">
      <p>{{ error }}</p>
      <button type="button" class="btn-secondary" @click="load(true)">Tekrar dene</button>
    </div>

    <div v-else-if="!store.loaded" class="space-y-3" aria-busy="true">
      <div v-for="i in 3" :key="i" class="skeleton h-20" />
    </div>

    <div v-else-if="visible.length === 0" class="empty">
      <p class="font-medium">
        {{ tab === 'active' ? 'Aktif borcun yok' : 'Kapanmış ya da arşivlenmiş borç yok' }}
      </p>
      <RouterLink
        v-if="tab === 'active'"
        :to="{ name: 'debt-new' }"
        class="inline-flex items-center gap-2 rounded-control bg-primary px-4 py-2.5 text-sm font-semibold text-primary-fg"
      >
        <Plus class="size-4" /> Borç ekle
      </RouterLink>
    </div>

    <ul v-else class="list">
      <li v-for="{ debt, summary } in visible" :key="debt.id">
        <RouterLink
          :to="{ name: 'debt', params: { id: debt.id } }"
          class="block space-y-2.5 py-4 active:opacity-70"
        >
          <div class="flex items-start justify-between gap-3">
            <div class="min-w-0">
              <p class="truncate font-semibold">{{ debt.name }}</p>
              <p class="truncate text-[13px] text-fg-muted">
                {{ DEBT_TYPE_LABELS[debt.type]
                }}<template v-if="debt.creditor"> · {{ debt.creditor }}</template>
              </p>
            </div>
            <div class="text-right">
              <p class="font-semibold"><MoneyText :kurus="summary.remaining" /></p>
              <p class="text-xs text-fg-subtle">kalan</p>
            </div>
          </div>

          <ProgressBar
            :value="summary.progress"
            :tone="summary.overdueCount ? 'danger' : 'brand'"
          />

          <div class="flex items-center justify-between gap-2 text-[13px]">
            <span class="text-fg-muted">
              {{
                debt.installments.length === 1
                  ? 'Tek ödeme'
                  : `${summary.paidCount}/${debt.installments.length} taksit`
              }}
            </span>
            <span v-if="summary.overdueCount" class="font-semibold text-danger">
              {{ summary.overdueCount }} gecikmiş
            </span>
            <span v-else-if="summary.next" class="text-fg-muted">
              Sonraki: {{ formatTRDate(summary.next.dueDate) }} ·
              <MoneyText :kurus="summary.next.amount" />
            </span>
            <span v-else-if="debt.isArchived" class="text-fg-subtle">Arşivde</span>
            <span v-else class="font-medium text-primary">Tamamlandı</span>
          </div>
        </RouterLink>
      </li>
    </ul>
  </div>
</template>
