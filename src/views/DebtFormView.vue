<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import MoneyInput from '@/components/MoneyInput.vue'
import MoneyText from '@/components/MoneyText.vue'
import { useDebtsStore } from '@/stores/debts'
import { useUiStore } from '@/stores/ui'
import {
  carryOverPayments,
  DEBT_TYPE_LABELS,
  generateSchedule,
  MAX_INSTALLMENTS,
  type Debt,
  type DebtType,
  type Installment,
} from '@/domain/debt'
import {
  defaultDueDate,
  formatTRDate,
  isYearMonth,
  parseIso,
  todayInIstanbul,
} from '@/domain/dates'
import { sumKurus, type Kurus } from '@/domain/money'
import { errorMessage } from '@/data/errors'

const props = defineProps<{ id?: string }>()
const store = useDebtsStore()
const ui = useUiStore()
const router = useRouter()
const route = useRoute()

const isEdit = computed(() => !!props.id)
const existing = ref<Debt | null>(null)
const loadError = ref<string | null>(null)
const saving = ref(false)
const submitted = ref(false)

// Borçlar ekranında açık olan ay (?ay=) ilk ödeme tarihine gelir.
const initialDate = defaultDueDate(
  todayInIstanbul(),
  isYearMonth(route.query.ay) ? route.query.ay : null,
)

type PlanKind = 'single' | 'installments'

const form = reactive({
  name: '',
  type: 'bank_loan' as DebtType,
  plan: 'installments' as PlanKind,
  creditor: '',
  amountKind: 'installment' as 'installment' | 'total',
  amount: null as Kurus | null,
  count: 12 as number | null,
  firstDueDate: initialDate,
  paymentDay: Number(initialDate.slice(8, 10)) as number | null,
  shiftWeekend: false,
  paidCount: 0 as number | null,
  principal: null as Kurus | null,
  notes: '',
})

const single = computed(() => form.plan === 'single')

/** Kredi kartı borcu genelde tek seferliktir; seçilince Tek ödeme önerilir (değiştirilebilir). */
function selectType(type: DebtType) {
  // Yalnızca yeni borçta ve tür gerçekten değişince; düzenlemede plan sessizce tek ödemeye dönmesin.
  if (!isEdit.value && type === 'credit_card' && form.type !== type) form.plan = 'single'
  form.type = type
}

// Ödeme günü elle değiştirilmediyse ilk ödeme tarihinin gününü izlesin.
const paymentDayTouched = ref(false)
watch(
  () => form.firstDueDate,
  (date) => {
    if (paymentDayTouched.value || !date) return
    try {
      form.paymentDay = parseIso(date).day
    } catch {
      /* geçersiz tarih: dokunma */
    }
  },
)

onMounted(async () => {
  if (!props.id) return
  try {
    await store.load()
    const debt = store.byId(props.id)
    if (!debt) {
      loadError.value = 'Borç bulunamadı.'
      return
    }
    existing.value = debt
    Object.assign(form, {
      name: debt.name,
      type: debt.type,
      plan: debt.installmentCount === 1 ? 'single' : 'installments',
      creditor: debt.creditor ?? '',
      amountKind: 'installment',
      amount: debt.installmentAmount,
      count: debt.installmentCount,
      firstDueDate: debt.firstDueDate,
      paymentDay: debt.paymentDay,
      shiftWeekend: debt.shiftWeekend,
      paidCount: 0,
      principal: debt.principal,
      notes: debt.notes ?? '',
    })
    paymentDayTouched.value = true
  } catch (e) {
    loadError.value = errorMessage(e)
  }
})

