<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  Droplets,
  CloudRain,
  Calendar,
  SlidersHorizontal,
  RefreshCw,
  Sprout,
  CheckCircle2,
  RotateCcw,
  ThermometerSun
} from 'lucide-vue-next'
import { useSmartSipStore } from '~/composables/useSmartSipStore'
import {
  IRRIGATION_EFFICIENCIES,
  SOIL_TAW_MM_PER_M,
  type IrrigationMethodKey,
  type SoilTypeKey
} from '~/utils/irrigationEngine'
import SmartBarChart from '~/components/charts/SmartBarChart.vue'

const store = useSmartSipStore()

const showTweakPanel = ref(false)
const chartView = ref<'monthly_mm' | 'monthly_m3' | 'events'>('monthly_mm')
const selectedCropFilter = ref<string>('all')

const irrigationMethods = Object.keys(IRRIGATION_EFFICIENCIES) as IrrigationMethodKey[]
const soilTypes = Object.keys(SOIL_TAW_MM_PER_M) as SoilTypeKey[]
const weatherYears = [2024, 2023, 2022, 2021]

const schedule = computed(() => store.irrigationSchedule.value)
const flowRateM3Hr = computed(() => Math.max(0.5, store.pumpPvSizing.value.flowRateM3Hr))

const filteredEvents = computed(() => {
  const all = schedule.value.allEvents
  if (selectedCropFilter.value === 'all') return all
  return all.filter(e => e.cropName === selectedCropFilter.value)
})

// Chart 1: Monthly Crop Water Need vs Rainfall vs Irrigation Needed (mm)
const monthlyMmChartData = computed(() => {
  const rows = schedule.value.monthlySummary
  return {
    labels: rows.map(r => r.monthAbbr),
    datasets: [
      {
        label: 'Crop Water Need (mm)',
        data: rows.map(r => r.etcMm),
        backgroundColor: 'rgba(91, 140, 81, 0.88)',
        borderRadius: 3
      },
      {
        label: 'Useful Rainfall (mm)',
        data: rows.map(r => r.peMm),
        backgroundColor: 'rgba(46, 168, 223, 0.82)',
        borderRadius: 3
      },
      {
        label: 'Irrigation Needed (mm)',
        data: rows.map(r => r.girMm),
        backgroundColor: 'rgba(236, 180, 28, 0.92)',
        borderRadius: 3
      }
    ]
  }
})

// Chart 2: Monthly Irrigation Water Volume (m3)
const monthlyM3ChartData = computed(() => {
  const rows = schedule.value.monthlySummary
  return {
    labels: rows.map(r => r.monthAbbr),
    datasets: [
      {
        label: 'Water to Pump (m³)',
        data: rows.map(r => r.waterM3),
        backgroundColor: 'rgba(49, 81, 42, 0.9)',
        borderRadius: 3
      }
    ]
  }
})

// Chart 3: Event-based Schedule ("When to water & How much")
const eventsChartData = computed(() => {
  const evs = filteredEvents.value
  return {
    labels: evs.map(e => `${e.dateLabel} (${e.cropName})`),
    datasets: [
      {
        label: 'Water to Apply (mm)',
        data: evs.map(e => e.grossDepthMm),
        backgroundColor: 'rgba(49, 81, 42, 0.9)',
        borderRadius: 3
      },
      {
        label: 'Water Used by Crop (mm)',
        data: evs.map(e => e.netDepthMm),
        backgroundColor: 'rgba(91, 140, 81, 0.85)',
        borderRadius: 3
      }
    ]
  }
})

function toggleCropInTab(cropName: string) {
  const list = store.profile.value.selectedCrops
  const idx = list.indexOf(cropName)
  if (idx >= 0) {
    if (list.length > 1) list.splice(idx, 1)
  } else {
    list.push(cropName)
  }
  if (selectedCropFilter.value !== 'all' && !list.includes(selectedCropFilter.value)) {
    selectedCropFilter.value = 'all'
  }
  store.persistToStorage()
}

function handleYearChange() {
  store.persistToStorage()
  store.refreshWeather()
}

