<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import {
  Droplets,
  Sun,
  Cpu,
  FileText,
  Settings2,
  MapPin,
  Download,
  Zap
} from 'lucide-vue-next'
import { useSmartSipStore, type ActiveTab } from '~/composables/useSmartSipStore'
import SetupLanding from '~/components/SetupLanding.vue'
import SmartSipFooter from '~/components/SmartSipFooter.vue'
import IrrigationTab from '~/components/tabs/IrrigationTab.vue'
import PvSelectionTab from '~/components/tabs/PvSelectionTab.vue'
import MachineryTab from '~/components/tabs/MachineryTab.vue'
import SummaryTab from '~/components/tabs/SummaryTab.vue'

const store = useSmartSipStore()

const deferredInstallPrompt = ref<any>(null)
const canInstallPwa = ref(false)

onMounted(() => {
  if (typeof window !== 'undefined') {
    window.addEventListener('beforeinstallprompt', (e: Event) => {
      e.preventDefault()
      deferredInstallPrompt.value = e
      canInstallPwa.value = true
    })
  }
})

async function installPwa() {
  if (!deferredInstallPrompt.value) return
  deferredInstallPrompt.value.prompt()
  await deferredInstallPrompt.value.userChoice
  deferredInstallPrompt.value = null
  canInstallPwa.value = false
}

const selectedMachineCount = computed(
  () => store.machineries.value.filter(m => m.selected).length
)

const tabs = computed(() => [
  {
    id: 'irrigation' as ActiveTab,
    label: 'Irrigation Scheduling',
    shortLabel: 'Irrigation',
    icon: Droplets,
    badge: `${store.irrigationSchedule.value.allEvents.length}`
  },
  {
    id: 'pv' as ActiveTab,
    label: 'PV & Pump Selection',
    shortLabel: 'PV & Pump',
    icon: Sun,
    badge: `${store.pumpPvSizing.value.actualPvKw} kWp`
  },
  {
    id: 'machinery' as ActiveTab,
    label: 'Machinery & Surplus',
    shortLabel: 'Machinery',
    icon: Cpu,
    badge: store.dssMode.value === 'pump_plus_tech' ? `${selectedMachineCount.value} active` : 'SIP+'
  },
  {
    id: 'summary' as ActiveTab,
    label: 'Summary Report',
    shortLabel: 'Report',
    icon: FileText,
    badge: ''
  }
])
</script>

