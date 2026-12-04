/**
 * Solar PV & Pump Capacity Selection + SREDA Nearest Panel Benchmark + Irradiance-to-PV Surplus Energy Engine
 * Faithfully converted from pump_pv_service.py and pv_selector.py, enhanced with seasonal district lifting depth
 * from db/lifting_depth.json and irradiance-to-PV power/surplus equations.
 */
import { haversineKm, type SeasonKey } from '~/data/bangladeshDistricts'
import type { MonthlyClimateRecord } from './weatherService'
import type { MonthlyIrrigationRow } from './irrigationEngine'

/** Standard commercial pump sizes (Horsepower) from pump_pv_service.py */
export const STANDARD_PUMP_HP = [0.5, 1.0, 1.5, 2.0, 3.0, 5.0, 7.5, 10.0, 15.0, 20.0, 25.0, 30.0]

export interface PumpPvInputs {
  peakDailyWaterM3: number
  operatingHours?: number // default 6.0 hr/day
  staticLiftingDepthM: number // seasonal district lifting depth from db/lifting_depth.json
  frictionAndDrawdownM?: number // additional drawdown + pipe friction + delivery head (default 2.5m)
  headOverrideM?: number | null // optional direct user Total Dynamic Head override
  pumpEfficiency?: number // default 0.65
  panelWattage?: number // default 550 W
  pvToPumpRatio?: number // default 2.0 (strictly 2x from pump_pv_service.py, tweakable)
  performanceRatio?: number // default 0.82 (from pump_pv_service.py)
  customPvKwOverride?: number | null // optional user override if upsizing PV for machinery
  avgPeakSunHours?: number // default 4.5 or derived from location irradiance
}

export interface PumpPvSizingResult {
  flowRateM3Hr: number
  flowRateLps: number
  flowRateGpm: number
  staticLiftingDepthM: number
  frictionAndDrawdownM: number
  totalDynamicHeadM: number
  operatingHours: number
  pumpEfficiencyPct: number
  hydPowerKw: number
  pumpPowerKw: number
  pumpPowerHp: number
  recommendedPumpHp: number
  recommendedPumpKw: number
  pvCapacityCalculatedKw: number
  pvCapacityStandardKw: number
  pvToPumpRatio: number
  panelWattage: number
  numPanels: number
  actualPvKw: number
  isCustomPvOverride: boolean
  arrayAreaM2: number
  inverterRatingKw: number
  inverterRatingHp: number
  performanceRatio: number
  dailyEnergyKwh: number
}

/**
 * Ported faithfully from pump_pv_service.py::calculate_pump_and_pv_capacity
 */
