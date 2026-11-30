<script setup lang="ts">
import { computed, onMounted, reactive, ref, watchEffect } from 'vue'
import { useRouter } from 'vue-router'
import { AlertTriangle, Archive, ArchiveRestore, Check, Pencil, Trash2 } from 'lucide-vue-next'
import BottomSheet from '@/components/BottomSheet.vue'
import HeaderAction from '@/components/HeaderAction.vue'
import MoneyInput from '@/components/MoneyInput.vue'
import MoneyText from '@/components/MoneyText.vue'
import ProgressBar from '@/components/ProgressBar.vue'
import { useDebtsStore } from '@/stores/debts'
import { useUiStore } from '@/stores/ui'
import { DEBT_TYPE_LABELS, installmentStatus, summarizeDebt, type Installment } from '@/domain/debt'
import { formatTRDate, todayInIstanbul } from '@/domain/dates'
import type { Kurus } from '@/domain/money'
import { errorMessage } from '@/data/errors'

const props = defineProps<{ id: string }>()
const store = useDebtsStore()
const ui = useUiStore()
const router = useRouter()
const today = todayInIstanbul()

const error = ref<string | null>(null)
onMounted(async () => {
  try {
    await store.load()
  } catch (e) {
    error.value = errorMessage(e)
  }
})

const debt = computed(() => store.byId(props.id))
const summary = computed(() => (debt.value ? summarizeDebt(debt.value.installments, today) : null))

watchEffect(() => {
  if (debt.value) ui.pageTitle = debt.value.name
})

const busy = ref<Set<string>>(new Set())

async function togglePaid(inst: Installment) {
  if (!inst.id || busy.value.has(inst.id)) return
  busy.value.add(inst.id)
  try {
    if (inst.paidAt) await store.markUnpaid(inst.id)
    else await store.markPaid(inst.id)
  } catch (e) {
    ui.toast(errorMessage(e))
  } finally {
    busy.value.delete(inst.id)
  }
}

// --- Taksit düzenleme paneli ---
const sheetOpen = ref(false)
const editing = reactive({
  id: '',
  seq: 0,
  dueDate: '',
  amount: null as Kurus | null,
  paid: false,
  paidAt: '',
  paidAmount: null as Kurus | null,
})
const savingEdit = ref(false)

// "Ödendi" işaretlenince ödenen tutarı (tutar değiştirildiyse) güncel taksit tutarıyla öner.
// Yalnızca kullanıcı kutuyu işaretlediğinde çalışır (panel açılırken değil).
function onPaidChange() {
  if (editing.paid) {
    editing.paidAt = today
    editing.paidAmount = editing.amount
  }
}

function openEdit(inst: Installment) {
  Object.assign(editing, {
    id: inst.id,
    seq: inst.seq,
    dueDate: inst.dueDate,
    amount: inst.amount,
    paid: !!inst.paidAt,
    paidAt: inst.paidAt ?? today,
    paidAmount: inst.paidAmount ?? inst.amount,
  })
  sheetOpen.value = true
}

const editError = computed(() => {
  if (!editing.dueDate) return 'Vade tarihini seç.'
  if (!editing.amount || editing.amount <= 0) return 'Taksit tutarı sıfırdan büyük olmalı.'
  if (editing.paid && !editing.paidAt) return 'Ödeme tarihini seç.'
  if (editing.paid && (!editing.paidAmount || editing.paidAmount <= 0)) {
    return 'Ödenen tutar sıfırdan büyük olmalı.'
  }
  return null
})

async function saveEdit() {
  if (editError.value || savingEdit.value) return
  savingEdit.value = true
  try {
    await store.patchInstallment(editing.id, {
      dueDate: editing.dueDate,
      amount: editing.amount!,
      paidAt: editing.paid ? editing.paidAt : null,
      paidAmount: editing.paid ? editing.paidAmount : null,
    })
    sheetOpen.value = false
  } catch (e) {
    ui.toast(errorMessage(e))
  } finally {
    savingEdit.value = false
  }
}

// --- Borç işlemleri ---
async function toggleArchive() {
  if (!debt.value) return
  try {
    await store.setArchived(debt.value.id, !debt.value.isArchived)
    ui.toast(debt.value.isArchived ? 'Arşivlendi' : 'Arşivden çıkarıldı', 'info')
  } catch (e) {
    ui.toast(errorMessage(e))
  }
}

