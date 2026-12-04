<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  Cpu,
  Zap,
  Plus,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  SlidersHorizontal,
  ArrowUpRight,
  Clock,
  X
} from 'lucide-vue-next'
import { useSmartSipStore } from '~/composables/useSmartSipStore'
import { MONTHS_ABBR } from '~/utils/weatherService'
import { ALL_MONTHS, type MachineryCategory, type MachineryLoad } from '~/utils/machineryEngine'
import SmartBarChart from '~/components/charts/SmartBarChart.vue'

const store = useSmartSipStore()

const showAddForm = ref(false)
const expandedMachineId = ref<string | null>(null)

const newLoad = ref({
  name: '',
  category: 'Post-Harvest' as MachineryCategory,
  powerKw: 1.5,
  hoursPerDay: 4,
  quantity: 1,
  description: '',
  activeMonths: [...ALL_MONTHS]
})

const categories: MachineryCategory[] = [
  'Post-Harvest',
  'Cold Chain',
  'Field Machinery',
  'Mobility / EV',
  'Custom Load'
]

const analysis = computed(() => store.machineryAnalysis.value)
const energy = computed(() => store.energyBalance.value)
const sizing = computed(() => store.pumpPvSizing.value)

const portfolioChartData = computed(() => ({
  labels: analysis.value.monthlyPortfolio.map(r => r.monthAbbr),
  datasets: [
    {
      label: 'Used for Pumping (kWh)',
      data: analysis.value.monthlyPortfolio.map(r => r.pumpKwh),
      backgroundColor: 'rgba(46, 168, 223, 0.85)',
      borderRadius: 3
    },
    {
      label: 'Used by Farm Machines (kWh)',
      data: analysis.value.monthlyPortfolio.map(r => r.machinerySuppliedKwh),
      backgroundColor: 'rgba(236, 180, 28, 0.92)',
      borderRadius: 3
    },
    {
      label: 'Still Left Over (kWh)',
      data: analysis.value.monthlyPortfolio.map(r => r.unusedSurplusKwh),
      backgroundColor: 'rgba(91, 140, 81, 0.5)',
      borderRadius: 3
    },
    {
      label: 'Extra Power Needed (kWh)',
      data: analysis.value.monthlyPortfolio.map(r => r.energyDeficitKwh),
      backgroundColor: 'rgba(157, 107, 52, 0.88)',
      borderRadius: 3
    }
  ]
}))

function toggleMonthOnMachine(machine: MachineryLoad, month: number) {
  const set = new Set(machine.activeMonths)
  if (set.has(month)) {
    if (set.size > 1) set.delete(month)
  } else {
    set.add(month)
  }
  store.updateMachine(machine.id, { activeMonths: Array.from(set).sort((a, b) => a - b) })
}

function toggleNewLoadMonth(month: number) {
  const idx = newLoad.value.activeMonths.indexOf(month)
  if (idx >= 0) {
    if (newLoad.value.activeMonths.length > 1) newLoad.value.activeMonths.splice(idx, 1)
  } else {
    newLoad.value.activeMonths.push(month)
    newLoad.value.activeMonths.sort((a, b) => a - b)
  }
}

function handleAddCustomLoad() {
  if (!newLoad.value.name.trim()) return
  store.addCustomMachine({
    name: newLoad.value.name,
    category: newLoad.value.category,
    powerKw: Number(newLoad.value.powerKw) || 1.0,
    hoursPerDay: Number(newLoad.value.hoursPerDay) || 4,
    quantity: Number(newLoad.value.quantity) || 1,
    activeMonths: [...newLoad.value.activeMonths],
    description: newLoad.value.description
  })
  newLoad.value = {
    name: '',
    category: 'Post-Harvest',
    powerKw: 1.5,
    hoursPerDay: 4,
    quantity: 1,
    description: '',
    activeMonths: [...ALL_MONTHS]
  }
  showAddForm.value = false
}

function applyUpsizeRecommendation() {
  store.pvParams.value.customPvKwOverride = analysis.value.recommendedTotalPvKw
  store.persistToStorage()
}
</script>