export function calculatePumpAndPvCapacity(inputs: PumpPvInputs): PumpPvSizingResult {
  const peakDailyWaterM3 = inputs.peakDailyWaterM3 > 0 ? inputs.peakDailyWaterM3 : 5.0
  const operatingHours = Math.max(1.0, Number(inputs.operatingHours ?? 6.0))
  const staticLiftingDepthM = Math.max(0.5, Number(inputs.staticLiftingDepthM ?? 6.0))
  const frictionAndDrawdownM = Math.max(0, Number(inputs.frictionAndDrawdownM ?? 2.5))
  const headMeters =
    inputs.headOverrideM !== null && inputs.headOverrideM !== undefined && inputs.headOverrideM > 0
      ? Math.max(1.0, Number(inputs.headOverrideM))
      : Math.max(1.0, staticLiftingDepthM + frictionAndDrawdownM)

  const pumpEfficiency = Math.max(0.2, Math.min(0.95, Number(inputs.pumpEfficiency ?? 0.65)))
  const panelWattage = Math.max(100, Number(inputs.panelWattage ?? 550))
  const pvToPumpRatio = Math.max(1.2, Math.min(4.0, Number(inputs.pvToPumpRatio ?? 2.0)))
  const performanceRatio = Math.max(0.6, Math.min(0.92, Number(inputs.performanceRatio ?? 0.82)))
  const psh = Math.max(2.5, Number(inputs.avgPeakSunHours ?? 4.5))

  // 1. Flow Rate Required
  const flowRateM3Hr = peakDailyWaterM3 / operatingHours
  const flowRateLps = (flowRateM3Hr * 1000.0) / 3600.0
  const flowRateGpm = flowRateM3Hr * 4.40287

  // 2. Hydraulic Power (Theoretical Water Power)
  // P_hyd (kW) = (rho * g * Q * H) / 1000 = (9.81 * Q(m3/hr) * H(m)) / 3600
  const hydPowerKw = (9.81 * flowRateM3Hr * headMeters) / 3600.0

  // 3. Pump Motor Power (Pump Capacity)
  const pumpPowerKw = hydPowerKw / pumpEfficiency
  const pumpPowerHp = pumpPowerKw / 0.7457

  // Match with nearest standard commercial pump rating (scales smoothly beyond 30 HP for large schemes)
  let standardHp: number
  const matched = STANDARD_PUMP_HP.find(hp => hp >= pumpPowerHp)
  if (matched !== undefined) {
    standardHp = matched
  } else {
    standardHp = Math.ceil(pumpPowerHp / 5) * 5
  }

  const recommendedPumpKw = Math.round(standardHp * 0.7457 * 100) / 100
  const pvCapacityCalculatedKw = Math.round(pumpPowerKw * pvToPumpRatio * 100) / 100
  const pvCapacityStandardKw = Math.round(recommendedPumpKw * pvToPumpRatio * 100) / 100

  // 5. Solar Module Configuration
  const targetPvKw =
    inputs.customPvKwOverride && inputs.customPvKwOverride > 0
      ? inputs.customPvKwOverride
      : pvCapacityStandardKw
  const numPanels = Math.ceil((targetPvKw * 1000.0) / panelWattage)
  const actualPvKw = Math.round(((numPanels * panelWattage) / 1000.0) * 100) / 100

  // Array footprint area (~200 W/m² efficiency for modern mono-PERC modules)
  const arrayAreaM2 = Math.round(((actualPvKw * 1000.0) / 200.0) * 10) / 10

  // Recommended Solar Inverter / VFD Controller Rating (1.25x pump rating or 0.9x PV if upsized)
  const inverterRatingKw = Math.round(Math.max(recommendedPumpKw * 1.25, actualPvKw * 0.85) * 100) / 100
  const inverterRatingHp = Math.round((inverterRatingKw / 0.7457) * 10) / 10

  // Daily estimated solar energy generation
  const dailyEnergyKwh = Math.round(actualPvKw * psh * performanceRatio * 100) / 100

  return {
    flowRateM3Hr: Math.round(flowRateM3Hr * 100) / 100,
    flowRateLps: Math.round(flowRateLps * 100) / 100,
    flowRateGpm: Math.round(flowRateGpm * 10) / 10,
    staticLiftingDepthM: Math.round(staticLiftingDepthM * 100) / 100,
    frictionAndDrawdownM: Math.round(frictionAndDrawdownM * 100) / 100,
    totalDynamicHeadM: Math.round(headMeters * 10) / 10,
    operatingHours: Math.round(operatingHours * 10) / 10,
    pumpEfficiencyPct: Math.round(pumpEfficiency * 1000) / 10,
    hydPowerKw: Math.round(hydPowerKw * 100) / 100,
    pumpPowerKw: Math.round(pumpPowerKw * 100) / 100,
    pumpPowerHp: Math.round(pumpPowerHp * 100) / 100,
    recommendedPumpHp: standardHp,
    recommendedPumpKw,
    pvCapacityCalculatedKw,
    pvCapacityStandardKw,
    pvToPumpRatio,
    panelWattage,
    numPanels,
    actualPvKw,
    isCustomPvOverride: Boolean(inputs.customPvKwOverride && inputs.customPvKwOverride > 0),
    arrayAreaM2,
    inverterRatingKw,
    inverterRatingHp,
    performanceRatio,
    dailyEnergyKwh
  }
}

/* =========================================================================
 * Irradiance-to-PV Power & Monthly / Hourly Surplus Energy Balance
 * ========================================================================= */

export interface MonthlyEnergyBalanceRow {
  month: number
  monthAbbr: string
  daysInMonth: number
  solarIrradianceKwhM2: number
  tAmbMeanC: number
  tCellMeanC: number
  tempDeratingFactor: number
  pvDailyGenKwh: number
  pvMonthlyGenKwh: number
  irrigationWaterM3: number
  pumpRunHoursMonth: number
  pumpEnergyMonthKwh: number
  surplusMonthKwh: number
  surplusDailyAvgKwh: number
  surplusRatioPct: number
  season: SeasonKey
  seasonalHeadM: number
}

