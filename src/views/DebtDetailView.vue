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
  paid: 'text-primary',
  overdue: 'text-danger',
  due_today: 'text-warn',
  upcoming: 'text-fg-muted',
} as const
</script>

<template>
  <div v-if="error" class="error-box">{{ error }}</div>
  <div v-else-if="!store.loaded" class="space-y-4" aria-busy="true">
    <div class="skeleton h-5 w-24" />
    <div class="skeleton h-11 w-48" />
    <div class="skeleton h-28" />
  </div>
  <div v-else-if="!debt || !summary" class="empty empty-text">Borç bulunamadı.</div>

  <div v-else class="space-y-8">
    <HeaderAction
      :icon="Pencil"
      label="Düzenle"
      @click="router.push({ name: 'debt-edit', params: { id: debt.id } })"
    />

    <section class="space-y-4">
      <div class="flex items-end justify-between gap-3">
        <div>
          <p class="hero-label">Kalan borç</p>
          <p class="hero-amount"><MoneyText :kurus="summary.remaining" /></p>
        </div>
        <p class="tabular pb-1 text-[17px] font-semibold text-primary">
          %{{ Math.round(summary.progress * 100) }}
        </p>
      </div>
      <ProgressBar :value="summary.progress" :tone="summary.overdueCount ? 'danger' : 'brand'" />
      <dl class="grid grid-cols-2 gap-x-4 gap-y-3 border-t border-line pt-4">
        <div>
          <dt class="text-[13px] text-fg-muted">Ödenen</dt>
          <dd class="font-semibold"><MoneyText :kurus="summary.paid" /></dd>
        </div>
        <div>
          <dt class="text-[13px] text-fg-muted">Toplam</dt>
          <dd class="font-semibold"><MoneyText :kurus="summary.total" /></dd>
        </div>
        <div>
          <template v-if="debt.installments.length === 1">
            <dt class="text-[13px] text-fg-muted">Tek ödeme</dt>
            <dd class="font-semibold">{{ summary.remainingCount ? 'Ödenmedi' : 'Ödendi' }}</dd>
          </template>
          <template v-else>
            <dt class="text-[13px] text-fg-muted">Kalan taksit</dt>
            <dd class="font-semibold tabular">
              {{ summary.remainingCount }} / {{ debt.installments.length }}
            </dd>
          </template>
        </div>
        <div>
          <dt class="text-[13px] text-fg-muted">Bitiş</dt>
          <dd class="font-semibold">
            {{ summary.endDate ? formatTRDate(summary.endDate) : '—' }}
          </dd>
        </div>
      </dl>
      <p v-if="summary.overdueCount" class="notice-danger">
        <AlertTriangle class="size-4 shrink-0" />
        {{ summary.overdueCount }} gecikmiş taksit · <MoneyText :kurus="summary.overdueAmount" />
      </p>
    </section>

    <section class="space-y-1.5 border-t border-line pt-5 text-sm">
      <p>
        <span class="text-fg-muted">Tür:</span>
        {{ DEBT_TYPE_LABELS[debt.type] }}
      </p>
      <p v-if="debt.creditor"><span class="text-fg-muted">Kime:</span> {{ debt.creditor }}</p>
      <p v-if="debt.principal !== null">
        <span class="text-fg-muted">Ana para:</span>
        <MoneyText :kurus="debt.principal" /> · Fark:
        <MoneyText :kurus="summary.total - debt.principal" />
      </p>
      <p>
        <span class="text-fg-muted">Ödeme günü:</span> ayın {{ debt.paymentDay }}. günü<template
          v-if="debt.shiftWeekend"
        >
          (hafta sonu → pazartesi)</template
        >
      </p>
      <p v-if="debt.notes" class="pt-1 whitespace-pre-line text-fg-muted">
        {{ debt.notes }}
      </p>
    </section>

    <section class="space-y-2">
      <h2 class="section-title">Taksitler</h2>
      <ol class="list">
        <li v-for="inst in debt.installments" :key="inst.id ?? inst.seq" class="list-row">
          <button
            type="button"
            class="check"
            :class="
              inst.paidAt
                ? 'check-on'
                : installmentStatus(inst, today) === 'overdue'
                  ? 'check-late'
                  : ''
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
              <span class="block font-medium" :class="inst.paidAt ? 'text-fg-muted' : ''">
                {{ inst.seq }}. taksit · {{ formatTRDate(inst.dueDate) }}
              </span>
              <span class="block text-[13px]" :class="statusStyle[installmentStatus(inst, today)]">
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
            <span class="font-semibold" :class="inst.paidAt ? 'text-fg-muted' : ''">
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
        class="btn-danger flex items-center justify-center gap-2"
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
          <span class="font-medium">Ödendi</span>
          <input
            v-model="editing.paid"
            type="checkbox"
            class="size-5 accent-primary"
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
        <p v-if="editError" class="text-sm text-danger">{{ editError }}</p>
        <button type="submit" class="btn-primary" :disabled="!!editError || savingEdit">
          {{ savingEdit ? 'Kaydediliyor…' : 'Kaydet' }}
        </button>
      </form>
    </BottomSheet>
  </div>
</template>
