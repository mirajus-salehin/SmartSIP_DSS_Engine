<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  Sun,
  Gauge,
  SlidersHorizontal,
  Layers,
  MapPin,
  ArrowRight,
  RotateCcw,
  BatteryCharging,
  Info
} from 'lucide-vue-next'
import { useSmartSipStore } from '~/composables/useSmartSipStore'
import SmartBarChart from '~/components/charts/SmartBarChart.vue'
import SmartLineChart from '~/components/charts/SmartLineChart.vue'
import BangladeshMapPicker from '~/components/BangladeshMapPicker.vue'

const store = useSmartSipStore()

const showTweakPanel = ref(false)
const showSredaMap = ref(false)
const panelWattages = [400, 450, 500, 550, 600, 650]

const sizing = computed(() => store.pumpPvSizing.value)
const energy = computed(() => store.energyBalance.value)
const depths = computed(() => store.districtLiftingDepths.value)
const sreda = computed(() => store.sredaBenchmark.value)

const seasonLabels: Record<'boro' | 'aus' | 'aman', { title: string; sub: string }> = {
  boro: { title: 'Boro (Dry)', sub: 'Shallow Tubewell' },
  aus: { title: 'Aus (Pre-Monsoon)', sub: 'Low Lift Pump' },
  aman: { title: 'Aman (Monsoon)', sub: 'Shallow Tubewell' }
}

const monthlyEnergyChartData = computed(() => ({
  labels: energy.value.monthly.map(m => m.monthAbbr),
  datasets: [
    {
      label: 'Total Solar Made (kWh)',
      data: energy.value.monthly.map(m => m.pvMonthlyGenKwh),
      backgroundColor: 'rgba(236, 180, 28, 0.9)',
      borderRadius: 3
    },
    {
      label: 'Used for Pumping (kWh)',
      data: energy.value.monthly.map(m => m.pumpEnergyMonthKwh),
      backgroundColor: 'rgba(46, 168, 223, 0.85)',
      borderRadius: 3
    },
    {
      label: 'Extra Power Left Over (kWh)',
      data: energy.value.monthly.map(m => m.surplusMonthKwh),
      backgroundColor: 'rgba(91, 140, 81, 0.9)',
      borderRadius: 3
    }
  ]
}))

const hourlyPowerChartData = computed(() => ({
  labels: energy.value.representativeHourlyProfile.map(p => p.label),
  datasets: [
    {
      label: 'Solar Power Produced (kW)',
      data: energy.value.representativeHourlyProfile.map(p => p.pvOutputKw),
      borderColor: '#ECB41C',
      backgroundColor: 'rgba(253, 208, 98, 0.22)',
      fill: true,
      tension: 0.35,
      pointRadius: 3
    },
    {
      label: 'Power Used by Pump (kW)',
      data: energy.value.representativeHourlyProfile.map(p => p.pumpLoadKw),
      borderColor: '#2EA8DF',
      backgroundColor: 'rgba(46, 168, 223, 0.18)',
      fill: true,
      tension: 0.15,
      pointRadius: 3
    },
    {
      label: 'Extra Power Available (kW)',
      data: energy.value.representativeHourlyProfile.map(p => p.surplusPowerKw),
      borderColor: '#31512A',
      backgroundColor: 'rgba(91, 140, 81, 0.16)',
      fill: true,
      tension: 0.3,
      pointRadius: 3
    }
  ]
}))

function applyCustomPv(val: number | null) {
  store.pvParams.value.customPvKwOverride = val
  store.persistToStorage()
}
</script>

