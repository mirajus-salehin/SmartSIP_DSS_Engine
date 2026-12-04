<script setup lang="ts">
import { computed } from 'vue'
import { Printer, Download, User, MapPin, Sun, Droplets, Cpu, CheckCircle2 } from 'lucide-vue-next'
import { useSmartSipStore } from '~/composables/useSmartSipStore'
import { convertAreaToSqm, convertSqmToAllUnits } from '~/utils/irrigationEngine'

const store = useSmartSipStore()

const areaInfo = computed(() =>
  convertSqmToAllUnits(convertAreaToSqm(store.profile.value.fieldSize, store.profile.value.fieldUnit))
)

function printReport() {
  if (typeof window !== 'undefined') {
    window.print()
  }
}

function downloadJsonReport() {
  if (typeof window === 'undefined') return
  const report = {
    generatedAt: new Date().toISOString(),
    system: 'Smart SIP+ DSS (Bangladesh)',
    mode: store.dssMode.value,
    farmerProfile: {
      ...store.profile.value,
      areaConverted: areaInfo.value
    },
    weatherSource: store.effectiveWeather.value.sourceLabel,
    districtLiftingDepths: store.districtLiftingDepths.value,
    irrigationSummary: {
      totalAnnualWaterM3: store.irrigationSchedule.value.totalAnnualWaterM3,
      peakMonth: store.irrigationSchedule.value.peakMonth,
      peakDailyWaterM3: store.irrigationSchedule.value.peakDailyWaterM3,
      totalWaterings: store.irrigationSchedule.value.allEvents.length
    },
    pumpAndPvSizing: store.pumpPvSizing.value,
    annualEnergyBalance: {
      annualPvGenKwh: store.energyBalance.value.annualPvGenKwh,
      annualPumpEnergyKwh: store.energyBalance.value.annualPumpEnergyKwh,
      annualSurplusKwh: store.energyBalance.value.annualSurplusKwh,
      annualSurplusPct: store.energyBalance.value.annualSurplusPct
    },
    sredaRegionalBenchmark: store.sredaBenchmark.value.quartiles,
    selectedMachineries: store.machineryAnalysis.value.selectedEvaluations.map(e => ({
      name: e.machine.name,
      totalPowerKw: e.totalPowerKw,
      hoursPerDay: e.machine.hoursPerDay,
      status: e.statusLabel,
      maxSurplusHoursPerDay: e.maxAchievableHoursPerDay,
      surplusCoveragePct: e.surplusCoveragePct
    })),
    machineryVerdict: store.machineryAnalysis.value.summaryNote
  }

  const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `SmartSIP_DSS_Report_${store.profile.value.district}_${new Date().toISOString().slice(0, 10)}.json`
  a.click()
  URL.revokeObjectURL(url)
}
</script>

