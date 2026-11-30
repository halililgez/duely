<script setup lang="ts">
import { computed } from 'vue'
import MoneyText from '@/components/MoneyText.vue'
import type { Burndown } from '@/domain/charts'
import { formatTRMonth, formatTRMonthShort } from '@/domain/dates'
import { formatTRY } from '@/domain/money'
import { useUiStore } from '@/stores/ui'

const props = defineProps<{ data: Burndown }>()
const ui = useUiStore()

const W = 300
const H = 120
const PAD = 4

/** "Bugün" + her ay sonu; tek ay noktası olsa da en az iki nokta olur. */
const values = computed(() => [props.data.start, ...props.data.points.map((p) => p.remaining)])
const lastMonth = computed(() => props.data.points.at(-1)?.month ?? null)

const coords = computed(() => {
  const n = values.value.length
  const max = props.data.start || 1
  return values.value.map((v, i) => ({
    x: n > 1 ? (i / (n - 1)) * W : 0,
    y: PAD + (1 - v / max) * (H - 2 * PAD),
  }))
})

const line = computed(() =>
  coords.value.map((c, i) => `${i ? 'L' : 'M'}${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' '),
)
const area = computed(() => `${line.value} L${W},${H} L0,${H} Z`)

const labels = computed(() => {
  const pts = props.data.points
  if (pts.length === 0) return []
  const mid = pts[Math.floor((pts.length - 1) / 2)]!
  const out = [{ text: 'Bugün', anchor: 'start' }]
  if (pts.length >= 3) out.push({ text: formatTRMonthShort(mid.month), anchor: 'middle' })
  out.push({ text: formatTRMonthShort(pts.at(-1)!.month), anchor: 'end' })
  return out
})

const ariaLabel = computed(
  () =>
    `Kalan borç ${formatTRY(props.data.start, { hidden: ui.hideAmounts })}, ` +
    `${lastMonth.value ? formatTRMonth(lastMonth.value) : ''} borçsuz`,
)
</script>

<template>
  <section class="card space-y-3" aria-label="Borç erimesi">
    <h2 class="text-sm font-semibold text-slate-500 dark:text-slate-400">Borç erimesi</h2>

    <p v-if="data.start === 0" class="text-sm text-slate-500 dark:text-slate-400">
      Aktif borç yok.
    </p>
    <template v-else>
      <div class="flex items-baseline justify-between text-sm">
        <span class="font-semibold"><MoneyText :kurus="data.start" /></span>
        <span v-if="lastMonth" class="text-slate-500 dark:text-slate-400"
          >{{ formatTRMonth(lastMonth) }} borçsuz</span
        >
      </div>
      <svg
        :viewBox="`0 0 ${W} ${H}`"
        class="h-28 w-full overflow-visible"
        preserveAspectRatio="none"
        role="img"
        :aria-label="ariaLabel"
      >
        <path :d="area" class="fill-brand-500/15" />
        <path
          :d="line"
          class="fill-none stroke-brand-500"
          stroke-width="2"
          vector-effect="non-scaling-stroke"
          stroke-linejoin="round"
        />
      </svg>
      <div class="flex justify-between text-xs text-slate-500 dark:text-slate-400">
        <span v-for="l in labels" :key="l.text + l.anchor">{{ l.text }}</span>
      </div>
    </template>
  </section>
</template>
