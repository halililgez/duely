<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { Check, List, Plus, Search, Tags } from 'lucide-vue-next'
import BottomSheet from '@/components/BottomSheet.vue'
import HeaderAction from '@/components/HeaderAction.vue'
import MoneyInput from '@/components/MoneyInput.vue'
import MoneyText from '@/components/MoneyText.vue'
import MonthSwitcher from '@/components/MonthSwitcher.vue'
import SegmentedControl from '@/components/SegmentedControl.vue'
import { useCashflowStore } from '@/stores/cashflow'
import { useCategoriesStore } from '@/stores/categories'
import { useUiStore } from '@/stores/ui'
import {
  buildOccurrences,
  occurrenceStatus,
  summarizeCashflow,
  type CashflowKind,
  type Occurrence,
} from '@/domain/cashflow'
import {
  formatTRDate,
  isYearMonth,
  monthRange,
  todayInIstanbul,
  toYearMonth,
  type YearMonth,
} from '@/domain/dates'
import type { Kurus } from '@/domain/money'
import { errorMessage } from '@/data/errors'

const store = useCashflowStore()
const categories = useCategoriesStore()
const ui = useUiStore()
const route = useRoute()
const router = useRouter()
const today = todayInIstanbul()

// Seçili ay URL'de tutulur: geri gelince aynı ay açılsın.
const month = computed<YearMonth>({
  get: () => (isYearMonth(route.query.ay) ? route.query.ay : toYearMonth(today)),
  set: (value) =>
    router.replace({
      query: { ...route.query, ay: value === toYearMonth(today) ? undefined : value },
    }),
})

type Filter = 'all' | CashflowKind
const filter = ref<Filter>('all')
const filters = [
  { value: 'all', label: 'Tümü' },
  { value: 'income', label: 'Gelir' },
  { value: 'expense', label: 'Gider' },
] as const

const error = ref<string | null>(null)
async function load(force = false) {
  error.value = null
  try {
    await Promise.all([store.load(force), categories.load(force)])
  } catch (e) {
    error.value = errorMessage(e)
  }
}
onMounted(() => load())

const occurrences = computed(() => {
  const { from, to } = monthRange(month.value)
  return buildOccurrences(store.items, store.records, from, to, { includeSkipped: true })
})
const summary = computed(() => summarizeCashflow(occurrences.value))
const visible = computed(() =>
  filter.value === 'all'
    ? occurrences.value
    : occurrences.value.filter((o) => o.item.kind === filter.value),
)

const busy = ref(new Set<string>())
const keyOf = (o: Occurrence) => `${o.item.id}|${o.originalDate}`

async function toggle(o: Occurrence) {
  const key = keyOf(o)
  if (busy.value.has(key)) return
  busy.value.add(key)
  try {
    await store.toggleCompleted(o)
  } catch (e) {
    ui.toast(errorMessage(e))
  } finally {
    busy.value.delete(key)
  }
}

function statusText(o: Occurrence) {
  const status = occurrenceStatus(o, today)
  const income = o.item.kind === 'income'
  switch (status) {
    case 'done':
      return `${income ? 'Alındı' : 'Ödendi'} · ${formatTRDate(o.completedAt!)}`
    case 'skipped':
      return 'Bu ay atlandı'
    case 'overdue':
      return income ? 'Gecikmiş · alınmadı' : 'Gecikmiş'
    case 'due_today':
      return 'Bugün'
    default:
      return formatTRDate(o.dueDate)
  }
}

const statusClass = {
  done: 'text-primary',
  skipped: 'text-fg-subtle',
  overdue: 'text-danger',
  due_today: 'text-warn',
  upcoming: 'text-fg-muted',
} as const

// --- Tekrar düzenleme paneli ---
const sheetOpen = ref(false)
const current = ref<Occurrence | null>(null)
const edit = reactive({
  amount: null as Kurus | null,
  dueDate: '',
  completed: false,
  completedAt: '',
  skipped: false,
})
const saving = ref(false)

function openSheet(o: Occurrence) {
  current.value = o
  Object.assign(edit, {
    amount: o.amount,
    dueDate: o.dueDate,
    completed: !!o.completedAt,
    completedAt: o.completedAt ?? today,
    skipped: o.isSkipped,
  })
  sheetOpen.value = true
}

