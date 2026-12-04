<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  Sun,
  Droplets,
  Cpu,
  User,
  MapPin,
  Sprout,
  ArrowRight,
  CheckCircle2,
  Zap,
  Ruler,
  ExternalLink
} from 'lucide-vue-next'
import { useSmartSipStore } from '~/composables/useSmartSipStore'
import { AREA_CONVERSIONS, convertAreaToSqm, convertSqmToAllUnits, type AreaUnit } from '~/utils/irrigationEngine'
import SmartSipFooter from '~/components/SmartSipFooter.vue'

const store = useSmartSipStore()
const fieldSizeError = ref('')

const areaUnits = Object.keys(AREA_CONVERSIONS) as AreaUnit[]
const occupations = [
  'Farmer',
  'SIP Operator / Entrepreneur',
  'Agro-Cooperative Manager',
  'Agricultural Extension Officer',
  'Researcher / Student',
  'Other'
]
const sexOptions = ['Male', 'Female', 'Other / Prefer not to say']

const convertedArea = computed(() => {
  const val = Number(store.profile.value.fieldSize)
  if (!Number.isFinite(val) || val <= 0) {
    return { sqm: 0, acres: 0, hectares: 0, bigha: 0, decimal: 0 }
  }
  return convertSqmToAllUnits(convertAreaToSqm(val, store.profile.value.fieldUnit))
})

function onFieldSizeInput(e: Event) {
  fieldSizeError.value = ''
  const raw = (e.target as HTMLInputElement).value
  if (raw === '') {
    store.profile.value.fieldSize = 0
    return
  }
  const num = Number(raw)
  if (Number.isFinite(num) && num >= 0) {
    store.profile.value.fieldSize = num
    store.persistToStorage()
  }
}

function toggleCrop(cropName: string) {
  const list = store.profile.value.selectedCrops
  const idx = list.indexOf(cropName)
  if (idx >= 0) {
    if (list.length > 1) {
      list.splice(idx, 1)
    }
  } else {
    list.push(cropName)
  }
  store.persistToStorage()
}

function handleStart() {
  const size = Number(store.profile.value.fieldSize)
  if (!Number.isFinite(size) || size <= 0) {
    fieldSizeError.value = 'Please enter a valid field size greater than 0.'
    return
  }
  fieldSizeError.value = ''
  store.enterDashboard('irrigation')
}
</script>