export interface HourlyPowerPoint {
  hour: number
  label: string
  irradianceWm2: number
  pvOutputKw: number
  pumpLoadKw: number
  surplusPowerKw: number
}

export interface EnergyBalanceSummary {
  monthly: MonthlyEnergyBalanceRow[]
  annualPvGenKwh: number
  annualPumpEnergyKwh: number
  annualSurplusKwh: number
  annualSurplusPct: number
  dailyAvgPvGenKwh: number
  dailyAvgSurplusKwh: number
  peakOutputPowerKw: number
  representativeHourlyProfile: HourlyPowerPoint[]
}

/**
 * Computes monthly PV generation from irradiance (with NOCT cell temperature derating),
 * seasonal pumping energy (accounting for Boro/Aus/Aman lifting depth per month!),
 * and exact surplus energy available for productive agricultural machinery.
 */
export function calculateSurplusEnergyBalance(params: {
  pvCapacityKw: number
  pumpSizing: PumpPvSizingResult
  monthlyClimate: MonthlyClimateRecord[]
  monthlyIrrigation: MonthlyIrrigationRow[]
  seasonalLiftingDepths: { boro: number; aus: number; aman: number }
  frictionAndDrawdownM: number
  headOverrideM?: number | null
  performanceRatio?: number
  tempCoeffPerC?: number // default -0.004 /°C (mono-Si)
  noctC?: number // default 45°C
}): EnergyBalanceSummary {
  const {
    pvCapacityKw,
    pumpSizing,
    monthlyClimate,
    monthlyIrrigation,
    seasonalLiftingDepths,
    frictionAndDrawdownM,
    headOverrideM,
    performanceRatio = 0.82,
    tempCoeffPerC = -0.004,
    noctC = 45
  } = params

  const pumpEff = pumpSizing.pumpEfficiencyPct / 100
  const irrByMonth = new Map<number, MonthlyIrrigationRow>()
  for (const r of monthlyIrrigation) {
    irrByMonth.set(r.month, r)
  }

  // Map calendar month -> Bangladesh hydrological season for seasonal lifting depth
  const getMonthSeason = (month: number): SeasonKey => {
    if (month >= 4 && month <= 6) return 'aus' // Apr-Jun
    if (month >= 7 && month <= 10) return 'aman' // Jul-Oct (monsoon high water table)
    return 'boro' // Nov-Mar (dry season deeper water table)
  }

  const monthly: MonthlyEnergyBalanceRow[] = []
  let annualPvGenKwh = 0
  let annualPumpEnergyKwh = 0
  let annualSurplusKwh = 0

  for (const clim of monthlyClimate) {
    const irr = irrByMonth.get(clim.month)
    const waterM3 = irr?.waterM3 ?? 0
    const season = getMonthSeason(clim.month)
    const seasonalStaticHead = seasonalLiftingDepths[season]
    const seasonalHeadM =
      headOverrideM && headOverrideM > 0 ? headOverrideM : seasonalStaticHead + frictionAndDrawdownM

    // Irradiance-to-PV equation with NOCT cell temperature derating:
    // T_cell = T_amb + ((NOCT - 20) / 800) * G_eff
    // E_pv_day = P_pv * (H_sol / G_stc) * PR * (1 + gamma * (T_cell - 25))
    const tAmbMeanC = (clim.tmax + clim.tmin) / 2
    // Effective daytime irradiance G_eff (W/m²) ≈ (H_sol kWh/m² / 8.5 effective daylight hrs) * 1000
    const gEffWm2 = (clim.solarRadKwhM2 / 8.5) * 1000
    const tCellMeanC = tAmbMeanC + ((noctC - 20) / 800) * gEffWm2
    const tempDeratingFactor = Math.max(0.78, Math.min(1.05, 1 + tempCoeffPerC * (tCellMeanC - 25)))

    const pvDailyGenKwh = pvCapacityKw * clim.solarRadKwhM2 * performanceRatio * tempDeratingFactor
    const pvMonthlyGenKwh = pvDailyGenKwh * clim.daysInMonth

    // Pumping electrical energy required for month's irrigation volume (kWh):
    // E_pump = (rho * g * V_m3 * H_m) / (3.6e6 * eta_pump) = (9.81 * V_m3 * H_m) / (3600 * eta_pump)
    const hydraulicKwh = (9.81 * waterM3 * seasonalHeadM) / 3600.0
    const pumpEnergyMonthKwh = waterM3 > 0 ? hydraulicKwh / pumpEff : 0
    const pumpRunHoursMonth = pumpSizing.flowRateM3Hr > 0 ? waterM3 / pumpSizing.flowRateM3Hr : 0

    const surplusMonthKwh = Math.max(0, pvMonthlyGenKwh - pumpEnergyMonthKwh)
    const surplusDailyAvgKwh = surplusMonthKwh / clim.daysInMonth
    const surplusRatioPct = pvMonthlyGenKwh > 0 ? (surplusMonthKwh / pvMonthlyGenKwh) * 100 : 0

    annualPvGenKwh += pvMonthlyGenKwh
    annualPumpEnergyKwh += pumpEnergyMonthKwh
    annualSurplusKwh += surplusMonthKwh

    monthly.push({
      month: clim.month,
      monthAbbr: clim.monthAbbr,
      daysInMonth: clim.daysInMonth,
      solarIrradianceKwhM2: clim.solarRadKwhM2,
      tAmbMeanC: Math.round(tAmbMeanC * 10) / 10,
      tCellMeanC: Math.round(tCellMeanC * 10) / 10,
      tempDeratingFactor: Math.round(tempDeratingFactor * 1000) / 1000,
      pvDailyGenKwh: Math.round(pvDailyGenKwh * 100) / 100,
      pvMonthlyGenKwh: Math.round(pvMonthlyGenKwh * 10) / 10,
      irrigationWaterM3: Math.round(waterM3 * 10) / 10,
      pumpRunHoursMonth: Math.round(pumpRunHoursMonth * 10) / 10,
      pumpEnergyMonthKwh: Math.round(pumpEnergyMonthKwh * 10) / 10,
      surplusMonthKwh: Math.round(surplusMonthKwh * 10) / 10,
      surplusDailyAvgKwh: Math.round(surplusDailyAvgKwh * 100) / 100,
      surplusRatioPct: Math.round(surplusRatioPct * 10) / 10,
      season,
      seasonalHeadM: Math.round(seasonalHeadM * 10) / 10
    })
  }

  // Representative clear-sky hourly curve (6:00 - 18:00) using average Bangladesh irradiance
  const avgDailyIrrKwh =
    monthlyClimate.reduce((s, m) => s + m.solarRadKwhM2, 0) / Math.max(1, monthlyClimate.length)
  // Sine bell curve over 12 daylight hours (6..18): integral of sin(pi*(h-6)/12) from 6 to 18 is 24/pi ≈ 7.6394
  const peakIrrWm2 = (avgDailyIrrKwh * 1000) / (24 / Math.PI)
  const representativeHourlyProfile: HourlyPowerPoint[] = []
  let peakOutputPowerKw = 0

  // Assume pump runs during morning/midday irrigation window (e.g. 09:00–13:00 on an irrigation day)
  const avgDailyPumpHrs = Math.min(6, annualPumpEnergyKwh / (365 * Math.max(0.2, pumpSizing.recommendedPumpKw)))
  const pumpStartHour = 9
  const pumpEndHour = 9 + Math.max(1.5, Math.round(avgDailyPumpHrs * 2) / 2)

  for (let h = 6; h <= 18; h++) {
    const sinVal = Math.max(0, Math.sin((Math.PI * (h - 6)) / 12))
    const irrWm2 = Math.round(peakIrrWm2 * sinVal)
    const tCell = 30 + ((noctC - 20) / 800) * irrWm2
    const tDerate = 1 + tempCoeffPerC * (tCell - 25)
    const pvKw = Math.max(0, Math.round(pvCapacityKw * (irrWm2 / 1000) * performanceRatio * tDerate * 100) / 100)
    if (pvKw > peakOutputPowerKw) peakOutputPowerKw = pvKw

    const isPumping = h >= pumpStartHour && h < pumpEndHour && pvKw >= pumpSizing.pumpPowerKw * 0.6
    const pumpKw = isPumping ? Math.min(pvKw, pumpSizing.recommendedPumpKw) : 0
    const surplusKw = Math.max(0, Math.round((pvKw - pumpKw) * 100) / 100)

    representativeHourlyProfile.push({
      hour: h,
      label: `${String(h).padStart(2, '0')}:00`,
      irradianceWm2: irrWm2,
      pvOutputKw: pvKw,
      pumpLoadKw: Math.round(pumpKw * 100) / 100,
      surplusPowerKw: surplusKw
    })
  }

  return {
    monthly,
    annualPvGenKwh: Math.round(annualPvGenKwh * 10) / 10,
    annualPumpEnergyKwh: Math.round(annualPumpEnergyKwh * 10) / 10,
    annualSurplusKwh: Math.round(annualSurplusKwh * 10) / 10,
    annualSurplusPct: annualPvGenKwh > 0 ? Math.round((annualSurplusKwh / annualPvGenKwh) * 1000) / 10 : 0,
    dailyAvgPvGenKwh: Math.round((annualPvGenKwh / 365) * 100) / 100,
    dailyAvgSurplusKwh: Math.round((annualSurplusKwh / 365) * 100) / 100,
    peakOutputPowerKw: Math.round(peakOutputPowerKw * 100) / 100,
    representativeHourlyProfile
  }
}