<template>
  <div class="space-y-6">
    <!-- Action Header -->
    <div class="sip-card p-5 flex flex-wrap items-center justify-between gap-4 border-t-4 border-t-[#31512A]">
      <div class="flex items-center gap-3.5">
        <img
          src="/images/logo-smart-sip.png"
          alt="Smart SIP+"
          class="h-12 w-auto object-contain hidden sm:block"
        />
        <div>
          <h3 class="font-serif text-xl text-[#31512A]">Smart SIP+ Summary Report</h3>
          <p class="text-xs text-[#777777]">
            System plan for {{ store.profile.value.name || 'Farmer Field' }} • {{ store.profile.value.district }}, {{ store.profile.value.division }} Division
          </p>
        </div>
      </div>
      <div class="flex items-center gap-2 no-print">
        <button
          type="button"
          class="sip-btn-outline px-4 py-2 text-xs"
          @click="downloadJsonReport"
        >
          <Download class="w-4 h-4" />
          <span>Export Data</span>
        </button>
        <button
          type="button"
          class="sip-btn-primary px-5 py-2 text-xs"
          @click="printReport"
        >
          <Printer class="w-4 h-4" />
          <span>Print / Save PDF</span>
        </button>
      </div>
    </div>

    <!-- Farmer & Site Profile Card -->
    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div class="sip-card p-5 space-y-3">
        <div class="flex items-center gap-2 text-sm font-semibold text-[#31512A]">
          <User class="w-4 h-4 text-[#5B8C51]" />
          <span>Farmer &amp; Field Details</span>
        </div>
        <dl class="grid grid-cols-2 gap-y-2 text-xs">
          <dt class="text-[#777777]">Name</dt>
          <dd class="font-semibold text-[#31512A] text-right">{{ store.profile.value.name || 'Not specified' }}</dd>
          <dt class="text-[#777777]">Age / Sex</dt>
          <dd class="font-semibold text-[#31512A] text-right">{{ store.profile.value.age ?? '—' }} yrs • {{ store.profile.value.sex }}</dd>
          <dt class="text-[#777777]">Occupation</dt>
          <dd class="font-semibold text-[#31512A] text-right">{{ store.profile.value.occupation }}</dd>
          <dt class="text-[#777777]">Selected Plan</dt>
          <dd class="font-semibold text-[#5B8C51] text-right">
            {{ store.dssMode.value === 'pump_plus_tech' ? 'Solar Pump + Farm Machines' : 'Solar Irrigation Pump Only' }}
          </dd>
          <dt class="text-[#777777]">Field Size</dt>
          <dd class="font-semibold text-[#31512A] text-right">
            {{ store.profile.value.fieldSize }} {{ store.profile.value.fieldUnit }} ({{ areaInfo.acres }} ac / {{ areaInfo.hectares }} ha / {{ areaInfo.bigha }} bigha)
          </dd>
          <dt class="text-[#777777]">Crops</dt>
          <dd class="font-semibold text-[#31512A] text-right">{{ store.profile.value.selectedCrops.join(', ') }}</dd>
        </dl>
      </div>

      <div class="sip-card p-5 space-y-3">
        <div class="flex items-center gap-2 text-sm font-semibold text-[#31512A]">
          <MapPin class="w-4 h-4 text-[#5B8C51]" />
          <span>Location &amp; Water Depth</span>
        </div>
        <dl class="grid grid-cols-2 gap-y-2 text-xs">
          <dt class="text-[#777777]">District / Division</dt>
          <dd class="font-semibold text-[#31512A] text-right">{{ store.profile.value.district }}, {{ store.profile.value.division }}</dd>
          <dt class="text-[#777777]">Map Coordinates</dt>
          <dd class="font-mono font-semibold text-[#54595F] text-right">{{ store.profile.value.lat.toFixed(4) }}°N, {{ store.profile.value.lon.toFixed(4) }}°E</dd>
          <dt class="text-[#777777]">Water Depth (Boro / Aus / Aman)</dt>
          <dd class="font-mono font-semibold text-[#31512A] text-right">
            {{ store.districtLiftingDepths.value.boro }}m / {{ store.districtLiftingDepths.value.aus }}m / {{ store.districtLiftingDepths.value.aman }}m
          </dd>
          <dt class="text-[#777777]">Design Lifting Depth</dt>
          <dd class="font-bold text-[#1D86B8] text-right">{{ store.pumpPvSizing.value.totalDynamicHeadM }} m</dd>
          <dt class="text-[#777777]">Typical Nearby Solar Size</dt>
          <dd class="font-bold text-[#9D6B34] text-right">{{ store.sredaBenchmark.value.quartiles.median }} kWp</dd>
        </dl>
      </div>
    </div>

    <!-- Key Sizing Summary -->
    <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
      <div class="bg-[#F0F9FD] border border-[#BAE3F5] p-5 space-y-2">
        <div class="flex items-center gap-2 text-xs font-bold uppercase text-[#1D86B8]">
          <Droplets class="w-4 h-4" /> Yearly Water Need
        </div>
        <div class="font-serif text-2xl text-[#31512A]">
          {{ store.irrigationSchedule.value.totalAnnualWaterM3.toLocaleString() }} m³/yr
        </div>
        <p class="text-xs text-[#54595F]">
          Busiest day needs <strong class="text-[#31512A]">{{ store.irrigationSchedule.value.peakDailyWaterM3 }} m³/day</strong> in
          <strong class="text-[#31512A]">{{ store.irrigationSchedule.value.peakMonth }}</strong> ({{ store.irrigationSchedule.value.allEvents.length }} total waterings).
        </p>
      </div>

      <div class="bg-[#FEF8DB] border border-[#FDD062] p-5 space-y-2">
        <div class="flex items-center gap-2 text-xs font-bold uppercase text-[#7D501E]">
          <Sun class="w-4 h-4 text-[#ECB41C]" /> Recommended Solar &amp; Pump
        </div>
        <div class="font-serif text-2xl text-[#31512A]">
          {{ store.pumpPvSizing.value.actualPvKw }} kWp Solar • {{ store.pumpPvSizing.value.recommendedPumpHp }} HP Pump
        </div>
        <p class="text-xs text-[#54595F]">
          {{ store.pumpPvSizing.value.numPanels }} panels ({{ store.pumpPvSizing.value.panelWattage }}W each, space {{ store.pumpPvSizing.value.arrayAreaM2 }} m²),
          controller {{ store.pumpPvSizing.value.inverterRatingKw }} kW.
        </p>
      </div>

      <div class="bg-[#F3F7F2] border border-[#C7DCC4] p-5 space-y-2">
        <div class="flex items-center gap-2 text-xs font-bold uppercase text-[#5B8C51]">
          <Cpu class="w-4 h-4" /> Extra Solar Power
        </div>
        <div class="font-serif text-2xl text-[#31512A]">
          {{ Math.round(store.energyBalance.value.annualSurplusKwh).toLocaleString() }} kWh/yr Free
        </div>
        <p class="text-xs text-[#54595F]">
          <strong class="text-[#31512A]">{{ store.energyBalance.value.annualSurplusPct }}%</strong> of solar power stays free after pumping; your selected machines use
          <strong class="text-[#31512A]">{{ store.machineryAnalysis.value.surplusUtilizationPct }}%</strong> of it.
        </p>
      </div>
    </div>

    <!-- Selected Machinery Recommendations -->
    <div class="sip-card p-5 space-y-3">
      <h4 class="font-serif text-base text-[#31512A]">Selected Farm Machines Check</h4>
      <p class="text-xs text-[#54595F]">{{ store.machineryAnalysis.value.summaryNote }}</p>

      <div v-if="store.machineryAnalysis.value.selectedEvaluations.length" class="divide-y divide-[#F0EFEB]">
        <div
          v-for="ev in store.machineryAnalysis.value.selectedEvaluations"
          :key="ev.machine.id"
          class="py-3 flex flex-wrap items-center justify-between gap-2 text-xs"
        >
          <div class="flex items-center gap-2">
            <CheckCircle2 class="w-4 h-4 text-[#5B8C51] shrink-0" />
            <div>
              <span class="font-semibold text-[#31512A]">{{ ev.machine.name }}</span>
              <span class="text-[#777777] ml-1">({{ ev.totalPowerKw }} kW × {{ ev.machine.hoursPerDay }} hr/day)</span>
              <div class="text-[11px] text-[#777777]">{{ ev.recommendation }}</div>
            </div>
          </div>
          <span
            class="rounded-full px-2.5 py-0.5 font-semibold"
            :class="
              ev.status === 'optimal'
                ? 'bg-[#F3F7F2] text-[#31512A] border border-[#5B8C51]'
                : ev.status === 'time_share'
                  ? 'bg-[#FEF8DB] text-[#7D501E] border border-[#FDD062]'
                  : 'bg-[#F0EFEB] text-[#9D6B34] border border-[#9D6B34]'
            "
          >
            {{ ev.statusLabel }} • {{ ev.surplusCoveragePct }}% covered
          </span>
        </div>
      </div>
      <div v-else class="text-xs text-[#777777] py-3">
        No farm machines selected yet. Open the Machinery tab to test Cold Storage, Dryers, E-Reaper, E-Thresher, or EV Charging.
      </div>
    </div>
  </div>
</template>