/** Formdan üretilen plan (önizleme) ya da doğrulama hatası. */
/** Plan girdileri; tek ödemede gizli alanların eski değerleri yok sayılır. */
const scheduleInput = computed(() => {
  const d = existing.value
  // Düzenlemede tarih değişmediyse eski kaydın ödeme günü/kaydırma ayarı korunur (plan yeniden üretilmesin).
  const keep = d !== null && d.installmentCount === 1 && form.firstDueDate === d.firstDueDate
  return single.value
    ? {
        count: 1 as number | null,
        paymentDay: keep ? d.paymentDay : form.firstDueDate ? dayOf(form.firstDueDate) : null,
        shiftWeekend: keep ? d.shiftWeekend : false,
        amountKind: 'installment' as const,
        paidCount: 0,
      }
    : {
        count: form.count,
        paymentDay: form.paymentDay,
        shiftWeekend: form.shiftWeekend,
        amountKind: form.amountKind,
        paidCount: isEdit.value ? 0 : (form.paidCount ?? 0),
      }
})

function dayOf(date: string): number | null {
  try {
    return parseIso(date).day
  } catch {
    return null
  }
}

const preview = computed<{ plan: Installment[] } | { error: string }>(() => {
  const input = scheduleInput.value
  if (form.amount === null) return { error: 'Tutarı gir.' }
  if (!input.count) return { error: 'Taksit sayısını gir.' }
  if (!form.firstDueDate)
    return { error: single.value ? 'Ödeme tarihini seç.' : 'İlk ödeme tarihini seç.' }
  if (!input.paymentDay) return { error: 'Ödeme gününü gir.' }
  try {
    const plan = generateSchedule({
      count: input.count,
      firstDueDate: form.firstDueDate,
      paymentDay: input.paymentDay,
      shiftWeekend: input.shiftWeekend,
      amount: { kind: input.amountKind, value: form.amount },
      paidCount: input.paidCount,
    })
    // Düzenlemede mevcut ödendi işaretlerini önizlemeye de taşı.
    return { plan: existing.value ? carryOverPayments(plan, existing.value.installments) : plan }
  } catch (e) {
    return { error: errorMessage(e) }
  }
})

const plan = computed(() => ('plan' in preview.value ? preview.value.plan : null))
const planTotal = computed(() => (plan.value ? sumKurus(plan.value.map((i) => i.amount)) : 0))
const interest = computed(() =>
  plan.value && form.principal !== null ? planTotal.value - form.principal : null,
)

/** Düzenlemede plan girdileri değişti mi? Değişmediyse taksitlere dokunulmaz. */
const scheduleChanged = computed(() => {
  const d = existing.value
  const input = scheduleInput.value
  if (!d || !plan.value) return true
  if (
    input.count !== d.installmentCount ||
    form.firstDueDate !== d.firstDueDate ||
    input.paymentDay !== d.paymentDay ||
    input.shiftWeekend !== d.shiftWeekend
  ) {
    return true
  }
  // Tutar alanı: taksit modunda kayıtlı taksit tutarıyla, toplam modunda mevcut plan toplamıyla kıyasla.
  return input.amountKind === 'installment'
    ? form.amount !== d.installmentAmount
    : form.amount !== sumKurus(d.installments.map((i) => i.amount))
})

const nameError = computed(() => (form.name.trim() === '' ? 'Bir ad gir.' : null))

async function submit() {
  submitted.value = true
  if (nameError.value || !plan.value || saving.value) return
  saving.value = true
  try {
    // Düzenlemede plan değişmediyse taksitlere dokunma (elle yapılan değişiklikler korunur).
    const installments = isEdit.value && !scheduleChanged.value ? null : plan.value
    const id = await store.save(
      {
        id: props.id,
        name: form.name,
        type: form.type,
        creditor: form.creditor || null,
        principal: form.principal,
        installmentCount: scheduleInput.value.count!,
        installmentAmount: plan.value[0]!.amount,
        firstDueDate: form.firstDueDate,
        paymentDay: scheduleInput.value.paymentDay!,
        shiftWeekend: scheduleInput.value.shiftWeekend,
        notes: form.notes || null,
      },
      installments,
    )
    ui.toast(isEdit.value ? 'Borç güncellendi' : 'Borç eklendi', 'info')
    await router.replace({ name: 'debt', params: { id } })
  } catch (e) {
    ui.toast(errorMessage(e))
  } finally {
    saving.value = false
  }
}

const types = Object.entries(DEBT_TYPE_LABELS) as [DebtType, string][]
</script>