/* =========================================================================
 * SREDA Nearest Installed Solar Panels Benchmark (from pv_selector.py)
 * ========================================================================= */

export interface SredaPanelRecord {
  kid: string
  dcCapacityKw: number
  agency: string
  division: string
  district: string
  upazila: string
  lat: number
  lon: number
  distanceKm?: number
}

export interface SredaBenchmarkResult {
  nearest: SredaPanelRecord[]
  quartiles: {
    q1: number
    median: number
    q3: number
    min: number
    max: number
    mean: number
  }
  recommendedRange: {
    minCapacity: number
    maxCapacity: number
  }
}

let cachedSredaPanels: SredaPanelRecord[] | null = null

export async function loadSredaPanels(): Promise<SredaPanelRecord[]> {
  if (cachedSredaPanels) return cachedSredaPanels
  try {
    const resp = await fetch('/data/sreda_panels.json')
    if (!resp.ok) return []
    const raw = (await resp.json()) as [string, number, string, string, string, string, number, number][]
    cachedSredaPanels = raw.map(r => ({
      kid: r[0],
      dcCapacityKw: r[1],
      agency: r[2],
      division: r[3],
      district: r[4],
      upazila: r[5],
      lat: r[6],
      lon: r[7]
    }))
    return cachedSredaPanels
  } catch {
    return []
  }
}