<template>
  <div class="min-h-screen bg-[#F7F7F7]">
    <!-- FIRST PAGE: Mode Selection + Farmer Profile + Map Picker -->
    <SetupLanding v-if="store.viewMode.value === 'setup'" />

    <!-- MAIN MULTI-TAB DSS DASHBOARD -->
    <div v-else class="min-h-screen flex flex-col pb-16 md:pb-0">
      <!-- Crisp White Sticky Navbar matching smartsipplus.org -->
      <header class="sticky top-0 z-30 bg-white border-b border-[#E2DFD5] shadow-[0_2px_10px_rgba(49,81,42,0.04)] no-print">
        <!-- Top golden-green hairline bar -->
        <div class="h-1 w-full bg-gradient-to-r from-[#31512A] via-[#5B8C51] to-[#FDD062]" />

        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div class="h-18 py-2.5 flex items-center justify-between gap-3">
            <!-- Official Smart SIP+ Logo + Location Context -->
            <div class="flex items-center gap-3 min-w-0">
              <button
                type="button"
                class="shrink-0 hover:opacity-85 transition"
                title="Back to Setup"
                @click="store.viewMode.value = 'setup'"
              >
                <img
                  src="/images/logo-smart-sip.png"
                  alt="Smart SIP+"
                  class="h-12 sm:h-14 w-auto object-contain"
                />
              </button>
              <div class="min-w-0 border-l border-[#E2DFD5] pl-3">
                <div class="flex items-center gap-2">
                  <h1 class="font-serif text-base sm:text-lg text-[#31512A] truncate">Smart SIP+ DSS</h1>
                  <span
                    class="hidden sm:inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold"
                    :class="
                      store.dssMode.value === 'pump_plus_tech'
                        ? 'bg-[#FDD062] text-[#31512A]'
                        : 'bg-[#F3F7F2] text-[#31512A] border border-[#C7DCC4]'
                    "
                  >
                    <Zap v-if="store.dssMode.value === 'pump_plus_tech'" class="w-3 h-3" />
                    {{ store.dssMode.value === 'pump_plus_tech' ? 'SIP+ Full Mode' : 'Pump-Only Mode' }}
                  </span>
                </div>
                <div class="flex items-center gap-1.5 text-[11px] text-[#777777] truncate mt-0.5">
                  <MapPin class="w-3 h-3 text-[#5B8C51] shrink-0" />
                  <span class="font-medium text-[#31512A]">{{ store.profile.value.district }}</span>
                  <span>•</span>
                  <span>{{ store.profile.value.fieldSize }} {{ store.profile.value.fieldUnit }}</span>
                  <span v-if="store.profile.value.name" class="hidden md:inline">• {{ store.profile.value.name }}</span>
                </div>
              </div>
            </div>

            <!-- Right Controls -->
            <div class="flex items-center gap-2 shrink-0">
              <!-- Quick Mode Switcher -->
              <div class="hidden lg:inline-flex rounded-full bg-[#F0EFEB] border border-[#E2DFD5] p-1 text-xs font-medium">
                <button
                  type="button"
                  class="px-3 py-1 rounded-full transition"
                  :class="store.dssMode.value === 'pump_only' ? 'bg-[#31512A] text-white' : 'text-[#54595F] hover:text-[#31512A]'"
                  @click="store.dssMode.value = 'pump_only'; store.persistToStorage()"
                >
                  Pump Only
                </button>
                <button
                  type="button"
                  class="px-3 py-1 rounded-full transition"
                  :class="store.dssMode.value === 'pump_plus_tech' ? 'bg-[#31512A] text-[#FDD062]' : 'text-[#54595F] hover:text-[#31512A]'"
                  @click="store.dssMode.value = 'pump_plus_tech'; store.persistToStorage()"
                >
                  SIP+ Machineries
                </button>
              </div>

              <button
                v-if="canInstallPwa"
                type="button"
                class="inline-flex items-center gap-1.5 rounded-full bg-[#FDD062] hover:bg-[#ECB41C] text-[#31512A] px-3.5 py-2 text-xs font-semibold transition"
                @click="installPwa"
              >
                <Download class="w-3.5 h-3.5" />
                <span class="hidden sm:inline">Install App</span>
              </button>

              <button
                type="button"
                class="sip-btn-outline px-3.5 py-2 text-xs"
                @click="store.viewMode.value = 'setup'"
              >
                <Settings2 class="w-3.5 h-3.5" />
                <span>Edit Setup</span>
              </button>
            </div>
          </div>

          <!-- Desktop Tab Navigation matching smartsipplus.org nav links (#777777 -> #5B8C51 underline) -->
          <nav class="hidden md:flex items-center gap-2 -mb-px overflow-x-auto border-t border-[#F0EFEB]" aria-label="DSS Tabs">
            <button
              v-for="t in tabs"
              :key="t.id"
              type="button"
              class="inline-flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition whitespace-nowrap"
              :class="
                store.activeTab.value === t.id
                  ? 'border-[#5B8C51] text-[#31512A] bg-[#F3F7F2]/60'
                  : 'border-transparent text-[#777777] hover:text-[#5B8C51] hover:border-[#C7DCC4]'
              "
              @click="store.activeTab.value = t.id"
            >
              <component :is="t.icon" class="w-4 h-4" :class="store.activeTab.value === t.id ? 'text-[#5B8C51]' : 'text-[#777777]'" />
              <span>{{ t.label }}</span>
              <span
                v-if="t.badge"
                class="rounded-full px-2 py-0.5 text-[10px] font-semibold"
                :class="
                  store.activeTab.value === t.id
                    ? 'bg-[#31512A] text-[#FDD062]'
                    : 'bg-[#F0EFEB] text-[#54595F]'
                "
              >
                {{ t.badge }}
              </span>
            </button>
          </nav>
        </div>
      </header>

      <!-- Active Tab Content -->
      <main class="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-7">
        <IrrigationTab v-if="store.activeTab.value === 'irrigation'" />
        <PvSelectionTab v-else-if="store.activeTab.value === 'pv'" />
        <MachineryTab v-else-if="store.activeTab.value === 'machinery'" />
        <SummaryTab v-else />
      </main>

      <SmartSipFooter />

      <!-- Mobile Bottom Tab Bar (PWA Friendly) -->
      <nav
        class="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-[#E2DFD5] px-2 py-1.5 grid grid-cols-4 gap-1 shadow-[0_-2px_12px_rgba(49,81,42,0.08)] no-print"
        aria-label="Mobile Navigation"
      >
        <button
          v-for="t in tabs"
          :key="t.id"
          type="button"
          class="flex flex-col items-center justify-center py-1.5 rounded-lg transition"
          :class="
            store.activeTab.value === t.id
              ? 'bg-[#F3F7F2] text-[#31512A] font-semibold border-t-2 border-[#5B8C51]'
              : 'text-[#777777] hover:text-[#5B8C51]'
          "
          @click="store.activeTab.value = t.id"
        >
          <component :is="t.icon" class="w-5 h-5" :class="store.activeTab.value === t.id ? 'text-[#5B8C51]' : ''" />
          <span class="text-[10px] mt-0.5 leading-tight">{{ t.shortLabel }}</span>
        </button>
      </nav>
    </div>
  </div>
</template>