<template>
  <div class="space-y-6">
    <!-- Hero KPI Row -->
    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <div class="bg-[#31512A] text-white p-5 border border-[#31512A] shadow-sm">
        <div class="flex items-center justify-between text-xs font-medium text-[#ABB7A7]">
          <span>Recommended Solar Panels</span>
          <Sun class="w-5 h-5 text-[#FDD062]" />
        </div>
        <div class="mt-2 font-serif text-3xl text-white">
          {{ sizing.actualPvKw }} <span class="font-sans text-sm font-medium text-[#FDD062]">kWp</span>
        </div>
        <div class="mt-1.5 text-xs text-[#ABB7A7]">
          {{ sizing.numPanels }} panels ({{ sizing.panelWattage }}W each) • Space: {{ sizing.arrayAreaM2 }} m²
        </div>
        <div v-if="sizing.isCustomPvOverride" class="mt-2 inline-block rounded-full bg-[#FDD062] text-[#31512A] px-2.5 py-0.5 text-[10px] font-bold">
          Custom Size (Auto: {{ sizing.pvCapacityStandardKw }} kWp)
        </div>
      </div>

      <div class="sip-card p-5 border-t-4 border-t-[#2EA8DF]">
        <div class="flex items-center justify-between text-xs font-medium text-[#777777]">
          <span>Recommended Water Pump</span>
          <Gauge class="w-5 h-5 text-[#2EA8DF]" />
        </div>
        <div class="mt-2 font-serif text-3xl text-[#31512A]">
          {{ sizing.recommendedPumpHp }} <span class="font-sans text-sm font-medium text-[#5B8C51]">HP</span>
          <span class="font-sans text-xs text-[#777777] ml-1">({{ sizing.recommendedPumpKw }} kW)</span>
        </div>
        <div class="mt-1.5 text-xs text-[#777777]">
          Water flow: {{ sizing.flowRateM3Hr }} m³/hr • Controller: {{ sizing.inverterRatingKw }} kW
        </div>
      </div>

      <div class="sip-card p-5 border-t-4 border-t-[#9D6B34]">
        <div class="flex items-center justify-between text-xs font-medium text-[#777777]">
          <span>Water Lifting Depth</span>
          <Layers class="w-4 h-4 text-[#9D6B34]" />
        </div>
        <div class="mt-2 font-serif text-3xl text-[#31512A]">
          {{ sizing.totalDynamicHeadM }} <span class="font-sans text-sm font-medium text-[#777777]">m</span>
        </div>
        <div class="mt-1.5 text-xs text-[#777777]">
          {{ store.profile.value.district }} ({{ store.resolvedLiftingSeason.value.toUpperCase() }}):
          <strong class="text-[#31512A]">{{ sizing.staticLiftingDepthM }} m</strong> + {{ sizing.frictionAndDrawdownM }} m pipe allowance
        </div>
      </div>

      <div class="bg-[#5B8C51] text-white p-5 border border-[#5B8C51] shadow-sm">
        <div class="flex items-center justify-between text-xs font-medium text-[#E3EDE1]">
          <span>Extra (Surplus) Solar Energy</span>
          <BatteryCharging class="w-5 h-5 text-[#FDD062]" />
        </div>
        <div class="mt-2 font-serif text-3xl text-white">
          {{ Math.round(energy.annualSurplusKwh).toLocaleString() }} <span class="font-sans text-sm font-medium text-[#FDD062]">kWh/yr</span>
        </div>
        <div class="mt-1.5 text-xs text-[#E3EDE1]">
          <strong class="text-white">{{ energy.annualSurplusPct }}%</strong> left over after pumping • Avg {{ energy.dailyAvgSurplusKwh }} kWh/day
        </div>
      </div>
    </div>

    <!-- Water Depth by Season + Sizing Summary + Optional Settings Toggle -->
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <!-- Left: Seasonal Water Depth Card -->
      <div class="lg:col-span-5 sip-card p-5 space-y-4">
        <div class="flex items-center justify-between gap-2">
          <div>
            <h3 class="font-serif text-base text-[#31512A]">Water Depth by Season ({{ store.profile.value.district }})</h3>
            <p class="text-xs text-[#777777]">Tap a season to update pump depth</p>
          </div>
          <span class="rounded-full bg-[#FDD062] text-[#31512A] px-2.5 py-0.5 text-[11px] font-bold uppercase">
            {{ store.resolvedLiftingSeason.value }}
          </span>
        </div>

        <div class="grid grid-cols-3 gap-2.5">
          <button
            v-for="s in (['boro', 'aus', 'aman'] as const)"
            :key="s"
            type="button"
            class="p-3 border text-left transition"
            :class="
              store.resolvedLiftingSeason.value === s
                ? 'bg-[#F3F7F2] border-[#5B8C51] ring-1 ring-[#5B8C51]'
                : 'bg-[#F7F7F7] border-[#E2DFD5] hover:border-[#5B8C51]'
            "
            @click="store.pvParams.value.liftingSeason = s; store.pvParams.value.headOverrideM = null; store.persistToStorage()"
          >
            <div class="text-[11px] font-semibold text-[#54595F]">{{ seasonLabels[s].title }}</div>
            <div class="font-serif text-xl text-[#31512A] mt-0.5">{{ depths[s] }} m</div>
            <div class="text-[10px] text-[#777777] mt-1 leading-tight">{{ seasonLabels[s].sub }}</div>
          </button>
        </div>

        <div class="bg-[#F0EFEB] border border-[#E2DFD5] p-3.5 text-xs space-y-2">
          <div class="font-semibold text-[#31512A] flex items-center gap-1.5">
            <Info class="w-3.5 h-3.5 text-[#5B8C51]" />
            <span>How We Sized Your System</span>
          </div>
          <div class="grid grid-cols-2 gap-y-1.5 text-[#54595F]">
            <span>Busiest day water need:</span>
            <span class="font-semibold text-right text-[#31512A]">{{ store.irrigationSchedule.value.peakDailyWaterM3 }} m³/day</span>
            <span>Water flow required:</span>
            <span class="font-semibold text-right text-[#31512A]">{{ sizing.flowRateM3Hr }} m³/hr ({{ sizing.flowRateLps }} L/s)</span>
            <span>Estimated pump power:</span>
            <span class="font-semibold text-right text-[#31512A]">{{ sizing.pumpPowerKw }} kW ({{ sizing.pumpPowerHp }} HP)</span>
            <span>Recommended market pump:</span>
            <span class="font-bold text-right text-[#1D86B8]">{{ sizing.recommendedPumpHp }} HP ({{ sizing.recommendedPumpKw }} kW)</span>
            <span>Solar size ({{ sizing.pvToPumpRatio }}× pump rule):</span>
            <span class="font-bold text-right text-[#9D6B34]">{{ sizing.actualPvKw }} kWp ({{ sizing.numPanels }} panels)</span>
          </div>
        </div>
      </div>

      <!-- Right: Optional Parameter Adjustments -->
      <div class="lg:col-span-7 sip-card p-5 space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-2">
            <SlidersHorizontal class="w-4 h-4 text-[#5B8C51]" />
            <div>
              <h3 class="font-serif text-base text-[#31512A]">Adjust Pump &amp; Solar Settings (Optional)</h3>
              <p class="text-xs text-[#777777]">Default Bangladesh values are pre-filled — modify only if needed.</p>
            </div>
          </div>
          <div class="flex items-center gap-2">
            <button
              v-if="showTweakPanel"
              type="button"
              class="text-xs font-medium text-[#777777] hover:text-[#31512A] inline-flex items-center gap-1"
              @click="store.resetAllParameters()"
            >
              <RotateCcw class="w-3.5 h-3.5" /> Reset
            </button>
            <button
              type="button"
              class="rounded-full border px-3.5 py-1.5 text-xs font-medium transition"
              :class="
                showTweakPanel
                  ? 'border-[#31512A] bg-[#31512A] text-white'
                  : 'border-[#5B8C51] bg-white text-[#31512A] hover:bg-[#F3F7F2]'
              "
              @click="showTweakPanel = !showTweakPanel"
            >
              {{ showTweakPanel ? 'Hide Settings' : 'Modify Settings' }}
            </button>
          </div>
        </div>

        <!-- Compact summary when collapsed -->
        <div v-if="!showTweakPanel" class="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
          <div class="bg-[#F7F7F7] border border-[#E2DFD5] p-3">
            <div class="text-[#777777]">Daily Pumping Time</div>
            <div class="font-semibold text-[#31512A] mt-0.5">{{ store.pvParams.value.operatingHours }} hrs/day</div>
          </div>
          <div class="bg-[#F7F7F7] border border-[#E2DFD5] p-3">
            <div class="text-[#777777]">Pump Efficiency</div>
            <div class="font-semibold text-[#31512A] mt-0.5">{{ Math.round(store.pvParams.value.pumpEfficiency * 100) }}%</div>
          </div>
          <div class="bg-[#F7F7F7] border border-[#E2DFD5] p-3">
            <div class="text-[#777777]">Solar Panel Type</div>
            <div class="font-semibold text-[#31512A] mt-0.5">{{ store.pvParams.value.panelWattage }}W Panels</div>
          </div>
          <div class="bg-[#F7F7F7] border border-[#E2DFD5] p-3">
            <div class="text-[#777777]">Solar-to-Pump Rule</div>
            <div class="font-semibold text-[#31512A] mt-0.5">{{ store.pvParams.value.pvToPumpRatio }}× Pump Size</div>
          </div>
          <div class="bg-[#F7F7F7] border border-[#E2DFD5] p-3">
            <div class="text-[#777777]">Pipe Allowance</div>
            <div class="font-semibold text-[#31512A] mt-0.5">+{{ store.pvParams.value.frictionAndDrawdownM }} m</div>
          </div>
          <div class="bg-[#F7F7F7] border border-[#E2DFD5] p-3">
            <div class="text-[#777777]">Custom Solar Size</div>
            <div class="font-semibold text-[#31512A] mt-0.5">{{ store.pvParams.value.customPvKwOverride ? `${store.pvParams.value.customPvKwOverride} kWp` : 'Automatic' }}</div>
          </div>
        </div>

        <div v-else class="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
          <div>
            <label class="block text-xs font-medium text-[#54595F] mb-1">
              Daily Pumping Hours: <strong class="text-[#31512A]">{{ store.pvParams.value.operatingHours }} hrs/day</strong>
            </label>
            <input
              v-model.number="store.pvParams.value.operatingHours"
              type="range"
              min="3"
              max="9"
              step="0.5"
              class="w-full accent-[#5B8C51]"
              @change="store.persistToStorage()"
            />
            <div class="flex justify-between text-[10px] text-[#777777]">
              <span>3 hr (Faster)</span>
              <span>6 hr (Typical)</span>
              <span>9 hr</span>
            </div>
          </div>

          <div>
            <label class="block text-xs font-medium text-[#54595F] mb-1">
              Pump Efficiency: <strong class="text-[#31512A]">{{ Math.round(store.pvParams.value.pumpEfficiency * 100) }}%</strong>
            </label>
            <input
              type="range"
              min="40"
              max="85"
              step="1"
              :value="Math.round(store.pvParams.value.pumpEfficiency * 100)"
              class="w-full accent-[#5B8C51]"
              @input="store.pvParams.value.pumpEfficiency = Number(($event.target as HTMLInputElement).value) / 100; store.persistToStorage()"
            />
          </div>

          <div>
            <label class="block text-xs font-medium text-[#54595F] mb-1">
              Extra Pipe &amp; Well Depth Allowance: <strong class="text-[#31512A]">+{{ store.pvParams.value.frictionAndDrawdownM }} m</strong>
            </label>
            <input
              v-model.number="store.pvParams.value.frictionAndDrawdownM"
              type="range"
              min="0"
              max="15"
              step="0.5"
              class="w-full accent-[#5B8C51]"
              @input="store.pvParams.value.headOverrideM = null"
              @change="store.persistToStorage()"
            />
          </div>

          <div>
            <label class="block text-xs font-medium text-[#54595F] mb-1">
              Custom Water Depth (m) <span class="text-[#ADADAD]">(optional)</span>
            </label>
            <div class="flex items-center gap-2">
              <input
                type="number"
                inputmode="decimal"
                step="any"
                :value="store.pvParams.value.headOverrideM ?? ''"
                :placeholder="`Auto (${sizing.totalDynamicHeadM} m)`"
                class="w-full rounded-lg border border-[#E2DFD5] px-3 py-1.5 text-xs font-semibold text-[#31512A]"
                @input="store.pvParams.value.headOverrideM = ($event.target as HTMLInputElement).value ? Number(($event.target as HTMLInputElement).value) : null; store.persistToStorage()"
              />
              <button
                v-if="store.pvParams.value.headOverrideM"
                type="button"
                class="text-xs text-[#31512A] px-2.5 py-1.5 rounded-lg bg-[#F0EFEB] border border-[#E2DFD5]"
                @click="store.pvParams.value.headOverrideM = null; store.persistToStorage()"
              >
                Auto
              </button>
            </div>
          </div>

          <div>
            <label class="block text-xs font-medium text-[#54595F] mb-1">
              Solar-to-Pump Multiplier: <strong class="text-[#9D6B34]">{{ store.pvParams.value.pvToPumpRatio }}×</strong>
            </label>
            <input
              v-model.number="store.pvParams.value.pvToPumpRatio"
              type="range"
              min="1.5"
              max="3.5"
              step="0.1"
              class="w-full accent-[#9D6B34]"
              @change="store.persistToStorage()"
            />
            <div class="flex justify-between text-[10px] text-[#777777]">
              <span>1.5×</span>
              <span>2.0× (Standard)</span>
              <span>3.5× (More Extra Power)</span>
            </div>
          </div>

          <div>
            <label class="block text-xs font-medium text-[#54595F] mb-1">
              Solar System Efficiency: <strong class="text-[#9D6B34]">{{ Math.round(store.pvParams.value.performanceRatio * 100) }}%</strong>
            </label>
            <input
              type="range"
              min="65"
              max="90"
              step="1"
              :value="Math.round(store.pvParams.value.performanceRatio * 100)"
              class="w-full accent-[#9D6B34]"
              @input="store.pvParams.value.performanceRatio = Number(($event.target as HTMLInputElement).value) / 100; store.persistToStorage()"
            />
          </div>

          <div>
            <label class="block text-xs font-medium text-[#54595F] mb-1">Solar Panel Size (Watt)</label>
            <select
              v-model.number="store.pvParams.value.panelWattage"
              class="w-full rounded-lg border border-[#E2DFD5] bg-white px-3 py-2 text-xs font-medium text-[#31512A]"
              @change="store.persistToStorage()"
            >
              <option v-for="w in panelWattages" :key="w" :value="w">{{ w }} W Solar Panel</option>
            </select>
          </div>

          <div>
            <label class="block text-xs font-medium text-[#54595F] mb-1">Custom Solar Size (kWp)</label>
            <div class="flex items-center gap-2">
              <input
                type="number"
                inputmode="decimal"
                step="any"
                :value="store.pvParams.value.customPvKwOverride ?? ''"
                :placeholder="`Auto (${sizing.pvCapacityStandardKw} kWp)`"
                class="w-full rounded-lg border border-[#E2DFD5] px-3 py-1.5 text-xs font-semibold text-[#31512A]"
                @input="applyCustomPv(($event.target as HTMLInputElement).value ? Number(($event.target as HTMLInputElement).value) : null)"
              />
              <button
                v-if="store.pvParams.value.customPvKwOverride"
                type="button"
                class="text-xs text-[#31512A] px-2.5 py-1.5 rounded-lg bg-[#F0EFEB] border border-[#E2DFD5]"
                @click="applyCustomPv(null)"
              >
                Auto
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Surplus Energy Charts -->
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div class="lg:col-span-7 sip-card p-5 space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 class="font-serif text-lg text-[#31512A]">Monthly Solar Power: Pumping vs. Extra Available</h3>
            <p class="text-xs text-[#777777]">
              How much electricity your solar panels produce each month and how much stays free for farm machines.
            </p>
          </div>
          <div class="text-right text-xs">
            <span class="font-bold text-[#5B8C51]">{{ Math.round(energy.annualSurplusKwh).toLocaleString() }} kWh/yr</span>
            <span class="text-[#777777]"> extra out of </span>
            <span class="font-bold text-[#9D6B34]">{{ Math.round(energy.annualPvGenKwh).toLocaleString() }} kWh</span>
          </div>
        </div>
        <ClientOnly>
          <SmartBarChart :chart-data="monthlyEnergyChartData" y-axis-title="Electricity (kWh / month)" />
        </ClientOnly>
      </div>

      <div class="lg:col-span-5 sip-card p-5 space-y-3">
        <div>
          <h3 class="font-serif text-lg text-[#31512A]">Typical Sunny Day Power (6 AM – 6 PM)</h3>
          <p class="text-xs text-[#777777]">
            Midday peak solar output: <strong class="text-[#31512A]">{{ energy.peakOutputPowerKw }} kW</strong>.
          </p>
        </div>
        <ClientOnly>
          <SmartLineChart :chart-data="hourlyPowerChartData" y-axis-title="Power (kW)" />
        </ClientOnly>
        <div class="bg-[#FEF8DB] border border-[#FDD062] px-3.5 py-2.5 text-xs text-[#31512A] flex items-center justify-between gap-2">
          <span>See which machines can run on your <strong>{{ energy.dailyAvgSurplusKwh }} kWh/day</strong> extra power</span>
          <button
            type="button"
            class="inline-flex items-center gap-1 font-semibold text-[#31512A] hover:text-[#5B8C51] whitespace-nowrap"
            @click="store.activeTab.value = 'machinery'"
          >
            <span>Check Machines</span>
            <ArrowRight class="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>

    <!-- Monthly Energy Summary Table -->
    <div class="sip-card overflow-hidden">
      <div class="p-4 sm:p-5 bg-[#F7F7F7] border-b border-[#E2DFD5]">
        <h3 class="font-serif text-base sm:text-lg text-[#31512A]">Month-by-Month Solar &amp; Pumping Summary</h3>
        <p class="text-xs text-[#777777]">Accounts for local sunshine hours and seasonal water depth in {{ store.profile.value.district }}.</p>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full text-xs text-left">
          <thead class="bg-[#F0EFEB] text-[#31512A] border-b border-[#E2DFD5]">
            <tr>
              <th class="px-3.5 py-2.5 font-semibold">Month</th>
              <th class="px-3.5 py-2.5 font-semibold text-right">Daily Sun Hours</th>
              <th class="px-3.5 py-2.5 font-semibold text-right">Water Depth (m)</th>
              <th class="px-3.5 py-2.5 font-semibold text-right">Total Solar (kWh)</th>
              <th class="px-3.5 py-2.5 font-semibold text-right">Pump Run (hr)</th>
              <th class="px-3.5 py-2.5 font-semibold text-right">Used by Pump (kWh)</th>
              <th class="px-3.5 py-2.5 font-semibold text-right">Extra Left (kWh)</th>
              <th class="px-3.5 py-2.5 font-semibold text-right">Extra %</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-[#F0EFEB]">
            <tr v-for="m in energy.monthly" :key="m.month" class="hover:bg-[#F3F7F2]/50">
              <td class="px-3.5 py-2 font-semibold text-[#31512A]">
                {{ m.monthAbbr }}
                <span class="ml-1 text-[10px] font-medium uppercase text-[#ADADAD]">{{ m.season }}</span>
              </td>
              <td class="px-3.5 py-2 text-right font-mono text-[#9D6B34]">{{ m.solarIrradianceKwhM2 }}</td>
              <td class="px-3.5 py-2 text-right font-mono text-[#54595F]">{{ m.seasonalHeadM }}</td>
              <td class="px-3.5 py-2 text-right font-mono font-semibold text-[#31512A]">{{ m.pvMonthlyGenKwh }}</td>
              <td class="px-3.5 py-2 text-right font-mono text-[#54595F]">{{ m.pumpRunHoursMonth }}</td>
              <td class="px-3.5 py-2 text-right font-mono text-[#1D86B8]">{{ m.pumpEnergyMonthKwh }}</td>
              <td class="px-3.5 py-2 text-right font-mono font-bold text-[#5B8C51]">{{ m.surplusMonthKwh }}</td>
              <td class="px-3.5 py-2 text-right font-semibold text-[#5B8C51]">{{ m.surplusRatioPct }}%</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- Nearby Real Solar Pumps Comparison (SREDA) -->
    <div class="sip-card p-5 space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div class="flex items-center gap-2">
            <MapPin class="w-4 h-4 text-[#5B8C51]" />
            <h3 class="font-serif text-lg text-[#31512A]">Nearby Real Solar Pumps in Bangladesh</h3>
          </div>
          <p class="text-xs text-[#777777] mt-0.5">
            Compare your recommended size with the {{ store.pvParams.value.sredaNearestCount }} closest installed solar pumps in Bangladesh (SREDA records).
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <select
            v-model.number="store.pvParams.value.sredaNearestCount"
            class="rounded-full border border-[#E2DFD5] bg-[#F7F7F7] px-3 py-1.5 text-xs font-medium text-[#31512A]"
          >
            <option :value="5">Nearest 5</option>
            <option :value="10">Nearest 10</option>
            <option :value="20">Nearest 20</option>
          </select>
          <button
            type="button"
            class="rounded-full border border-[#ECB41C] bg-[#FEF8DB] hover:bg-[#FDD062] px-3.5 py-1.5 text-xs font-semibold text-[#31512A] transition"
            @click="showSredaMap = !showSredaMap"
          >
            {{ showSredaMap ? 'Hide Map' : 'Show Nearby Pumps on Map' }}
          </button>
          <button
            v-if="sreda.quartiles.median > 0"
            type="button"
            class="sip-btn-primary px-3.5 py-1.5 text-xs"
            @click="applyCustomPv(sreda.quartiles.median)"
          >
            Match Local Typical Size ({{ sreda.quartiles.median }} kWp)
          </button>
        </div>
      </div>

      <!-- Comparison Stats -->
      <div class="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div class="bg-[#F7F7F7] border border-[#E2DFD5] p-3 text-center">
          <div class="text-[11px] text-[#777777] font-medium">Lower Local Range</div>
          <div class="font-serif text-lg text-[#31512A] mt-0.5">{{ sreda.quartiles.q1 }} kWp</div>
        </div>
        <div class="bg-[#FEF8DB] border border-[#FDD062] p-3 text-center">
          <div class="text-[11px] text-[#7D501E] font-semibold">Typical Local Size</div>
          <div class="font-serif text-lg text-[#31512A] mt-0.5">{{ sreda.quartiles.median }} kWp</div>
        </div>
        <div class="bg-[#F7F7F7] border border-[#E2DFD5] p-3 text-center">
          <div class="text-[11px] text-[#777777] font-medium">Upper Local Range</div>
          <div class="font-serif text-lg text-[#31512A] mt-0.5">{{ sreda.quartiles.q3 }} kWp</div>
        </div>
        <div class="bg-[#F7F7F7] border border-[#E2DFD5] p-3 text-center">
          <div class="text-[11px] text-[#777777] font-medium">Local Average</div>
          <div class="font-serif text-lg text-[#31512A] mt-0.5">{{ sreda.quartiles.mean }} kWp</div>
        </div>
        <div class="col-span-2 sm:col-span-1 bg-[#F3F7F2] border border-[#5B8C51] p-3 text-center">
          <div class="text-[11px] text-[#5B8C51] font-semibold">Your System Size</div>
          <div class="font-serif text-lg text-[#31512A] mt-0.5">{{ sizing.actualPvKw }} kWp</div>
        </div>
      </div>

      <div v-if="showSredaMap" class="pt-2">
        <ClientOnly>
          <BangladeshMapPicker
            :lat="store.profile.value.lat"
            :lon="store.profile.value.lon"
            :district="store.profile.value.district"
            :division="store.profile.value.division"
            :sreda-panels="sreda.nearest"
            :show-sreda-overlay="true"
            height-class="h-72"
            @select-coords="store.setLocationByCoords"
            @select-district="store.setLocationByDistrict"
          />
        </ClientOnly>
      </div>

      <!-- Nearest Pumps Table -->
      <div v-if="sreda.nearest.length" class="overflow-x-auto max-h-64 overflow-y-auto border border-[#E2DFD5]">
        <table class="w-full text-xs text-left">
          <thead class="bg-[#F0EFEB] text-[#31512A] sticky top-0 border-b border-[#E2DFD5]">
            <tr>
              <th class="px-3 py-2 font-semibold">Site ID</th>
              <th class="px-3 py-2 font-semibold">Location</th>
              <th class="px-3 py-2 font-semibold">Organization</th>
              <th class="px-3 py-2 font-semibold text-right">Solar Size</th>
              <th class="px-3 py-2 font-semibold text-right">Distance</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-[#F0EFEB]">
            <tr v-for="p in sreda.nearest" :key="p.kid" class="hover:bg-[#F3F7F2]/50">
              <td class="px-3 py-2 font-mono text-[#777777]">#{{ p.kid }}</td>
              <td class="px-3 py-2 font-medium text-[#31512A]">{{ p.upazila }}, {{ p.district }}</td>
              <td class="px-3 py-2 text-[#54595F]">{{ p.agency }}</td>
              <td class="px-3 py-2 text-right font-mono font-semibold text-[#9D6B34]">{{ p.dcCapacityKw }} kWp</td>
              <td class="px-3 py-2 text-right font-mono text-[#5B8C51]">{{ p.distanceKm }} km</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>