<template>
  <div v-if="loadError" class="card text-sm text-red-600 dark:text-red-400">{{ loadError }}</div>

  <form v-else class="space-y-5" novalidate @submit.prevent="submit">
    <section class="card space-y-4">
      <label class="block">
        <span class="field-label">Ad</span>
        <input
          v-model="form.name"
          class="field"
          maxlength="100"
          placeholder="ör. Konut kredisi, Telefon taksiti"
          :aria-invalid="submitted && !!nameError"
        />
        <span v-if="submitted && nameError" class="mt-1 block text-sm text-red-600">{{
          nameError
        }}</span>
      </label>

      <div>
        <span class="field-label">Tür</span>
        <div class="grid grid-cols-2 gap-2">
          <button
            v-for="[value, label] in types"
            :key="value"
            type="button"
            class="rounded-xl border px-3 py-2.5 text-sm font-medium"
            :class="
              form.type === value
                ? 'border-brand-500 bg-brand-500/10 text-brand-700 dark:text-brand-400'
                : 'border-slate-300 dark:border-ink-700'
            "
            :aria-pressed="form.type === value"
            @click="selectType(value)"
          >
            {{ label }}
          </button>
        </div>
      </div>

      <div>
        <span class="field-label">Ödeme</span>
        <div class="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-ink-800">
          <button
            v-for="k in [
              { v: 'single', l: 'Tek ödeme' },
              { v: 'installments', l: 'Taksitli' },
            ] as const"
            :key="k.v"
            type="button"
            class="rounded-lg py-2 text-sm font-medium"
            :class="
              form.plan === k.v
                ? 'bg-white shadow-sm dark:bg-ink-700'
                : 'text-slate-500 dark:text-slate-400'
            "
            :aria-pressed="form.plan === k.v"
            @click="form.plan = k.v"
          >
            {{ k.l }}
          </button>
        </div>
      </div>

      <label class="block">
        <span class="field-label"
          >Kime / nereye <span class="text-slate-400">(isteğe bağlı)</span></span
        >
        <input
          v-model="form.creditor"
          class="field"
          maxlength="100"
          placeholder="ör. Banka, kişi, mağaza"
        />
      </label>
    </section>

    <section v-if="single" class="card space-y-4">
      <label class="block">
        <span class="field-label">Tutar</span>
        <MoneyInput id="amount" v-model="form.amount" />
      </label>
      <label class="block">
        <span class="field-label">Ödeme tarihi</span>
        <input v-model="form.firstDueDate" type="date" class="field" />
      </label>
    </section>

    <section v-else class="card space-y-4">
      <div>
        <div class="mb-2 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-ink-800">
          <button
            v-for="k in [
              { v: 'installment', l: 'Taksit tutarı' },
              { v: 'total', l: 'Toplam tutar' },
            ] as const"
            :key="k.v"
            type="button"
            class="rounded-lg py-2 text-sm font-medium"
            :class="
              form.amountKind === k.v
                ? 'bg-white shadow-sm dark:bg-ink-700'
                : 'text-slate-500 dark:text-slate-400'
            "
            @click="form.amountKind = k.v"
          >
            {{ k.l }}
          </button>
        </div>
        <MoneyInput id="amount" v-model="form.amount" />
        <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">
          {{
            form.amountKind === 'installment'
              ? 'Her ay ödenen tutar. Faizli kredilerde bunu kullan.'
              : 'Taksitlere eşit bölünür; kuruş farkı son taksite eklenir.'
          }}
        </p>
      </div>

      <div class="grid grid-cols-2 gap-3">
        <label class="block">
          <span class="field-label">Taksit sayısı</span>
          <input
            v-model.number="form.count"
            type="number"
            inputmode="numeric"
            min="1"
            :max="MAX_INSTALLMENTS"
            class="field tabular"
          />
        </label>
        <label class="block">
          <span class="field-label">Ödeme günü</span>
          <input
            v-model.number="form.paymentDay"
            type="number"
            inputmode="numeric"
            min="1"
            max="31"
            class="field tabular"
            @input="paymentDayTouched = true"
          />
        </label>
      </div>

      <label class="block">
        <span class="field-label">İlk ödeme tarihi</span>
        <input v-model="form.firstDueDate" type="date" class="field" />
      </label>

      <label class="flex items-center justify-between gap-3">
        <span>
          <span class="block text-sm font-medium">Hafta sonunu pazartesiye kaydır</span>
          <span class="block text-xs text-slate-500 dark:text-slate-400"
            >Ödeme günü cumartesi/pazar ise</span
          >
        </span>
        <input v-model="form.shiftWeekend" type="checkbox" class="size-5 accent-brand-600" />
      </label>

      <label v-if="!isEdit" class="block">
        <span class="field-label">Daha önce ödenmiş taksit sayısı</span>
        <input
          v-model.number="form.paidCount"
          type="number"
          inputmode="numeric"
          min="0"
          :max="form.count ?? undefined"
          class="field tabular"
        />
        <span class="mt-1 block text-xs text-slate-500 dark:text-slate-400"
          >Devam eden bir borcu ekliyorsan ilk taksitler ödendi olarak işaretlenir.</span
        >
      </label>
    </section>

    <section class="card space-y-4">
      <label class="block">
        <span class="field-label"
          >Çekilen ana para <span class="text-slate-400">(isteğe bağlı)</span></span
        >
        <MoneyInput v-model="form.principal" />
        <span class="mt-1 block text-xs text-slate-500 dark:text-slate-400"
          >Girersen toplam faiz/fark hesaplanır.</span
        >
      </label>
      <label class="block">
        <span class="field-label">Not <span class="text-slate-400">(isteğe bağlı)</span></span>
        <textarea v-model="form.notes" rows="2" maxlength="1000" class="field" />
      </label>
    </section>

    <section class="card space-y-3" aria-live="polite">
      <h2 class="section-title !px-0">Ödeme planı</h2>
      <p v-if="'error' in preview" class="text-sm text-slate-500 dark:text-slate-400">
        {{ preview.error }}
      </p>
      <template v-else>
        <dl class="grid grid-cols-2 gap-3 text-sm">
          <div>
            <dt class="text-slate-500 dark:text-slate-400">Toplam geri ödeme</dt>
            <dd class="font-semibold"><MoneyText :kurus="planTotal" /></dd>
          </div>
          <div>
            <dt class="text-slate-500 dark:text-slate-400">
              {{ single ? 'Ödeme tarihi' : 'Son taksit' }}
            </dt>
            <dd class="font-semibold">{{ formatTRDate(preview.plan.at(-1)!.dueDate) }}</dd>
          </div>
          <div v-if="interest !== null">
            <dt class="text-slate-500 dark:text-slate-400">Faiz / fark</dt>
            <dd class="font-semibold"><MoneyText :kurus="interest" /></dd>
          </div>
        </dl>
        <ol v-if="!single" class="divide-y divide-slate-100 text-sm dark:divide-ink-800">
          <li
            v-for="inst in preview.plan.length > 6
              ? [...preview.plan.slice(0, 3), ...preview.plan.slice(-2)]
              : preview.plan"
            :key="inst.seq"
            class="flex justify-between py-2"
            :class="inst.paidAt ? 'text-slate-400 line-through' : ''"
          >
            <span>{{ inst.seq }}. {{ formatTRDate(inst.dueDate) }}</span>
            <MoneyText :kurus="inst.amount" />
          </li>
        </ol>
        <p v-if="preview.plan.length > 6" class="text-xs text-slate-500">
          … toplam {{ preview.plan.length }} taksit
        </p>
        <p
          v-if="isEdit && scheduleChanged"
          class="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-950/40 dark:text-amber-300"
        >
          Plan yeniden oluşturulacak. Ödendi işaretleri sıra numarasına göre korunur; taksitlerde
          elle yaptığın tutar/tarih değişiklikleri sıfırlanır.
        </p>
      </template>
    </section>

    <button type="submit" class="btn-primary" :disabled="saving || !plan">
      {{ saving ? 'Kaydediliyor…' : isEdit ? 'Değişiklikleri kaydet' : 'Borcu ekle' }}
    </button>
  </form>
</template>