<template>
  <div class="min-h-screen flex flex-col bg-white">
    <!-- Crisp White Header Navbar matching smartsipplus.org -->
    <header class="sticky top-0 z-30 bg-white border-b border-[#E2DFD5]">
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-4">
        <div class="flex items-center gap-3.5">
          <img
            src="/images/logo-smart-sip.png"
            alt="Smart SIP+ Official Logo"
            class="h-14 sm:h-16 w-auto object-contain"
          />
          <div class="hidden sm:block border-l border-[#E2DFD5] pl-3.5">
            <div class="font-serif text-lg text-[#31512A] leading-tight">Smart SIP+ DSS</div>
            <div class="text-xs text-[#777777]">Decision Support System • Bangladesh</div>
          </div>
        </div>

        <div class="flex items-center gap-3 sm:gap-5">
          <a
            href="https://smartsipplus.org/"
            target="_blank"
            rel="noopener noreferrer"
            class="hidden md:inline-flex items-center gap-1 text-sm text-[#777777] hover:text-[#5B8C51] transition"
          >
            <span>Official Project Website</span>
            <ExternalLink class="w-3.5 h-3.5" />
          </a>
          <button
            type="button"
            class="sip-btn-primary px-5 py-2.5 text-xs sm:text-sm"
            @click="handleStart"
          >
            <span>Open DSS Dashboard</span>
            <ArrowRight class="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>

    <!-- Editorial Hero & Step 1 Mode Selection -->
    <section class="bg-[#F0EFEB] border-b border-[#E2DFD5] relative overflow-hidden">
      <div class="h-1 w-full bg-gradient-to-r from-[#31512A] via-[#5B8C51] to-[#FDD062]" />

      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
        <div class="max-w-3xl">
          <span class="sip-gold-pill px-3.5 py-1 text-xs uppercase tracking-wider mb-3">
            Smart Solar Irrigation • Bangladesh
          </span>
          <h1 class="font-serif text-3xl sm:text-4xl text-[#31512A] leading-tight mt-2">
            Find the right Solar Pump size &amp; use extra solar power for farm machines.
          </h1>
          <p class="mt-3 text-sm sm:text-base text-[#54595F] font-light leading-relaxed">
            Enter your location, field size, and crops to get a simple watering schedule, recommended solar pump and
            panel size, and see which agricultural machines can run on your extra solar electricity.
          </p>
        </div>

        <!-- STEP 1: System Setup Mode Selection -->
        <div class="mt-8">
          <div class="flex items-center gap-2.5 mb-4">
            <span class="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#31512A] text-[#FDD062] text-xs font-bold">
              1
            </span>
            <h2 class="font-serif text-xl text-[#31512A]">What do you want to plan?</h2>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
            <!-- Mode 1: Pump Only -->
            <button
              type="button"
              class="group relative text-left bg-white p-6 transition-all border-2"
              :class="
                store.dssMode.value === 'pump_only'
                  ? 'border-[#5B8C51] shadow-[0_8px_24px_rgba(49,81,42,0.12)]'
                  : 'border-[#E2DFD5] hover:border-[#5B8C51]/60 shadow-sm'
              "
              @click="store.dssMode.value = 'pump_only'; store.persistToStorage()"
            >
              <div
                class="h-1 absolute top-0 inset-x-0 transition-colors"
                :class="store.dssMode.value === 'pump_only' ? 'bg-[#5B8C51]' : 'bg-transparent'"
              />
              <div class="flex items-start justify-between gap-3">
                <div class="sip-icon-badge w-13 h-13 p-3">
                  <Droplets class="w-6 h-6 text-[#2EA8DF]" />
                </div>
                <span
                  v-if="store.dssMode.value === 'pump_only'"
                  class="inline-flex items-center gap-1 rounded-full bg-[#F3F7F2] border border-[#5B8C51] text-[#31512A] px-3 py-1 text-xs font-semibold"
                >
                  <CheckCircle2 class="w-3.5 h-3.5 text-[#5B8C51]" /> Selected
                </span>
              </div>
              <h3 class="mt-4 font-serif text-xl text-[#31512A]">Solar Irrigation Pump Only</h3>
              <p class="mt-2 text-sm text-[#777777] leading-relaxed">
                Find out when and how much to water your crops, plus the recommended solar pump and solar panel size
                for your land and local water depth.
              </p>
              <div class="mt-4 flex flex-wrap gap-1.5">
                <span
                  v-for="tag in ['Crop Water Needs', 'Watering Schedule', 'Pump & Solar Size', 'Nearby Pump Comparison']"
                  :key="tag"
                  class="px-2.5 py-0.5 text-[11px] font-medium bg-[#F0EFEB] text-[#31512A] border border-[#E2DFD5]"
                >
                  {{ tag }}
                </span>
              </div>
            </button>

            <!-- Mode 2: Pump + Productive Machineries (SIP+) -->
            <button
              type="button"
              class="group relative text-left bg-white p-6 transition-all border-2"
              :class="
                store.dssMode.value === 'pump_plus_tech'
                  ? 'border-[#5B8C51] shadow-[0_8px_24px_rgba(49,81,42,0.12)]'
                  : 'border-[#E2DFD5] hover:border-[#5B8C51]/60 shadow-sm'
              "
              @click="store.dssMode.value = 'pump_plus_tech'; store.persistToStorage()"
            >
              <div
                class="h-1 absolute top-0 inset-x-0 transition-colors"
                :class="store.dssMode.value === 'pump_plus_tech' ? 'bg-[#FDD062]' : 'bg-transparent'"
              />
              <div class="flex items-start justify-between gap-3">
                <div class="sip-icon-badge w-13 h-13 p-3">
                  <Zap class="w-6 h-6 text-[#5B8C51]" />
                </div>
                <div class="flex items-center gap-2">
                  <span class="sip-gold-pill px-2.5 py-0.5 text-[11px]">Recommended SIP+</span>
                  <span
                    v-if="store.dssMode.value === 'pump_plus_tech'"
                    class="inline-flex items-center gap-1 rounded-full bg-[#F3F7F2] border border-[#5B8C51] text-[#31512A] px-3 py-1 text-xs font-semibold"
                  >
                    <CheckCircle2 class="w-3.5 h-3.5 text-[#5B8C51]" /> Selected
                  </span>
                </div>
              </div>
              <h3 class="mt-4 font-serif text-xl text-[#31512A]">Solar Pump + Farm Machineries</h3>
              <p class="mt-2 text-sm text-[#777777] leading-relaxed">
                Size your solar pump, see how much extra solar electricity is left over when not pumping, and check
                which farm machines you can power (Cold Storage, Dryers, E-Reaper, E-Thresher, EV Charging).
              </p>
              <div class="mt-4 flex flex-wrap gap-1.5">
                <span
                  v-for="tag in ['Cold Storage (5kW)', 'Hybrid Dryer (2kW)', 'BAU STR (1kW)', 'E-Reaper & Thresher', 'EV Charging']"
                  :key="tag"
                  class="px-2.5 py-0.5 text-[11px] font-medium bg-[#FEF8DB] text-[#7D501E] border border-[#FDD062]"
                >
                  {{ tag }}
                </span>
              </div>
            </button>
          </div>
        </div>
      </div>
    </section>

    <!-- STEP 2: User & Field Setup Form + Interactive Bangladesh Map -->
    <section class="flex-1 bg-white py-10 sm:py-12">
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div class="sip-card overflow-hidden">
          <div class="bg-[#F7F7F7] border-b border-[#E2DFD5] px-6 py-4 flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-2.5">
              <span class="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#31512A] text-[#FDD062] text-xs font-bold">
                2
              </span>
              <h2 class="font-serif text-lg sm:text-xl text-[#31512A]">Your Details, Location &amp; Field Size</h2>
            </div>
            <span class="text-xs text-[#777777]">You can adjust any settings anytime after calculating</span>
          </div>

          <form novalidate class="p-6 sm:p-8 space-y-8" @submit.prevent="handleStart">
            <div class="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <!-- Left Column: Farmer Profile + Field Size -->
              <div class="lg:col-span-6 space-y-6">
                <div>
                  <div class="flex items-center gap-2 text-sm font-semibold text-[#31512A] mb-3">
                    <User class="w-4 h-4 text-[#5B8C51]" />
                    <span>Personal Information</span>
                  </div>
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div class="sm:col-span-2">
                      <label class="block text-xs font-medium text-[#54595F] mb-1" for="farmer-name">Full Name</label>
                      <input
                        id="farmer-name"
                        v-model="store.profile.value.name"
                        type="text"
                        placeholder="e.g. Md. Abdul Karim"
                        class="w-full rounded-lg border border-[#E2DFD5] px-3.5 py-2.5 text-sm text-[#31512A] placeholder-[#ADADAD] focus:border-[#5B8C51] focus:outline-none focus:ring-2 focus:ring-[#5B8C51]/20"
                      />
                    </div>
                    <div>
                      <label class="block text-xs font-medium text-[#54595F] mb-1" for="farmer-age">Age (Years)</label>
                      <input
                        id="farmer-age"
                        v-model.number="store.profile.value.age"
                        type="number"
                        step="1"
                        min="1"
                        max="120"
                        placeholder="38"
                        class="w-full rounded-lg border border-[#E2DFD5] px-3.5 py-2.5 text-sm text-[#31512A] focus:border-[#5B8C51] focus:outline-none focus:ring-2 focus:ring-[#5B8C51]/20"
                      />
                    </div>
                    <div>
                      <label class="block text-xs font-medium text-[#54595F] mb-1" for="farmer-sex">Sex</label>
                      <select
                        id="farmer-sex"
                        v-model="store.profile.value.sex"
                        class="w-full rounded-lg border border-[#E2DFD5] bg-white px-3.5 py-2.5 text-sm text-[#31512A] focus:border-[#5B8C51] focus:outline-none focus:ring-2 focus:ring-[#5B8C51]/20"
                      >
                        <option v-for="s in sexOptions" :key="s" :value="s">{{ s }}</option>
                      </select>
                    </div>
                    <div class="sm:col-span-2">
                      <label class="block text-xs font-medium text-[#54595F] mb-1" for="farmer-occ">Occupation</label>
                      <select
                        id="farmer-occ"
                        v-model="store.profile.value.occupation"
                        class="w-full rounded-lg border border-[#E2DFD5] bg-white px-3.5 py-2.5 text-sm text-[#31512A] focus:border-[#5B8C51] focus:outline-none focus:ring-2 focus:ring-[#5B8C51]/20"
                      >
                        <option v-for="o in occupations" :key="o" :value="o">{{ o }}</option>
                      </select>
                    </div>
                  </div>
                </div>

                <!-- Field Size with Multi-Unit Converter (Unrestricted any-value decimal input) -->
                <div class="bg-[#F0EFEB] border border-[#E2DFD5] p-4 space-y-3">
                  <div class="flex items-center justify-between gap-2">
                    <div class="flex items-center gap-2 text-sm font-semibold text-[#31512A]">
                      <Ruler class="w-4 h-4 text-[#5B8C51]" />
                      <span>Field Size &amp; Land Unit</span>
                    </div>
                    <span class="text-[11px] text-[#777777]">Enter any land size</span>
                  </div>
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label class="block text-xs font-medium text-[#54595F] mb-1" for="field-size">Total Field Area</label>
                      <input
                        id="field-size"
                        :value="store.profile.value.fieldSize || ''"
                        type="number"
                        inputmode="decimal"
                        step="any"
                        placeholder="e.g. 2, 5.5, 25"
                        class="w-full rounded-lg border border-[#E2DFD5] bg-white px-3.5 py-2.5 text-sm font-bold text-[#31512A] focus:border-[#5B8C51] focus:outline-none focus:ring-2 focus:ring-[#5B8C51]/20"
                        @input="onFieldSizeInput"
                      />
                    </div>
                    <div>
                      <label class="block text-xs font-medium text-[#54595F] mb-1" for="field-unit">Land Unit</label>
                      <select
                        id="field-unit"
                        v-model="store.profile.value.fieldUnit"
                        class="w-full rounded-lg border border-[#E2DFD5] bg-white px-3.5 py-2.5 text-sm text-[#31512A] focus:border-[#5B8C51] focus:outline-none focus:ring-2 focus:ring-[#5B8C51]/20"
                        @change="store.persistToStorage()"
                      >
                        <option v-for="u in areaUnits" :key="u" :value="u">{{ u }}</option>
                      </select>
                    </div>
                  </div>

                  <p v-if="fieldSizeError" class="text-xs font-medium text-[#9D6B34] bg-[#FEF8DB] border border-[#FDD062] px-3 py-1.5 rounded">
                    {{ fieldSizeError }}
                  </p>

                  <div class="grid grid-cols-4 gap-2 pt-1 text-center">
                    <div class="bg-white border border-[#E2DFD5] px-2 py-1.5">
                      <div class="text-[10px] text-[#777777]">Acres</div>
                      <div class="text-xs font-bold text-[#31512A]">{{ convertedArea.acres }}</div>
                    </div>
                    <div class="bg-white border border-[#E2DFD5] px-2 py-1.5">
                      <div class="text-[10px] text-[#777777]">Hectares</div>
                      <div class="text-xs font-bold text-[#31512A]">{{ convertedArea.hectares }}</div>
                    </div>
                    <div class="bg-white border border-[#E2DFD5] px-2 py-1.5">
                      <div class="text-[10px] text-[#777777]">Bigha</div>
                      <div class="text-xs font-bold text-[#31512A]">{{ convertedArea.bigha }}</div>
                    </div>
                    <div class="bg-white border border-[#E2DFD5] px-2 py-1.5">
                      <div class="text-[10px] text-[#777777]">Decimal</div>
                      <div class="text-xs font-bold text-[#31512A]">{{ convertedArea.decimal }}</div>
                    </div>
                  </div>
                </div>
              </div>

              <!-- Right Column: Interactive Map Selection -->
              <div class="lg:col-span-6 space-y-3">
                <div class="flex items-center justify-between">
                  <div class="flex items-center gap-2 text-sm font-semibold text-[#31512A]">
                    <MapPin class="w-4 h-4 text-[#5B8C51]" />
                    <span>Field Location (Tap Map or Choose District)</span>
                  </div>
                  <span class="text-xs font-medium text-[#31512A] bg-[#F3F7F2] border border-[#C7DCC4] px-2.5 py-0.5 rounded-full">
                    {{ store.profile.value.division }} Div.
                  </span>
                </div>

                <ClientOnly>
                  <BangladeshMapPicker
                    :lat="store.profile.value.lat"
                    :lon="store.profile.value.lon"
                    :district="store.profile.value.district"
                    :division="store.profile.value.division"
                    @select-coords="store.setLocationByCoords"
                    @select-district="store.setLocationByDistrict"
                  />
                  <template #fallback>
                    <div class="h-80 bg-[#F0EFEB] border border-[#E2DFD5] flex items-center justify-center text-sm text-[#777777]">
                      Loading Bangladesh interactive map...
                    </div>
                  </template>
                </ClientOnly>

                <!-- Seasonal Water Depth Preview -->
                <div class="bg-[#F3F7F2] border border-[#C7DCC4] p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div class="font-semibold text-[#31512A]">
                    Typical Water Depth in {{ store.profile.value.district }}:
                  </div>
                  <div class="flex items-center gap-3.5">
                    <span class="inline-flex items-center gap-1.5 text-[#31512A]">
                      <span class="w-2 h-2 rounded-full bg-[#ECB41C]"></span>
                      Boro (Dry): <strong>{{ store.districtLiftingDepths.value.boro }} m</strong>
                    </span>
                    <span class="inline-flex items-center gap-1.5 text-[#31512A]">
                      <span class="w-2 h-2 rounded-full bg-[#2EA8DF]"></span>
                      Aus: <strong>{{ store.districtLiftingDepths.value.aus }} m</strong>
                    </span>
                    <span class="inline-flex items-center gap-1.5 text-[#31512A]">
                      <span class="w-2 h-2 rounded-full bg-[#5B8C51]"></span>
                      Aman: <strong>{{ store.districtLiftingDepths.value.aman }} m</strong>
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <!-- Crop Selection -->
            <div class="border-t border-[#E2DFD5] pt-6">
              <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div class="flex items-center gap-2 text-sm font-semibold text-[#31512A]">
                  <Sprout class="w-4 h-4 text-[#5B8C51]" />
                  <span>Which crops do you grow?</span>
                </div>
                <span class="text-xs text-[#777777]">
                  Selected: <strong class="text-[#31512A]">{{ store.profile.value.selectedCrops.join(', ') }}</strong>
                </span>
              </div>

              <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
                <button
                  v-for="crop in store.cropDatabase"
                  :key="crop.id"
                  type="button"
                  class="text-left p-3 border transition-all"
                  :class="
                    store.profile.value.selectedCrops.includes(crop.name)
                      ? 'bg-[#F3F7F2] border-[#5B8C51] ring-1 ring-[#5B8C51]'
                      : 'bg-white border-[#E2DFD5] hover:border-[#5B8C51]'
                  "
                  @click="toggleCrop(crop.name)"
                >
                  <div class="flex items-center justify-between gap-1">
                    <span class="font-serif text-sm text-[#31512A]">{{ crop.name }}</span>
                    <CheckCircle2
                      v-if="store.profile.value.selectedCrops.includes(crop.name)"
                      class="w-4 h-4 text-[#5B8C51] shrink-0"
                    />
                  </div>
                  <div class="text-[11px] text-[#777777] mt-0.5">{{ crop.localName }}</div>
                  <div class="mt-2 flex items-center justify-between text-[10px] text-[#54595F]">
                    <span class="bg-[#F0EFEB] px-1.5 py-0.5 font-medium">Plant: {{ crop.basePlantingDate }}</span>
                  </div>
                </button>
              </div>
            </div>

            <!-- Preferred Machinery -->
            <div v-if="store.dssMode.value === 'pump_plus_tech'" class="border-t border-[#E2DFD5] pt-6">
              <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div class="flex items-center gap-2 text-sm font-semibold text-[#31512A]">
                  <Cpu class="w-4 h-4 text-[#9D6B34]" />
                  <span>Which farm machines would you like to run? (Optional)</span>
                </div>
                <span class="text-xs text-[#777777]">You can change power sizes or add new machines later</span>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <button
                  v-for="m in store.machineries.value"
                  :key="m.id"
                  type="button"
                  class="text-left p-4 border transition-all flex items-start justify-between gap-3"
                  :class="
                    m.selected
                      ? 'bg-[#FEF8DB]/60 border-[#ECB41C] ring-1 ring-[#ECB41C]'
                      : 'bg-white border-[#E2DFD5] hover:border-[#ECB41C]'
                  "
                  @click="store.toggleMachine(m.id)"
                >
                  <div>
                    <div class="flex items-center gap-2">
                      <span class="font-serif text-sm text-[#31512A]">{{ m.name }}</span>
                      <span class="rounded-full bg-[#31512A] text-[#FDD062] px-2.5 py-0.5 text-[11px] font-semibold">
                        {{ m.powerKw }} kW
                      </span>
                    </div>
                    <p class="text-xs text-[#777777] mt-1 line-clamp-2">{{ m.description }}</p>
                  </div>
                  <CheckCircle2
                    class="w-5 h-5 shrink-0 mt-0.5"
                    :class="m.selected ? 'text-[#5B8C51]' : 'text-[#E2DFD5]'"
                  />
                </button>
              </div>
            </div>

            <!-- Submit Footer -->
            <div class="border-t border-[#E2DFD5] pt-6 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div class="flex items-center gap-2 text-xs text-[#54595F]">
                <Sun class="w-4 h-4 text-[#ECB41C] shrink-0" />
                <span>
                  Plan: <strong class="text-[#31512A]">{{ store.dssMode.value === 'pump_plus_tech' ? 'Solar Pump + Farm Machines' : 'Solar Irrigation Pump Only' }}</strong>
                  • {{ store.profile.value.district }} ({{ store.profile.value.fieldSize }} {{ store.profile.value.fieldUnit }})
                </span>
              </div>
              <button
                type="submit"
                class="w-full sm:w-auto sip-btn-primary px-8 py-3.5 text-sm sm:text-base"
              >
                <span>{{ store.dssMode.value === 'pump_plus_tech' ? 'Calculate Pump & Machine Plan' : 'Calculate Solar Pump Size' }}</span>
                <ArrowRight class="w-5 h-5" />
              </button>
            </div>
          </form>
        </div>
      </div>
    </section>

    <SmartSipFooter />
  </div>
</template>
