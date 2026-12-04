import { computed, watch } from 'vue'
import {
  findNearestDistrict,
  getDistrictByName,
  getDistrictLiftingDepths,
  getDivisionFromCoords,
  type SeasonKey
} from '~/data/bangladeshDistricts'
import {
  applyWeatherOverrides,
  BANGLADESH_CLIMATE_FALLBACK,
  buildFallbackDailySeries,
  fetchHistoricalWeather,
  type WeatherDataset
} from '~/utils/weatherService'
import {
  calculateFarmIrrigationSchedule,
  CROP_DATABASE,
  type AreaUnit,
  type IrrigationMethodKey,
  type SoilTypeKey
} from '~/utils/irrigationEngine'
import {
  calculatePumpAndPvCapacity,
  calculateSurplusEnergyBalance,
  findNearestSredaPanels,
  loadSredaPanels,
  type SredaPanelRecord
} from '~/utils/pumpPvEngine'
import {
  ALL_MONTHS,
  createDefaultMachineries,
  evaluateMachineryPortfolio,
  type MachineryCategory,
  type MachineryLoad
} from '~/utils/machineryEngine'

export type DssMode = 'pump_only' | 'pump_plus_tech'
export type ActiveTab = 'irrigation' | 'pv' | 'machinery' | 'summary'

export interface FarmerProfile {
  name: string
  age: number | null
  occupation: string
  sex: string
  lat: number
  lon: number
  district: string
  division: string
  fieldSize: number
  fieldUnit: AreaUnit
  selectedCrops: string[]
}

export interface IrrigationParams {
  weatherYear: number
  irrigationMethod: IrrigationMethodKey
  customEfficiency: number | null
  soilType: SoilTypeKey
  includeEffectiveRainfall: boolean
  plantingDayOffset: number
  paddyPercolationMmDay: number
  windSpeed2m: number
  tempOffsetC: number
  useCustomFao56: boolean
}

export interface PvParams {
  liftingSeason: SeasonKey | 'auto'
  frictionAndDrawdownM: number
  headOverrideM: number | null
  operatingHours: number
  pumpEfficiency: number
  panelWattage: number
  pvToPumpRatio: number
  performanceRatio: number
  customPvKwOverride: number | null
  sredaNearestCount: number
}

const STORAGE_KEY = 'smartsip_dss_state_v1'

function createInitialWeather(lat = 24.7471, lon = 90.4203, year = 2024): WeatherDataset {
  return {
    lat,
    lon,
    year,
    isLiveData: false,
    sourceLabel: 'Bangladesh BMD / FAO-56 Agro-Climatic Reference',
    daily: buildFallbackDailySeries(lat, year),
    monthly: BANGLADESH_CLIMATE_FALLBACK.map(m => ({ ...m }))
  }
}