function quantile(sorted: number[], q: number): number {
  if (!sorted.length) return 0
  const pos = (sorted.length - 1) * q
  const base = Math.floor(pos)
  const rest = pos - base
  if (sorted[base + 1] !== undefined) {
    return sorted[base] + rest * (sorted[base + 1] - sorted[base])
  }
  return sorted[base]
}

/**
 * Ported faithfully from pv_selector.py::find_nearest_panels + capacity_quartiles + capacity_range
 */
export function findNearestSredaPanels(
  panels: SredaPanelRecord[],
  userLat: number,
  userLon: number,
  n: number = 10
): SredaBenchmarkResult {
  if (!panels.length) {
    return {
      nearest: [],
      quartiles: { q1: 0, median: 0, q3: 0, min: 0, max: 0, mean: 0 },
      recommendedRange: { minCapacity: 0, maxCapacity: 0 }
    }
  }

  const withDist = panels
    .map(p => ({
      ...p,
      distanceKm: Math.round(haversineKm(userLat, userLon, p.lat, p.lon) * 100) / 100
    }))
    .sort((a, b) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0))
    .slice(0, n)

  const caps = withDist
    .map(p => p.dcCapacityKw)
    .filter(c => Number.isFinite(c) && c > 0)
    .sort((a, b) => a - b)

  const q1 = Math.round(quantile(caps, 0.25) * 100) / 100
  const median = Math.round(quantile(caps, 0.5) * 100) / 100
  const q3 = Math.round(quantile(caps, 0.75) * 100) / 100
  const min = caps[0] ?? 0
  const max = caps[caps.length - 1] ?? 0
  const mean = caps.length ? Math.round((caps.reduce((a, b) => a + b, 0) / caps.length) * 100) / 100 : 0

  return {
    nearest: withDist,
    quartiles: { q1, median, q3, min, max, mean },
    recommendedRange: { minCapacity: q1, maxCapacity: q3 }
  }
}