<template>
  <div class="space-y-6">
    <!-- Mode Notice when user started in Pump-Only Mode -->
    <div
      v-if="store.dssMode.value === 'pump_only'"
      class="bg-[#FEF8DB] border border-[#FDD062] p-4 flex flex-wrap items-center justify-between gap-3"
    >
      <div class="flex items-center gap-3">
        <Sparkles class="w-5 h-5 text-[#9D6B34] shrink-0" />
        <div class="text-xs sm:text-sm text-[#31512A]">
          <strong>Use Your Extra Solar Power:</strong> Your
          <strong>{{ sizing.actualPvKw }} kWp</strong> panels make
          <strong>{{ Math.round(energy.annualSurplusKwh).toLocaleString() }} kWh/year</strong> of extra electricity when not pumping.
          Test which farm machines can run on it below!
        </div>
      </div>
      <button
        type="button"
        class="sip-btn-primary px-4 py-2 text-xs"
        @click="store.dssMode.value = 'pump_plus_tech'; store.persistToStorage()"
      >
        Switch to Pump + Machines Mode
      </button>
    </div>

    <!-- Surplus Portfolio KPI Cards -->
    <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
      <div class="sip-card p-4 border-t-4 border-t-[#5B8C51]">
        <div class="flex items-center justify-between text-xs font-medium text-[#777777]">
          <span>Extra Solar Power Available</span>
          <Zap class="w-4 h-4 text-[#5B8C51]" />
        </div>
        <div class="mt-2 font-serif text-2xl text-[#31512A]">
          {{ Math.round(energy.annualSurplusKwh).toLocaleString() }} <span class="font-sans text-xs text-[#777777]">kWh/yr</span>
        </div>
        <div class="mt-1 text-xs text-[#777777]">
          Avg {{ energy.dailyAvgSurplusKwh }} kWh/day • Midday peak: {{ energy.peakOutputPowerKw }} kW
        </div>
      </div>

      <div class="sip-card p-4 border-t-4 border-t-[#FDD062]">
        <div class="flex items-center justify-between text-xs font-medium text-[#777777]">
          <span>Selected Machines Power</span>
          <Cpu class="w-4 h-4 text-[#9D6B34]" />
        </div>
        <div class="mt-2 font-serif text-2xl text-[#31512A]">
          {{ analysis.totalSelectedPeakKw }} <span class="font-sans text-xs text-[#777777]">kW total</span>
        </div>
        <div class="mt-1 text-xs text-[#777777]">
          {{ analysis.selectedEvaluations.length }} selected • Needs {{ Math.round(analysis.annualMachineryDemandKwh).toLocaleString() }} kWh/yr
        </div>
      </div>

      <div class="sip-card p-4 border-t-4 border-t-[#31512A]">
        <div class="flex items-center justify-between text-xs font-medium text-[#777777]">
          <span>Extra Power Used</span>
          <Sparkles class="w-4 h-4 text-[#5B8C51]" />
        </div>
        <div class="mt-2 font-serif text-2xl text-[#5B8C51]">
          {{ analysis.surplusUtilizationPct }}%
        </div>
        <div class="mt-1 text-xs text-[#777777]">
          Powered by solar: {{ Math.round(analysis.annualMachinerySuppliedKwh).toLocaleString() }} kWh/yr
        </div>
      </div>

      <div class="sip-card p-4 border-t-4 border-t-[#9D6B34]">
        <div class="flex items-center justify-between text-xs font-medium text-[#777777]">
          <span>Can They Run Together?</span>
          <AlertTriangle
            v-if="analysis.peakPowerStatus === 'insufficient'"
            class="w-4 h-4 text-[#9D6B34]"
          />
          <CheckCircle2 v-else class="w-4 h-4 text-[#5B8C51]" />
        </div>
        <div
          class="mt-2 font-serif text-xl"
          :class="
            analysis.peakPowerStatus === 'ok'
              ? 'text-[#31512A]'
              : analysis.peakPowerStatus === 'sequential'
                ? 'text-[#9D6B34]'
                : 'text-[#7D501E]'
          "
        >
          {{
            analysis.peakPowerStatus === 'ok'
              ? 'Yes, Run Together'
              : analysis.peakPowerStatus === 'sequential'
                ? 'Run One at a Time'
                : 'Needs Larger Solar'
          }}
        </div>
        <div class="mt-1 text-xs text-[#777777]">
          Solar: {{ sizing.actualPvKw }} kWp • Controller: {{ sizing.inverterRatingKw }} kW
        </div>
      </div>
    </div>

    <!-- DSS Decision Banner + Optional One-Click PV Upsize -->
    <div
      class="p-4 sm:p-5 border flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      :class="
        analysis.peakPowerStatus === 'insufficient' || analysis.annualDeficitKwh > 100
          ? 'bg-[#FEF8DB] border-[#ECB41C] text-[#31512A]'
          : analysis.peakPowerStatus === 'sequential'
            ? 'bg-[#F0EFEB] border-[#9D6B34] text-[#31512A]'
            : 'bg-[#F3F7F2] border-[#5B8C51] text-[#31512A]'
      "
    >
      <div class="space-y-1">
        <div class="text-[11px] font-bold uppercase tracking-wider text-[#5B8C51]">Recommendation</div>
        <p class="text-sm font-medium leading-relaxed text-[#31512A]">{{ analysis.summaryNote }}</p>
      </div>
      <div v-if="analysis.recommendedExtraPvKw > 0 && analysis.selectedEvaluations.length > 0" class="shrink-0">
        <button
          type="button"
          class="sip-btn-primary px-5 py-2.5 text-xs"
          @click="applyUpsizeRecommendation"
        >
          <span>Increase Solar to {{ analysis.recommendedTotalPvKw }} kWp (+{{ analysis.recommendedExtraPvKw }} kWp)</span>
          <ArrowUpRight class="w-4 h-4" />
        </button>
      </div>
    </div>

    <!-- Machinery Catalog Header + Add Custom Load Button -->
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h3 class="font-serif text-lg sm:text-xl text-[#31512A]">Farm Machines &amp; Extra Loads</h3>
        <p class="text-xs text-[#777777]">
          Tick the machines you want, choose a power size (kW), adjust daily hours or months, or add any custom machine.
        </p>
      </div>
      <button
        type="button"
        class="sip-btn-primary px-5 py-2.5 text-xs sm:text-sm"
        @click="showAddForm = !showAddForm"
      >
        <Plus v-if="!showAddForm" class="w-4 h-4" />
        <X v-else class="w-4 h-4" />
        <span>{{ showAddForm ? 'Close Form' : 'Add New Machine' }}</span>
      </button>
    </div>

    <!-- Add Custom Load Form -->
    <form
      v-if="showAddForm"
      class="bg-white border-2 border-[#5B8C51] p-5 shadow-md space-y-4"
      @submit.prevent="handleAddCustomLoad"
    >
      <h4 class="font-serif text-base text-[#31512A]">Add Your Own Farm Machine or Load</h4>
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div class="sm:col-span-2">
          <label class="block text-xs font-medium text-[#54595F] mb-1">Machine Name *</label>
          <input
            v-model="newLoad.name"
            type="text"
            required
            placeholder="e.g. Rice Husker, Milk Chiller, Chaff Cutter"
            class="w-full rounded-lg border border-[#E2DFD5] px-3 py-2 text-sm text-[#31512A]"
          />
        </div>
        <div>
          <label class="block text-xs font-medium text-[#54595F] mb-1">Type</label>
          <select
            v-model="newLoad.category"
            class="w-full rounded-lg border border-[#E2DFD5] bg-white px-3 py-2 text-sm text-[#31512A]"
          >
            <option v-for="c in categories" :key="c" :value="c">{{ c }}</option>
          </select>
        </div>
        <div>
          <label class="block text-xs font-medium text-[#54595F] mb-1">Power Needed (kW)</label>
          <input
            v-model.number="newLoad.powerKw"
            type="number"
            inputmode="decimal"
            step="any"
            min="0.05"
            class="w-full rounded-lg border border-[#E2DFD5] px-3 py-2 text-sm font-semibold text-[#31512A]"
          />
        </div>
        <div>
          <label class="block text-xs font-medium text-[#54595F] mb-1">Hours / Day</label>
          <input
            v-model.number="newLoad.hoursPerDay"
            type="number"
            inputmode="decimal"
            step="any"
            min="0.25"
            max="24"
            class="w-full rounded-lg border border-[#E2DFD5] px-3 py-2 text-sm font-semibold text-[#31512A]"
          />
        </div>
      </div>

      <div>
        <div class="text-xs font-medium text-[#54595F] mb-1.5">Months Used:</div>
        <div class="flex flex-wrap gap-1.5">
          <button
            v-for="(abbr, idx) in MONTHS_ABBR"
            :key="abbr"
            type="button"
            class="px-2.5 py-1 rounded-full text-xs font-medium border transition"
            :class="
              newLoad.activeMonths.includes(idx + 1)
                ? 'bg-[#31512A] text-white border-[#31512A]'
                : 'bg-[#F7F7F7] text-[#777777] border-[#E2DFD5]'
            "
            @click="toggleNewLoadMonth(idx + 1)"
          >
            {{ abbr }}
          </button>
        </div>
      </div>

      <div class="flex justify-end gap-2">
        <button
          type="button"
          class="rounded-full border border-[#E2DFD5] px-4 py-2 text-xs font-medium text-[#54595F] hover:bg-[#F7F7F7]"
          @click="showAddForm = false"
        >
          Cancel
        </button>
        <button type="submit" class="sip-btn-primary px-5 py-2 text-xs">
          Add Machine
        </button>
      </div>
    </form>

    <!-- Machinery Cards Grid -->
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <div
        v-for="ev in analysis.evaluations"
        :key="ev.machine.id"
        class="bg-white border-2 transition-all p-5 shadow-sm flex flex-col justify-between gap-4"
        :class="
          ev.machine.selected
            ? 'border-[#5B8C51] shadow-[0_6px_20px_rgba(49,81,42,0.09)]'
            : 'border-[#E2DFD5] hover:border-[#5B8C51]/60'
        "
      >
        <!-- Header Row -->
        <div class="space-y-3">
          <div class="flex items-start justify-between gap-3">
            <div class="flex items-start gap-3">
              <button
                type="button"
                class="mt-0.5 w-6 h-6 rounded-full border-2 flex items-center justify-center transition shrink-0"
                :class="
                  ev.machine.selected
                    ? 'bg-[#31512A] border-[#31512A] text-[#FDD062]'
                    : 'bg-white border-[#E2DFD5] text-transparent hover:border-[#5B8C51]'
                "
                @click="store.toggleMachine(ev.machine.id)"
              >
                <CheckCircle2 class="w-4 h-4" />
              </button>
              <div>
                <div class="flex flex-wrap items-center gap-2">
                  <h4 class="font-serif text-base text-[#31512A]">{{ ev.machine.name }}</h4>
                  <span class="bg-[#F0EFEB] text-[#54595F] border border-[#E2DFD5] px-2 py-0.5 text-[10px] font-medium">
                    {{ ev.machine.category }}
                  </span>
                </div>
                <p class="text-xs text-[#777777] mt-0.5">{{ ev.machine.description }}</p>
              </div>
            </div>

            <div class="flex items-center gap-1.5 shrink-0">
              <span
                class="rounded-full px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap"
                :class="
                  ev.status === 'optimal'
                    ? 'bg-[#F3F7F2] text-[#31512A] border border-[#5B8C51]'
                    : ev.status === 'time_share'
                      ? 'bg-[#FEF8DB] text-[#7D501E] border border-[#FDD062]'
                      : 'bg-[#F0EFEB] text-[#9D6B34] border border-[#9D6B34]'
                "
              >
                {{ ev.statusLabel }}
              </span>
              <button
                v-if="ev.machine.isCustom"
                type="button"
                class="p-1.5 rounded-lg text-[#ADADAD] hover:text-[#9D6B34] hover:bg-[#FEF8DB] transition"
                title="Remove custom machine"
                @click="store.removeCustomMachine(ev.machine.id)"
              >
                <Trash2 class="w-4 h-4" />
              </button>
            </div>
          </div>

          <!-- Multiple Power Consumption Presets -->
          <div>
            <div class="text-[11px] font-medium text-[#777777] mb-1.5">Power Size Options (kW):</div>
            <div class="flex flex-wrap gap-1.5">
              <button
                v-for="preset in ev.machine.powerPresets"
                :key="preset.label"
                type="button"
                class="rounded-full px-3 py-1 text-xs font-medium border transition"
                :class="
                  ev.machine.powerKw === preset.powerKw
                    ? 'bg-[#31512A] text-[#FDD062] border-[#31512A]'
                    : 'bg-[#F7F7F7] text-[#54595F] border-[#E2DFD5] hover:border-[#5B8C51]'
                "
                @click="store.updateMachine(ev.machine.id, { powerKw: preset.powerKw })"
              >
                {{ preset.label }}
              </button>
            </div>
          </div>

          <!-- Quick Numeric Controls -->
          <div class="grid grid-cols-3 gap-2.5 bg-[#F0EFEB] p-3 border border-[#E2DFD5]">
            <div>
              <label class="block text-[10px] font-medium text-[#54595F] mb-1">Custom Power (kW)</label>
              <input
                type="number"
                inputmode="decimal"
                step="any"
                :value="ev.machine.powerKw"
                class="w-full rounded border border-[#E2DFD5] bg-white px-2.5 py-1 text-xs font-bold text-[#31512A]"
                @input="store.updateMachine(ev.machine.id, { powerKw: Math.max(0.05, Number(($event.target as HTMLInputElement).value) || 0.1) })"
              />
            </div>
            <div>
              <label class="block text-[10px] font-medium text-[#54595F] mb-1">How Many Units</label>
              <input
                type="number"
                step="1"
                min="1"
                :value="ev.machine.quantity"
                class="w-full rounded border border-[#E2DFD5] bg-white px-2.5 py-1 text-xs font-bold text-[#31512A]"
                @input="store.updateMachine(ev.machine.id, { quantity: Math.max(1, Number(($event.target as HTMLInputElement).value) || 1) })"
              />
            </div>
            <div>
              <label class="block text-[10px] font-medium text-[#54595F] mb-1">Hours / Day</label>
              <input
                type="number"
                inputmode="decimal"
                step="any"
                :value="ev.machine.hoursPerDay"
                class="w-full rounded border border-[#E2DFD5] bg-white px-2.5 py-1 text-xs font-bold text-[#31512A]"
                @input="store.updateMachine(ev.machine.id, { hoursPerDay: Math.max(0.25, Number(($event.target as HTMLInputElement).value) || 0.5) })"
              />
            </div>
          </div>

          <!-- Collapsible Active Months Picker -->
          <div>
            <button
              type="button"
              class="inline-flex items-center gap-1 text-[11px] font-semibold text-[#5B8C51] hover:text-[#31512A]"
              @click="expandedMachineId = expandedMachineId === ev.machine.id ? null : ev.machine.id"
            >
              <SlidersHorizontal class="w-3 h-3" />
              <span>
                Used in: {{ ev.machine.activeMonths.length === 12 ? 'All Year' : ev.machine.activeMonths.map(m => MONTHS_ABBR[m - 1]).join(', ') }}
              </span>
            </button>

            <div v-if="expandedMachineId === ev.machine.id" class="mt-2 flex flex-wrap gap-1">
              <button
                v-for="(abbr, idx) in MONTHS_ABBR"
                :key="abbr"
                type="button"
                class="px-2 py-0.5 rounded-full text-[11px] font-medium border transition"
                :class="
                  ev.machine.activeMonths.includes(idx + 1)
                    ? 'bg-[#31512A] text-white border-[#31512A]'
                    : 'bg-white text-[#777777] border-[#E2DFD5]'
                "
                @click="toggleMonthOnMachine(ev.machine, idx + 1)"
              >
                {{ abbr }}
              </button>
            </div>
          </div>
        </div>

        <!-- Bottom Readout -->
        <div class="pt-3 border-t border-[#F0EFEB] space-y-2">
          <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span class="font-medium text-[#54595F]">
              Needs: <strong class="text-[#31512A]">{{ ev.totalPowerKw }} kW</strong> ({{ ev.dailyEnergyNeedKwh }} kWh/day)
            </span>
            <span class="inline-flex items-center gap-1 font-semibold text-[#5B8C51]">
              <Clock class="w-3.5 h-3.5" />
              Up to {{ ev.maxAchievableHoursPerDay }} hrs/day free ({{ ev.surplusCoveragePct }}% covered)
            </span>
          </div>
          <p class="text-[11px] text-[#777777] leading-relaxed">{{ ev.recommendation }}</p>
        </div>
      </div>
    </div>

    <!-- Monthly Surplus Energy Utilization Chart -->
    <div class="sip-card p-5 space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 class="font-serif text-lg text-[#31512A]">Monthly Power Breakdown: Pumping vs. Farm Machines</h3>
          <p class="text-xs text-[#777777]">
            Shows how your solar electricity is shared between pumping water and running your selected farm machines each month.
          </p>
        </div>
        <div class="text-xs text-[#54595F]">
          Still Free: <strong class="text-[#5B8C51]">{{ Math.round(analysis.annualUnusedSurplusKwh).toLocaleString() }} kWh/yr</strong>
          <span v-if="analysis.annualDeficitKwh > 0" class="ml-2 text-[#9D6B34] font-bold">
            Shortfall: {{ Math.round(analysis.annualDeficitKwh).toLocaleString() }} kWh/yr
          </span>
        </div>
      </div>

      <ClientOnly>
        <SmartBarChart :chart-data="portfolioChartData" :stacked="true" y-axis-title="Electricity (kWh / month)" />
      </ClientOnly>
    </div>
  </div>
</template>