function formatPumpHours(volM3: number): string {
  const hrs = volM3 / flowRateM3Hr.value
  return `${Math.round(hrs * 10) / 10} hr`
}
</script>

<template>
  <div class="space-y-6">
    <!-- Weather Source & Quick Status Banner -->
    <div class="sip-card p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-3.5">
        <div class="sip-icon-badge w-11 h-11 shrink-0">
          <ThermometerSun class="w-5 h-5" />
        </div>
        <div>
          <div class="flex flex-wrap items-center gap-2">
            <h2 class="font-serif text-base sm:text-lg text-[#31512A]">Crop Water Needs &amp; Watering Schedule</h2>
            <span
              class="rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
              :class="
                store.effectiveWeather.value.isLiveData
                  ? 'bg-[#F3F7F2] text-[#31512A] border border-[#5B8C51]'
                  : 'bg-[#FEF8DB] text-[#7D501E] border border-[#FDD062]'
              "
            >
              {{ store.effectiveWeather.value.isLiveData ? 'Live Local Weather Data' : 'Standard Bangladesh Weather' }}
            </span>
          </div>
          <p class="text-xs text-[#777777] mt-0.5">
            {{ store.profile.value.district }} • Field Size:
            <strong class="text-[#31512A]">{{ store.profile.value.fieldSize }} {{ store.profile.value.fieldUnit }}</strong>
            ({{ schedule.fieldAcres }} acres / {{ schedule.fieldHectares }} ha)
          </p>
        </div>
      </div>

      <div class="flex items-center gap-2">
        <button
          type="button"
          class="inline-flex items-center gap-1.5 rounded-full border border-[#E2DFD5] bg-[#F7F7F7] hover:border-[#5B8C51] px-3.5 py-2 text-xs font-medium text-[#31512A] transition"
          :disabled="store.weatherLoading.value"
          @click="store.refreshWeather()"
        >
          <RefreshCw class="w-3.5 h-3.5 text-[#5B8C51]" :class="{ 'animate-spin': store.weatherLoading.value }" />
          <span>{{ store.weatherLoading.value ? 'Updating...' : 'Refresh Weather' }}</span>
        </button>
        <button
          type="button"
          class="inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-medium transition"
          :class="
            showTweakPanel
              ? 'border-[#31512A] bg-[#31512A] text-white'
              : 'border-[#5B8C51] bg-white text-[#31512A] hover:bg-[#F3F7F2]'
          "
          @click="showTweakPanel = !showTweakPanel"
        >
          <SlidersHorizontal class="w-3.5 h-3.5" />
          <span>{{ showTweakPanel ? 'Hide Settings' : 'Adjust Settings' }}</span>
        </button>
      </div>
    </div>

    <!-- KPI Cards -->
    <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
      <div class="sip-card p-4 border-t-4 border-t-[#5B8C51]">
        <div class="flex items-center justify-between text-xs font-medium text-[#777777]">
          <span>Yearly Water Depth</span>
          <Droplets class="w-4 h-4 text-[#2EA8DF]" />
        </div>
        <div class="mt-2 font-serif text-2xl text-[#31512A]">
          {{ schedule.totalAnnualGirMm.toLocaleString() }} <span class="font-sans text-xs font-medium text-[#777777]">mm</span>
        </div>
        <div class="mt-1 text-xs text-[#777777]">
          Watering efficiency: {{ Math.round(schedule.efficiency * 100) }}%
        </div>
      </div>

      <div class="sip-card p-4 border-t-4 border-t-[#2EA8DF]">
        <div class="flex items-center justify-between text-xs font-medium text-[#777777]">
          <span>Total Water Needed</span>
          <CloudRain class="w-4 h-4 text-[#5B8C51]" />
        </div>
        <div class="mt-2 font-serif text-2xl text-[#31512A]">
          {{ schedule.totalAnnualWaterM3.toLocaleString() }} <span class="font-sans text-xs font-medium text-[#777777]">m³</span>
        </div>
        <div class="mt-1 text-xs text-[#777777]">
          {{ (schedule.totalAnnualWaterM3 / 1000).toFixed(2) }} Million Liters per year
        </div>
      </div>

      <div class="sip-card p-4 border-t-4 border-t-[#FDD062]">
        <div class="flex items-center justify-between text-xs font-medium text-[#777777]">
          <span>Busiest Day Water Need</span>
          <ThermometerSun class="w-4 h-4 text-[#ECB41C]" />
        </div>
        <div class="mt-2 font-serif text-2xl text-[#9D6B34]">
          {{ schedule.peakDailyWaterM3 }} <span class="font-sans text-xs font-medium text-[#777777]">m³/day</span>
        </div>
        <div class="mt-1 text-xs text-[#777777]">
          Highest in <strong class="text-[#31512A]">{{ schedule.peakMonth }}</strong>
        </div>
      </div>

      <div class="sip-card p-4 border-t-4 border-t-[#31512A]">
        <div class="flex items-center justify-between text-xs font-medium text-[#777777]">
          <span>Total Waterings</span>
          <Calendar class="w-4 h-4 text-[#31512A]" />
        </div>
        <div class="mt-2 font-serif text-2xl text-[#31512A]">
          {{ schedule.allEvents.length }} <span class="font-sans text-xs font-medium text-[#777777]">times</span>
        </div>
        <div class="mt-1 text-xs text-[#777777]">
          For {{ schedule.cropResults.length }} crop{{ schedule.cropResults.length > 1 ? 's' : '' }} ({{ schedule.soilType }} soil)
        </div>
      </div>
    </div>

    <!-- Collapsible Parameter Tweaking Panel (at user's discretion) -->
    <div v-if="showTweakPanel" class="bg-[#F0EFEB] border border-[#E2DFD5] p-5 space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-2 text-sm font-semibold text-[#31512A]">
          <SlidersHorizontal class="w-4 h-4 text-[#5B8C51]" />
          <span>Adjust Watering &amp; Field Settings (Optional)</span>
        </div>
        <button
          type="button"
          class="inline-flex items-center gap-1 text-xs font-medium text-[#777777] hover:text-[#31512A]"
          @click="store.resetAllParameters()"
        >
          <RotateCcw class="w-3.5 h-3.5" /> Reset Defaults
        </button>
      </div>

      <!-- Active Crop Selector Chips -->
      <div>
        <div class="text-xs font-medium text-[#54595F] mb-2">Your Crops:</div>
        <div class="flex flex-wrap gap-1.5">
          <button
            v-for="c in store.cropDatabase"
            :key="c.id"
            type="button"
            class="inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium border transition"
            :class="
              store.profile.value.selectedCrops.includes(c.name)
                ? 'bg-[#31512A] text-white border-[#31512A]'
                : 'bg-white text-[#54595F] border-[#E2DFD5] hover:border-[#5B8C51]'
            "
            @click="toggleCropInTab(c.name)"
          >
            <CheckCircle2 v-if="store.profile.value.selectedCrops.includes(c.name)" class="w-3 h-3 text-[#FDD062]" />
            <span>{{ c.name }}</span>
          </button>
        </div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div>
          <label class="block text-xs font-medium text-[#54595F] mb-1">Watering Method</label>
          <select
            v-model="store.irrigationParams.value.irrigationMethod"
            class="w-full rounded-lg border border-[#E2DFD5] bg-white px-3 py-2 text-xs font-medium text-[#31512A]"
            @change="store.irrigationParams.value.customEfficiency = null; store.persistToStorage()"
          >
            <option v-for="m in irrigationMethods" :key="m" :value="m">
              {{ m }} ({{ Math.round(IRRIGATION_EFFICIENCIES[m] * 100) }}%)
            </option>
          </select>
        </div>

        <div>
          <label class="block text-xs font-medium text-[#54595F] mb-1">
            Watering Efficiency: <strong class="text-[#31512A]">{{ Math.round(schedule.efficiency * 100) }}%</strong>
          </label>
          <input
            type="range"
            min="45"
            max="95"
            step="1"
            :value="Math.round(schedule.efficiency * 100)"
            class="w-full accent-[#5B8C51]"
            @input="store.irrigationParams.value.customEfficiency = Number(($event.target as HTMLInputElement).value) / 100; store.persistToStorage()"
          />
          <div class="flex justify-between text-[10px] text-[#777777]">
            <span>45% Flood</span>
            <span>75% AWD</span>
            <span>95% Drip</span>
          </div>
        </div>

        <div>
          <label class="block text-xs font-medium text-[#54595F] mb-1">Soil Type</label>
          <select
            v-model="store.irrigationParams.value.soilType"
            class="w-full rounded-lg border border-[#E2DFD5] bg-white px-3 py-2 text-xs font-medium text-[#31512A]"
            @change="store.persistToStorage()"
          >
            <option v-for="s in soilTypes" :key="s" :value="s">{{ s }}</option>
          </select>
        </div>

        <div>
          <label class="block text-xs font-medium text-[#54595F] mb-1">Weather Reference Year</label>
          <select
            v-model.number="store.irrigationParams.value.weatherYear"
            class="w-full rounded-lg border border-[#E2DFD5] bg-white px-3 py-2 text-xs font-medium text-[#31512A]"
            @change="handleYearChange"
          >
            <option v-for="y in weatherYears" :key="y" :value="y">{{ y }}</option>
          </select>
        </div>

        <div>
          <label class="block text-xs font-medium text-[#54595F] mb-1">
            Planting Date Shift: <strong class="text-[#31512A]">{{ store.irrigationParams.value.plantingDayOffset >= 0 ? '+' : '' }}{{ store.irrigationParams.value.plantingDayOffset }} days</strong>
          </label>
          <input
            v-model.number="store.irrigationParams.value.plantingDayOffset"
            type="range"
            min="-30"
            max="30"
            step="5"
            class="w-full accent-[#5B8C51]"
            @change="store.persistToStorage()"
          />
        </div>

        <div>
          <label class="block text-xs font-medium text-[#54595F] mb-1">
            Paddy Water Seepage: <strong class="text-[#31512A]">{{ store.irrigationParams.value.paddyPercolationMmDay }} mm/day</strong>
          </label>
          <input
            v-model.number="store.irrigationParams.value.paddyPercolationMmDay"
            type="range"
            min="0"
            max="4"
            step="0.2"
            class="w-full accent-[#5B8C51]"
            @change="store.persistToStorage()"
          />
        </div>

        <div>
          <label class="block text-xs font-medium text-[#54595F] mb-1">
            Wind Speed: <strong class="text-[#31512A]">{{ store.irrigationParams.value.windSpeed2m }} m/s</strong>
          </label>
          <input
            v-model.number="store.irrigationParams.value.windSpeed2m"
            type="range"
            min="0.5"
            max="5"
            step="0.25"
            class="w-full accent-[#5B8C51]"
            @input="store.irrigationParams.value.useCustomFao56 = true"
            @change="store.persistToStorage()"
          />
        </div>

        <div class="flex flex-col justify-center gap-2">
          <label class="inline-flex items-center gap-2 text-xs font-medium text-[#31512A] cursor-pointer">
            <input
              v-model="store.irrigationParams.value.includeEffectiveRainfall"
              type="checkbox"
              class="rounded border-[#E2DFD5] text-[#5B8C51] focus:ring-[#5B8C51]"
              @change="store.persistToStorage()"
            />
            <span>Count Natural Rainfall</span>
          </label>
          <div class="flex items-center gap-2 text-xs">
            <span class="text-[#54595F] font-medium">Temp Adjust:</span>
            <input
              v-model.number="store.irrigationParams.value.tempOffsetC"
              type="range"
              min="-2"
              max="4"
              step="0.5"
              class="flex-1 accent-[#9D6B34]"
              @input="store.irrigationParams.value.useCustomFao56 = true"
              @change="store.persistToStorage()"
            />
            <span class="font-mono font-semibold text-[#9D6B34] w-10 text-right">
              {{ store.irrigationParams.value.tempOffsetC >= 0 ? '+' : '' }}{{ store.irrigationParams.value.tempOffsetC }}°C
            </span>
          </div>
        </div>
      </div>
    </div>

    <!-- Main Interactive Bar Chart Card -->
    <div class="sip-card p-5 space-y-4">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 class="font-serif text-lg text-[#31512A]">Monthly Water Needs &amp; Watering Schedule</h3>
          <p class="text-xs text-[#777777]">
            Compare how much water your crops need each month, how much rain helps, and how much you need to pump.
          </p>
        </div>

        <div class="inline-flex rounded-full bg-[#F0EFEB] border border-[#E2DFD5] p-1 self-start">
          <button
            type="button"
            class="px-3 py-1 rounded-full text-xs font-medium transition"
            :class="chartView === 'monthly_mm' ? 'bg-[#31512A] text-white' : 'text-[#54595F] hover:text-[#31512A]'"
            @click="chartView = 'monthly_mm'"
          >
            Monthly Water (mm)
          </button>
          <button
            type="button"
            class="px-3 py-1 rounded-full text-xs font-medium transition"
            :class="chartView === 'monthly_m3' ? 'bg-[#31512A] text-white' : 'text-[#54595F] hover:text-[#31512A]'"
            @click="chartView = 'monthly_m3'"
          >
            Monthly Volume (m³)
          </button>
          <button
            type="button"
            class="px-3 py-1 rounded-full text-xs font-medium transition"
            :class="chartView === 'events' ? 'bg-[#31512A] text-white' : 'text-[#54595F] hover:text-[#31512A]'"
            @click="chartView = 'events'"
          >
            When to Water
          </button>
        </div>
      </div>

      <ClientOnly>
        <SmartBarChart
          v-if="chartView === 'monthly_mm'"
          :chart-data="monthlyMmChartData"
          y-axis-title="Water Depth (mm / month)"
        />
        <SmartBarChart
          v-else-if="chartView === 'monthly_m3'"
          :chart-data="monthlyM3ChartData"
          y-axis-title="Water Volume (m³ / month)"
        />
        <SmartBarChart
          v-else
          :chart-data="eventsChartData"
          y-axis-title="Water per Irrigation (mm)"
        />
      </ClientOnly>
    </div>

    <!-- Per-Crop Growth Stage Summary -->
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <div
        v-for="cr in schedule.cropResults"
        :key="cr.crop.id"
        class="sip-card p-5 space-y-3"
      >
        <div class="flex items-start justify-between gap-2">
          <div class="flex items-center gap-3">
            <div class="sip-icon-badge w-10 h-10 shrink-0">
              <Sprout class="w-4 h-4" />
            </div>
            <div>
              <h4 class="font-serif text-base text-[#31512A]">
                {{ cr.crop.name }} <span class="font-sans text-xs text-[#777777]">({{ cr.crop.localName }})</span>
              </h4>
              <p class="text-xs text-[#777777]">
                Planting: <strong class="text-[#31512A]">{{ cr.plantingDateLabel }}</strong> → Harvest: <strong class="text-[#31512A]">{{ cr.harvestDateLabel }}</strong>
                ({{ cr.crop.totalDurationDays }} days)
              </p>
            </div>
          </div>
          <span class="rounded-full bg-[#F3F7F2] border border-[#C7DCC4] px-3 py-0.5 text-xs font-semibold text-[#31512A]">
            {{ cr.totalWaterM3.toLocaleString() }} m³
          </span>
        </div>

        <div class="grid grid-cols-3 gap-2 text-center bg-[#F0EFEB] border border-[#E2DFD5] p-2.5 text-xs">
          <div>
            <div class="text-[#777777]">Busiest Month</div>
            <div class="font-semibold text-[#31512A]">{{ cr.peakMonth }}</div>
          </div>
          <div>
            <div class="text-[#777777]">Total Depth</div>
            <div class="font-semibold text-[#9D6B34]">{{ cr.totalGirMm }} mm</div>
          </div>
          <div>
            <div class="text-[#777777]">Waterings</div>
            <div class="font-semibold text-[#5B8C51]">{{ cr.events.length }} times</div>
          </div>
        </div>

        <div class="overflow-x-auto">
          <table class="w-full text-xs text-left">
            <thead>
              <tr class="border-b border-[#E2DFD5] text-[#777777]">
                <th class="py-1.5 font-medium">Crop Stage</th>
                <th class="py-1.5 font-medium text-right">Duration</th>
                <th class="py-1.5 font-medium text-right">Water Depth (mm)</th>
                <th class="py-1.5 font-medium text-right">Water Volume (m³)</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-[#F0EFEB]">
              <tr v-for="st in cr.stageBreakdown" :key="st.stage">
                <td class="py-1.5 font-medium text-[#31512A]">{{ st.stage }}</td>
                <td class="py-1.5 text-right text-[#777777]">{{ st.days }} days</td>
                <td class="py-1.5 text-right font-semibold text-[#9D6B34]">{{ st.girMm }}</td>
                <td class="py-1.5 text-right font-semibold text-[#1D86B8]">{{ st.waterM3 }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <!-- Detailed Irrigation Schedule Table -->
    <div class="sip-card overflow-hidden">
      <div class="p-5 bg-[#F7F7F7] border-b border-[#E2DFD5] flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 class="font-serif text-lg text-[#31512A]">When to Water &amp; How Much</h3>
          <p class="text-xs text-[#777777]">
            Estimated pump run time is based on your pump's flow rate ({{ flowRateM3Hr }} m³/hr).
          </p>
        </div>

        <div class="flex items-center gap-2">
          <label class="text-xs font-medium text-[#54595F]">Filter Crop:</label>
          <select
            v-model="selectedCropFilter"
            class="rounded-lg border border-[#E2DFD5] bg-white px-3 py-1.5 text-xs font-medium text-[#31512A]"
          >
            <option value="all">All Crops ({{ schedule.allEvents.length }})</option>
            <option v-for="cr in schedule.cropResults" :key="cr.crop.id" :value="cr.crop.name">
              {{ cr.crop.name }} ({{ cr.events.length }})
            </option>
          </select>
        </div>
      </div>

      <div class="overflow-x-auto max-h-96 overflow-y-auto">
        <table class="w-full text-xs sm:text-sm text-left">
          <thead class="bg-[#F0EFEB] text-[#31512A] sticky top-0 z-10 border-b border-[#E2DFD5]">
            <tr>
              <th class="px-4 py-3 font-semibold">#</th>
              <th class="px-4 py-3 font-semibold">Date to Water</th>
              <th class="px-4 py-3 font-semibold">Crop</th>
              <th class="px-4 py-3 font-semibold">Crop Stage</th>
              <th class="px-4 py-3 font-semibold text-right">Water Depth (mm)</th>
              <th class="px-4 py-3 font-semibold text-right">Water Volume (m³)</th>
              <th class="px-4 py-3 font-semibold text-right">Est. Pump Time</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-[#F0EFEB]">
            <tr v-for="(ev, idx) in filteredEvents" :key="`${ev.cropName}-${ev.eventNo}-${idx}`" class="hover:bg-[#F3F7F2]/50">
              <td class="px-4 py-2.5 text-[#ADADAD] font-mono">{{ idx + 1 }}</td>
              <td class="px-4 py-2.5 font-semibold text-[#31512A] whitespace-nowrap">{{ ev.dateLabel }}</td>
              <td class="px-4 py-2.5">
                <span class="rounded-full bg-[#F3F7F2] text-[#31512A] border border-[#C7DCC4] px-2.5 py-0.5 text-xs font-medium">
                  {{ ev.cropName }}
                </span>
              </td>
              <td class="px-4 py-2.5 text-[#54595F] whitespace-nowrap">
                {{ ev.stage }} <span class="text-[#ADADAD]">(Day {{ ev.daysAfterPlanting }})</span>
              </td>
              <td class="px-4 py-2.5 text-right font-mono font-semibold text-[#9D6B34]">{{ ev.grossDepthMm }}</td>
              <td class="px-4 py-2.5 text-right font-mono font-semibold text-[#1D86B8]">{{ ev.volumeM3 }}</td>
              <td class="px-4 py-2.5 text-right font-semibold text-[#5B8C51] whitespace-nowrap">
                {{ formatPumpHours(ev.volumeM3) }}
              </td>
            </tr>
            <tr v-if="!filteredEvents.length">
              <td colspan="7" class="px-4 py-8 text-center text-[#777777]">
                Natural rainfall covers your crops' water needs under these settings — no extra pumping needed.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>