const editError = computed(() => {
  if (!edit.amount || edit.amount <= 0) return 'Tutar sıfırdan büyük olmalı.'
  if (!edit.dueDate) return 'Tarihi seç.'
  if (edit.completed && !edit.completedAt) return 'Gerçekleşme tarihini seç.'
  return null
})

async function saveSheet() {
  const o = current.value
  if (!o || editError.value || saving.value) return
  saving.value = true
  try {
    await store.updateOccurrence(o, {
      // Kalemin varsayılanıyla aynıysa override saklama.
      amount: edit.amount === o.item.amount ? null : edit.amount,
      dueDate: edit.dueDate === o.originalDate ? null : edit.dueDate,
      completedAt: edit.completed && !edit.skipped ? edit.completedAt : null,
      isSkipped: edit.skipped,
    })
    sheetOpen.value = false
  } catch (e) {
    ui.toast(errorMessage(e))
  } finally {
    saving.value = false
  }
}

async function resetOccurrence() {
  const o = current.value
  if (!o) return
  try {
    await store.updateOccurrence(o, {
      amount: null,
      dueDate: null,
      completedAt: null,
      isSkipped: false,
    })
    sheetOpen.value = false
  } catch (e) {
    ui.toast(errorMessage(e))
  }
}
</script>

<template>
  <HeaderAction :icon="Search" label="Ara" @click="router.push({ name: 'search' })" />
  <HeaderAction
    :icon="Plus"
    label="Kayıt ekle"
    @click="
      router.push({
        name: 'cashflow-new',
        query: filter === 'all' ? undefined : { tur: filter },
      })
    "
  />

  <div class="space-y-6">
    <div class="space-y-3">
      <MonthSwitcher v-model="month" />

      <section class="space-y-5">
        <div>
          <p class="hero-label">Net (gelir − gider)</p>
          <p class="hero-amount" :class="summary.net < 0 ? 'text-danger' : ''">
            <MoneyText :kurus="summary.net" />
          </p>
        </div>
        <dl class="stat-strip grid-cols-2">
          <div>
            <dt class="text-[13px] text-fg-muted">Gelir</dt>
            <dd class="mt-0.5 text-[17px] font-semibold text-primary">
              <MoneyText :kurus="summary.income.expected" />
            </dd>
            <dd class="mt-0.5 text-xs text-fg-subtle">
              Alınan <MoneyText :kurus="summary.income.done" />
            </dd>
          </div>
          <div>
            <dt class="text-[13px] text-fg-muted">Gider</dt>
            <dd class="mt-0.5 text-[17px] font-semibold">
              <MoneyText :kurus="summary.expense.expected" />
            </dd>
            <dd class="mt-0.5 text-xs text-fg-subtle">
              Ödenen <MoneyText :kurus="summary.expense.done" /> · Kalan
              <MoneyText :kurus="summary.expense.remaining" />
            </dd>
          </div>
        </dl>
      </section>
    </div>

    <SegmentedControl v-model="filter" :options="filters" label="Tür filtresi" />

    <div v-if="error" class="error-box">
      <p>{{ error }}</p>
      <button type="button" class="btn-secondary" @click="load(true)">Tekrar dene</button>
    </div>

    <div v-else-if="!store.loaded" class="space-y-2" aria-busy="true">
      <div v-for="i in 4" :key="i" class="skeleton h-14" />
    </div>

    <div v-else-if="store.items.length === 0" class="empty">
      <p class="font-medium">Henüz gelir veya gider kaydın yok</p>
      <p class="empty-text">Maaş, kira, faturalar ve abonelikler gibi düzenli kalemleri ekle.</p>
      <RouterLink
        :to="{ name: 'cashflow-new' }"
        class="inline-flex items-center gap-2 rounded-control bg-primary px-4 py-2.5 text-sm font-semibold text-primary-fg"
      >
        <Plus class="size-4" /> Kayıt ekle
      </RouterLink>
    </div>

    <p v-else-if="visible.length === 0" class="empty empty-text">Bu ay için kayıt yok.</p>

    <ul v-else class="list">
      <li
        v-for="o in visible"
        :key="keyOf(o)"
        class="list-row"
        :class="o.isSkipped ? 'opacity-50' : ''"
      >
        <button
          type="button"
          class="check"
          :class="
            o.completedAt
              ? 'check-on'
              : occurrenceStatus(o, today) === 'overdue'
                ? 'check-late'
                : ''
          "
          :aria-label="
            o.completedAt
              ? `${o.item.name}: işareti geri al`
              : `${o.item.name}: ${o.item.kind === 'income' ? 'alındı' : 'ödendi'} işaretle`
          "
          :aria-pressed="!!o.completedAt"
          :disabled="o.isSkipped || busy.has(keyOf(o))"
          @click="toggle(o)"
        >
          <Check v-if="o.completedAt" class="size-4" :stroke-width="3" />
        </button>
        <button
          type="button"
          class="flex min-w-0 flex-1 items-center gap-3 text-left"
          @click="openSheet(o)"
        >
          <span class="min-w-0 flex-1">
            <span class="flex items-center gap-2">
              <span
                v-if="o.item.categoryId && categories.byId.get(o.item.categoryId)"
                class="size-2 shrink-0 rounded-full"
                :style="{ backgroundColor: categories.byId.get(o.item.categoryId)!.color }"
              />
              <span class="truncate font-medium">{{ o.item.name }}</span>
            </span>
            <span class="block text-[13px]" :class="statusClass[occurrenceStatus(o, today)]">
              {{ statusText(o) }}
            </span>
          </span>
          <span
            class="font-semibold"
            :class="o.item.kind === 'income' ? 'text-primary' : 'text-fg'"
          >
            {{ o.item.kind === 'income' ? '+' : '−' }}<MoneyText :kurus="o.amount" />
          </span>
        </button>
      </li>
    </ul>

    <div class="grid grid-cols-2 gap-3">
      <RouterLink
        :to="{ name: 'cashflow-items' }"
        class="btn-secondary flex items-center justify-center gap-2 text-sm"
      >
        <List class="size-4" /> Tüm kayıtlar
      </RouterLink>
      <RouterLink
        :to="{ name: 'categories' }"
        class="btn-secondary flex items-center justify-center gap-2 text-sm"
      >
        <Tags class="size-4" /> Kategoriler
      </RouterLink>
    </div>
  </div>

  <BottomSheet v-model:open="sheetOpen" :title="current?.item.name ?? ''">
    <form v-if="current" class="space-y-4" novalidate @submit.prevent="saveSheet">
      <p class="-mt-3 text-sm text-fg-muted">
        Yalnızca bu tekrarı değiştirir ({{ formatTRDate(current.originalDate) }}).
      </p>
      <div class="grid grid-cols-2 gap-3">
        <label class="block">
          <span class="field-label">Tarih</span>
          <input v-model="edit.dueDate" type="date" class="field" />
        </label>
        <label class="block">
          <span class="field-label">Tutar</span>
          <MoneyInput v-model="edit.amount" />
        </label>
      </div>
      <label class="flex items-center justify-between">
        <span class="font-medium">{{ current.item.kind === 'income' ? 'Alındı' : 'Ödendi' }}</span>
        <input
          v-model="edit.completed"
          type="checkbox"
          class="size-5 accent-primary"
          :disabled="edit.skipped"
        />
      </label>
      <label v-if="edit.completed && !edit.skipped" class="block">
        <span class="field-label">{{
          current.item.kind === 'income' ? 'Alınma tarihi' : 'Ödeme tarihi'
        }}</span>
        <input v-model="edit.completedAt" type="date" class="field" />
      </label>
      <label class="flex items-center justify-between">
        <span>
          <span class="block font-medium">Bu tekrarı atla</span>
          <span class="block text-xs text-fg-muted">Toplamlara katılmaz</span>
        </span>
        <input v-model="edit.skipped" type="checkbox" class="size-5 accent-primary" />
      </label>
      <p v-if="editError" class="text-sm text-danger">{{ editError }}</p>
      <button type="submit" class="btn-primary" :disabled="!!editError || saving">
        {{ saving ? 'Kaydediliyor…' : 'Kaydet' }}
      </button>
      <div class="grid grid-cols-2 gap-3">
        <button
          v-if="current.record"
          type="button"
          class="btn-secondary text-sm"
          @click="resetOccurrence"
        >
          Varsayılana döndür
        </button>
        <RouterLink
          :to="{ name: 'cashflow-edit', params: { id: current.item.id } }"
          class="btn-secondary text-center text-sm"
          :class="current.record ? '' : 'col-span-2'"
        >
          Kaydın tamamını düzenle
        </RouterLink>
      </div>
    </form>
  </BottomSheet>
</template>
