<script setup lang="ts">
import { computed } from 'vue'
import { formatTRY, type Kurus } from '@/domain/money'
import { useUiStore } from '@/stores/ui'

const props = defineProps<{ kurus: Kurus }>()
const ui = useUiStore()
const text = computed(() => formatTRY(props.kurus, { hidden: ui.hideAmounts }))
</script>

<template>
  <span class="tabular whitespace-nowrap">{{ text }}</span>
</template>