async function remove() {
  if (!debt.value) return
  if (!window.confirm(`"${debt.value.name}" ve tüm taksitleri kalıcı olarak silinsin mi?`)) return
  try {
    await store.remove(debt.value.id)
    ui.toast('Borç silindi', 'info')
    await router.replace({ name: 'debts' })
  } catch (e) {
    ui.toast(errorMessage(e))
  }
}

const statusStyle = {
  paid: 'text-brand-600 dark:text-brand-400',
  overdue: 'text-red-600 dark:text-red-400',
  due_today: 'text-amber-600 dark:text-amber-400',
  upcoming: 'text-slate-500 dark:text-slate-400',
} as const
</script>

<template>
  <div v-if="error" class="card text-sm text-red-600 dark:text-red-400">{{ error }}</div>
  <div v-else-if="!store.loaded" class="card h-40 animate-pulse" aria-busy="true" />
  <div v-else-if="!debt || !summary" class="card text-sm">Borç bulunamadı.</div>

  <div v-else class="space-y-4">
    <HeaderAction
      :icon="Pencil"
      label="Düzenle"
      @click="router.push({ name: 'debt-edit', params: { id: debt.id } })"
    />

    <section class="card space-y-4">
      <div class="flex items-end justify-between gap-3">
        <div>
          <p class="text-sm text-slate-500 dark:text-slate-400">Kalan borç</p>
          <p class="text-3xl font-bold"><MoneyText :kurus="summary.remaining" /></p>
        </div>
        <p class="text-sm font-semibold text-brand-600 dark:text-brand-400">
          %{{ Math.round(summary.progress * 100) }}
        </p>
      </div>
      <ProgressBar :value="summary.progress" :tone="summary.overdueCount ? 'danger' : 'brand'" />
      <dl class="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
        <div>
          <dt class="text-slate-500 dark:text-slate-400">Ödenen</dt>
          <dd class="font-semibold"><MoneyText :kurus="summary.paid" /></dd>
        </div>
        <div>
          <dt class="text-slate-500 dark:text-slate-400">Toplam</dt>
          <dd class="font-semibold"><MoneyText :kurus="summary.total" /></dd>
        </div>
        <div>
          <template v-if="debt.installments.length === 1">
            <dt class="text-slate-500 dark:text-slate-400">Tek ödeme</dt>
            <dd class="font-semibold">{{ summary.remainingCount ? 'Ödenmedi' : 'Ödendi' }}</dd>
          </template>
          <template v-else>
            <dt class="text-slate-500 dark:text-slate-400">Kalan taksit</dt>
            <dd class="font-semibold tabular">
              {{ summary.remainingCount }} / {{ debt.installments.length }}
            </dd>
          </template>
        </div>
        <div>
          <dt class="text-slate-500 dark:text-slate-400">Bitiş</dt>
          <dd class="font-semibold">
            {{ summary.endDate ? formatTRDate(summary.endDate) : '—' }}
          </dd>
        </div>
      </dl>
      <p
        v-if="summary.overdueCount"
        class="flex items-center gap-2 rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700 dark:bg-red-950/50 dark:text-red-300"
      >
        <AlertTriangle class="size-4 shrink-0" />
        {{ summary.overdueCount }} gecikmiş taksit · <MoneyText :kurus="summary.overdueAmount" />
      </p>
    </section>

    <section class="card space-y-1 text-sm">
      <p>
        <span class="text-slate-500 dark:text-slate-400">Tür:</span>
        {{ DEBT_TYPE_LABELS[debt.type] }}
      </p>
      <p v-if="debt.creditor">
        <span class="text-slate-500 dark:text-slate-400">Kime:</span> {{ debt.creditor }}
      </p>
      <p v-if="debt.principal !== null">
        <span class="text-slate-500 dark:text-slate-400">Ana para:</span>
        <MoneyText :kurus="debt.principal" /> · Fark:
        <MoneyText :kurus="summary.total - debt.principal" />
      </p>
      <p>
        <span class="text-slate-500 dark:text-slate-400">Ödeme günü:</span> ayın
        {{ debt.paymentDay }}. günü<template v-if="debt.shiftWeekend">
          (hafta sonu → pazartesi)</template
        >
      </p>
      <p v-if="debt.notes" class="pt-1 whitespace-pre-line text-slate-600 dark:text-slate-300">
        {{ debt.notes }}
      </p>
    </section>

    <section class="space-y-2">
      <h2 class="section-title">Taksitler</h2>
      <ol class="card divide-y divide-slate-100 !p-0 dark:divide-ink-800">
        <li
          v-for="inst in debt.installments"
          :key="inst.id ?? inst.seq"
          class="flex items-center gap-3 px-4 py-3"
        >
          <button
            type="button"
            class="grid size-8 shrink-0 place-items-center rounded-full border-2 transition-colors"
            :class="
              inst.paidAt
                ? 'border-brand-500 bg-brand-500 text-white'
                : installmentStatus(inst, today) === 'overdue'
                  ? 'border-red-400'
                  : 'border-slate-300 dark:border-ink-700'
            "
            :aria-label="
              inst.paidAt
                ? `${inst.seq}. taksit ödendi, geri al`
                : `${inst.seq}. taksiti ödendi işaretle`
            "
            :aria-pressed="!!inst.paidAt"
            :disabled="busy.has(inst.id!)"
            @click="togglePaid(inst)"
          >
            <Check v-if="inst.paidAt" class="size-4" :stroke-width="3" />
          </button>
          <button
            type="button"
            class="flex min-w-0 flex-1 items-center gap-3 text-left"
            @click="openEdit(inst)"
          >
            <span class="min-w-0 flex-1">
              <span class="block text-sm font-medium" :class="inst.paidAt ? 'text-slate-400' : ''">
                {{ inst.seq }}. taksit · {{ formatTRDate(inst.dueDate) }}
              </span>
              <span class="block text-xs" :class="statusStyle[installmentStatus(inst, today)]">
                <template v-if="inst.paidAt">
                  Ödendi · {{ formatTRDate(inst.paidAt) }}
                  <template v-if="inst.paidAmount !== inst.amount">
                    · <MoneyText :kurus="inst.paidAmount!" />
                  </template>
                </template>
                <template v-else-if="installmentStatus(inst, today) === 'overdue'"
                  >Gecikmiş</template
                >
                <template v-else-if="installmentStatus(inst, today) === 'due_today'"
                  >Bugün</template
                >
                <template v-else>Bekliyor</template>
              </span>
            </span>
            <span class="text-sm font-semibold" :class="inst.paidAt ? 'text-slate-400' : ''">
              <MoneyText :kurus="inst.amount" />
            </span>
          </button>
        </li>
      </ol>
    </section>

    <section class="grid grid-cols-2 gap-3">
      <button
        type="button"
        class="btn-secondary flex items-center justify-center gap-2"
        @click="toggleArchive"
      >
        <component :is="debt.isArchived ? ArchiveRestore : Archive" class="size-4" />
        {{ debt.isArchived ? 'Arşivden çıkar' : 'Arşivle' }}
      </button>
      <button
        type="button"
        class="btn-secondary flex items-center justify-center gap-2 !text-red-600 dark:!text-red-400"
        @click="remove"
      >
        <Trash2 class="size-4" /> Sil
      </button>
    </section>

    <BottomSheet v-model:open="sheetOpen" :title="`${editing.seq}. taksit`">
      <form class="space-y-4" novalidate @submit.prevent="saveEdit">
        <div class="grid grid-cols-2 gap-3">
          <label class="block">
            <span class="field-label">Vade</span>
            <input v-model="editing.dueDate" type="date" class="field" />
          </label>
          <label class="block">
            <span class="field-label">Tutar</span>
            <MoneyInput v-model="editing.amount" />
          </label>
        </div>
        <label class="flex items-center justify-between">
          <span class="text-sm font-medium">Ödendi</span>
          <input
            v-model="editing.paid"
            type="checkbox"
            class="size-5 accent-brand-600"
            @change="onPaidChange"
          />
        </label>
        <div v-if="editing.paid" class="grid grid-cols-2 gap-3">
          <label class="block">
            <span class="field-label">Ödeme tarihi</span>
            <input v-model="editing.paidAt" type="date" class="field" />
          </label>
          <label class="block">
            <span class="field-label">Ödenen</span>
            <MoneyInput v-model="editing.paidAmount" />
          </label>
        </div>
        <p v-if="editError" class="text-sm text-red-600 dark:text-red-400">{{ editError }}</p>
        <button type="submit" class="btn-primary" :disabled="!!editError || savingEdit">
          {{ savingEdit ? 'Kaydediliyor…' : 'Kaydet' }}
        </button>
      </form>
    </BottomSheet>
  </div>
</template>