export function useSmartSipStore() {
  const viewMode = useState<'setup' | 'dashboard'>('smartsip_view', () => 'setup')
  const dssMode = useState<DssMode>('smartsip_mode', () => 'pump_plus_tech')
  const activeTab = useState<ActiveTab>('smartsip_tab', () => 'irrigation')

  const profile = useState<FarmerProfile>('smartsip_profile', () => ({
    name: '',
    age: 38,
    occupation: 'Farmer',
    sex: 'Male',
    lat: 24.7471, // Mymensingh (BAU region default)
    lon: 90.4203,
    district: 'Mymensingh',
    division: 'Mymensingh',
    fieldSize: 2.0,
    fieldUnit: 'Acre',
    selectedCrops: ['Boro', 'T. Aman']
  }))

  const irrigationParams = useState<IrrigationParams>('smartsip_irr_params', () => ({
    weatherYear: 2024,
    irrigationMethod: 'Surface / Flood',
    customEfficiency: null,
    soilType: 'Clay Loam',
    includeEffectiveRainfall: true,
    plantingDayOffset: 0,
    paddyPercolationMmDay: 1.8,
    windSpeed2m: 2.0,
    tempOffsetC: 0,
    useCustomFao56: false
  }))

  const pvParams = useState<PvParams>('smartsip_pv_params', () => ({
    liftingSeason: 'auto',
    frictionAndDrawdownM: 2.5,
    headOverrideM: null,
    operatingHours: 6.0,
    pumpEfficiency: 0.65,
    panelWattage: 550,
    pvToPumpRatio: 2.0,
    performanceRatio: 0.82,
    customPvKwOverride: null,
    sredaNearestCount: 10
  }))

  const machineries = useState<MachineryLoad[]>('smartsip_machineries', () => {
    const list = createDefaultMachineries()
    // Pre-select BAU STR Dryer & EV Charging as sensible defaults for SIP+ mode
    const str = list.find(m => m.id === 'bau_str_dryer')
    const ev = list.find(m => m.id === 'ev_charging')
    if (str) str.selected = true
    if (ev) ev.selected = true
    return list
  })

  const baseWeather = useState<WeatherDataset>('smartsip_weather', () => createInitialWeather())
  const weatherLoading = useState<boolean>('smartsip_weather_loading', () => false)
  const sredaPanels = useState<SredaPanelRecord[]>('smartsip_sreda', () => [])
  const sredaLoaded = useState<boolean>('smartsip_sreda_loaded', () => false)
  const initialized = useState<boolean>('smartsip_initialized', () => false)

  // Hydrate persisted state from localStorage on client
  const hydrateFromStorage = () => {
    if (typeof window === 'undefined' || initialized.value) return
    initialized.value = true
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (raw) {
        const saved = JSON.parse(raw)
        if (saved.dssMode) dssMode.value = saved.dssMode
        if (saved.profile) profile.value = { ...profile.value, ...saved.profile }
        if (saved.irrigationParams) irrigationParams.value = { ...irrigationParams.value, ...saved.irrigationParams }
        if (saved.pvParams) pvParams.value = { ...pvParams.value, ...saved.pvParams }
        if (Array.isArray(saved.machineries) && saved.machineries.length > 0) {
          machineries.value = saved.machineries
        }
      }
    } catch {
      // ignore corrupted storage
    }
    refreshWeather()
    ensureSredaLoaded()
  }

  const persistToStorage = () => {
    if (typeof window === 'undefined') return
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          dssMode: dssMode.value,
          profile: profile.value,
          irrigationParams: irrigationParams.value,
          pvParams: pvParams.value,
          machineries: machineries.value
        })
      )
    } catch {
      // ignore storage quota
    }
  }

  const refreshWeather = async () => {
    if (typeof window === 'undefined') return
    weatherLoading.value = true
    try {
      const ds = await fetchHistoricalWeather(
        profile.value.lat,
        profile.value.lon,
        irrigationParams.value.weatherYear
      )
      baseWeather.value = ds
    } finally {
      weatherLoading.value = false
    }
  }

  const ensureSredaLoaded = async () => {
    if (typeof window === 'undefined' || sredaLoaded.value) return
    sredaLoaded.value = true
    const data = await loadSredaPanels()
    sredaPanels.value = data
  }

  const setLocationByCoords = (lat: number, lon: number) => {
    const nearest = findNearestDistrict(lat, lon)
    profile.value.lat = Math.round(lat * 10000) / 10000
    profile.value.lon = Math.round(lon * 10000) / 10000
    profile.value.district = nearest.name
    profile.value.division = nearest.division || getDivisionFromCoords(lat, lon)
    persistToStorage()
    refreshWeather()
  }

  const setLocationByDistrict = (districtName: string) => {
    const d = getDistrictByName(districtName)
    if (!d) return
    profile.value.district = d.name
    profile.value.division = d.division
    profile.value.lat = d.lat
    profile.value.lon = d.lon
    persistToStorage()
    refreshWeather()
  }

  // Computed Weather with user FAO-56 overrides (wind speed / temp offset)
  const effectiveWeather = computed(() =>
    applyWeatherOverrides(baseWeather.value, {
      windSpeed2m: irrigationParams.value.windSpeed2m,
      tempOffsetC: irrigationParams.value.tempOffsetC,
      useCustomFao56: irrigationParams.value.useCustomFao56
    })
  )

  // Computed District Seasonal Lifting Depths from db/lifting_depth.json
  const districtLiftingDepths = computed(() => getDistrictLiftingDepths(profile.value.district))

  // Computed Farm Irrigation Schedule
  const irrigationSchedule = computed(() =>
    calculateFarmIrrigationSchedule({
      cropNames: profile.value.selectedCrops,
      weather: effectiveWeather.value,
      fieldSize: profile.value.fieldSize,
      fieldUnit: profile.value.fieldUnit,
      irrigationMethod: irrigationParams.value.irrigationMethod,
      customEfficiency: irrigationParams.value.customEfficiency,
      soilType: irrigationParams.value.soilType,
      includeEffectiveRainfall: irrigationParams.value.includeEffectiveRainfall,
      plantingDayOffset: irrigationParams.value.plantingDayOffset,
      paddyPercolationMmDay: irrigationParams.value.paddyPercolationMmDay
    })
  )

  // Active lifting season (auto uses dominant crop season from schedule, or user override)
  const resolvedLiftingSeason = computed<SeasonKey>(() =>
    pvParams.value.liftingSeason === 'auto'
      ? irrigationSchedule.value.dominantSeason
      : pvParams.value.liftingSeason
  )

  const activeStaticLiftingDepthM = computed(
    () => districtLiftingDepths.value[resolvedLiftingSeason.value]
  )

  // Average Peak Sun Hours from location's historical irradiance
  const locationAvgPsh = computed(() => {
    const m = effectiveWeather.value.monthly
    if (!m.length) return 4.5
    const avg = m.reduce((s, r) => s + r.solarRadKwhM2, 0) / m.length
    return Math.round(avg * 100) / 100
  })

  // Computed Pump & PV Capacity Sizing
  const pumpPvSizing = computed(() =>
    calculatePumpAndPvCapacity({
      peakDailyWaterM3: irrigationSchedule.value.peakDailyWaterM3,
      operatingHours: pvParams.value.operatingHours,
      staticLiftingDepthM: activeStaticLiftingDepthM.value,
      frictionAndDrawdownM: pvParams.value.frictionAndDrawdownM,
      headOverrideM: pvParams.value.headOverrideM,
      pumpEfficiency: pvParams.value.pumpEfficiency,
      panelWattage: pvParams.value.panelWattage,
      pvToPumpRatio: pvParams.value.pvToPumpRatio,
      performanceRatio: pvParams.value.performanceRatio,
      customPvKwOverride: pvParams.value.customPvKwOverride,
      avgPeakSunHours: locationAvgPsh.value
    })
  )

  // Computed Monthly & Hourly Surplus Energy Balance
  const energyBalance = computed(() =>
    calculateSurplusEnergyBalance({
      pvCapacityKw: pumpPvSizing.value.actualPvKw,
      pumpSizing: pumpPvSizing.value,
      monthlyClimate: effectiveWeather.value.monthly,
      monthlyIrrigation: irrigationSchedule.value.monthlySummary,
      seasonalLiftingDepths: {
        boro: districtLiftingDepths.value.boro,
        aus: districtLiftingDepths.value.aus,
        aman: districtLiftingDepths.value.aman
      },
      frictionAndDrawdownM: pvParams.value.frictionAndDrawdownM,
      headOverrideM: pvParams.value.headOverrideM,
      performanceRatio: pvParams.value.performanceRatio
    })
  )

  // Computed SREDA Nearest Installed Panels Benchmark
  const sredaBenchmark = computed(() =>
    findNearestSredaPanels(
      sredaPanels.value,
      profile.value.lat,
      profile.value.lon,
      pvParams.value.sredaNearestCount
    )
  )

  // Computed Machinery Feasibility & Surplus Utilization
  const machineryAnalysis = computed(() =>
    evaluateMachineryPortfolio({
      machines: machineries.value,
      energyBalance: energyBalance.value,
      actualPvKw: pumpPvSizing.value.actualPvKw,
      inverterRatingKw: pumpPvSizing.value.inverterRatingKw,
      performanceRatio: pvParams.value.performanceRatio
    })
  )

  // Machinery CRUD actions
  const toggleMachine = (id: string) => {
    const m = machineries.value.find(item => item.id === id)
    if (m) {
      m.selected = !m.selected
      persistToStorage()
    }
  }

  const updateMachine = (id: string, patch: Partial<MachineryLoad>) => {
    const idx = machineries.value.findIndex(item => item.id === id)
    if (idx !== -1) {
      machineries.value[idx] = { ...machineries.value[idx], ...patch }
      persistToStorage()
    }
  }

  const addCustomMachine = (payload: {
    name: string
    category: MachineryCategory
    powerKw: number
    hoursPerDay: number
    quantity: number
    activeMonths: number[]
    description?: string
  }) => {
    const id = `custom_${Date.now()}`
    machineries.value.push({
      id,
      name: payload.name.trim() || 'Custom Agri Load',
      category: payload.category,
      description: payload.description?.trim() || 'User-defined agricultural electrical load powered by surplus PV.',
      defaultPowerKw: payload.powerKw,
      powerKw: payload.powerKw,
      powerPresets: [
        { label: `Half (${Math.max(0.25, Math.round(payload.powerKw * 50) / 100)} kW)`, powerKw: Math.max(0.25, Math.round(payload.powerKw * 50) / 100) },
        { label: `Rated (${payload.powerKw} kW)`, powerKw: payload.powerKw },
        { label: `High (${Math.round(payload.powerKw * 150) / 100} kW)`, powerKw: Math.round(payload.powerKw * 150) / 100 }
      ],
      quantity: Math.max(1, payload.quantity || 1),
      hoursPerDay: Math.max(0.5, payload.hoursPerDay || 4),
      activeMonths: payload.activeMonths.length ? payload.activeMonths : [...ALL_MONTHS],
      selected: true,
      isCustom: true
    })
    persistToStorage()
  }

  const removeCustomMachine = (id: string) => {
    machineries.value = machineries.value.filter(m => m.id !== id)
    persistToStorage()
  }

  const resetAllParameters = () => {
    irrigationParams.value = {
      weatherYear: 2024,
      irrigationMethod: 'Surface / Flood',
      customEfficiency: null,
      soilType: 'Clay Loam',
      includeEffectiveRainfall: true,
      plantingDayOffset: 0,
      paddyPercolationMmDay: 1.8,
      windSpeed2m: 2.0,
      tempOffsetC: 0,
      useCustomFao56: false
    }
    pvParams.value = {
      liftingSeason: 'auto',
      frictionAndDrawdownM: 2.5,
      headOverrideM: null,
      operatingHours: 6.0,
      pumpEfficiency: 0.65,
      panelWattage: 550,
      pvToPumpRatio: 2.0,
      performanceRatio: 0.82,
      customPvKwOverride: null,
      sredaNearestCount: 10
    }
    persistToStorage()
  }

  const enterDashboard = (tab?: ActiveTab) => {
    if (profile.value.selectedCrops.length === 0) {
      profile.value.selectedCrops = ['Boro']
    }
    if (tab) {
      activeTab.value = tab
    } else {
      activeTab.value = 'irrigation'
    }
    viewMode.value = 'dashboard'
    persistToStorage()
  }

  return {
    viewMode,
    dssMode,
    activeTab,
    profile,
    irrigationParams,
    pvParams,
    machineries,
    baseWeather,
    effectiveWeather,
    weatherLoading,
    sredaPanels,
    districtLiftingDepths,
    resolvedLiftingSeason,
    activeStaticLiftingDepthM,
    locationAvgPsh,
    irrigationSchedule,
    pumpPvSizing,
    energyBalance,
    sredaBenchmark,
    machineryAnalysis,
    cropDatabase: CROP_DATABASE,
    hydrateFromStorage,
    persistToStorage,
    refreshWeather,
    ensureSredaLoaded,
    setLocationByCoords,
    setLocationByDistrict,
    toggleMachine,
    updateMachine,
    addCustomMachine,
    removeCustomMachine,
    resetAllParameters,
    enterDashboard
  }
}
