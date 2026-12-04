/**
 * FAO-56 Crop Water Requirement & Irrigation Scheduling Engine
 * Uses db/crop_coefficients.json directly + USDA-SCS effective rainfall + root-zone soil water balance.
 */
import cropCoefficientsRaw from '~/db/crop_coefficients.json'
import type { SeasonKey } from '~/data/bangladeshDistricts'
import { MONTHS_ABBR, type DailyWeatherRecord, type MonthlyClimateRecord, type WeatherDataset } from './weatherService'

export interface RawCropEntry {
  crop: string
  base_case_planting_date: string
  crop_coefficients: {
    initial_stage: number
    mid_season: number
    end: number
  }
}

export interface CropProfile {
  id: string
  name: string
  localName: string
  season: SeasonKey
  seasonLabel: string
  basePlantingDate: string // e.g. "22 November"
  plantingMonth: number // 1..12
  plantingDay: number // 1..31
  kc: {
    initial: number
    mid: number
    end: number
  }
  /** FAO-56 growth stage durations in days: [Initial, Development, Mid-season, Late] */
  stageDurations: [number, number, number, number]
  totalDurationDays: number
  rootDepthM: number
  depletionFraction: number // FAO-56 p factor
  isPaddy: boolean
}

export type AreaUnit =
  | 'Acre'
  | 'Hectare'
  | 'Bigha (33 Decimal)'
  | 'Decimal / Shotok'
  | 'Katha'
  | 'Kani (40 Decimal)'
  | 'Square Meter (m²)'

/** Unit conversion constants to square meters (m²) */
export const AREA_CONVERSIONS: Record<AreaUnit, number> = {
  Acre: 4046.85642,
  Hectare: 10000.0,
  'Bigha (33 Decimal)': 1335.4626,
  'Decimal / Shotok': 40.46856,
  Katha: 66.89019,
  'Kani (40 Decimal)': 1618.74257,
  'Square Meter (m²)': 1.0
}

export type IrrigationMethodKey =
  | 'Surface / Flood'
  | 'AWD (Alternate Wetting & Drying)'
  | 'Furrow / Raised Bed'
  | 'Sprinkler Irrigation'
  | 'Drip / Micro-Irrigation'

export const IRRIGATION_EFFICIENCIES: Record<IrrigationMethodKey, number> = {
  'Surface / Flood': 0.65,
  'AWD (Alternate Wetting & Drying)': 0.76,
  'Furrow / Raised Bed': 0.7,
  'Sprinkler Irrigation': 0.78,
  'Drip / Micro-Irrigation': 0.88
}

export type SoilTypeKey = 'Clay' | 'Clay Loam' | 'Loam' | 'Sandy Loam'

/** Total Available Water (TAW) in mm per meter of root depth (FAO-56 Table 19) */
export const SOIL_TAW_MM_PER_M: Record<SoilTypeKey, number> = {
  Clay: 180,
  'Clay Loam': 160,
  Loam: 145,
  'Sandy Loam': 110
}

const MONTH_NAME_MAP: Record<string, number> = {
  january: 1,
  february: 2,
  march: 3,
  april: 4,
  may: 5,
  june: 6,
  july: 7,
  august: 8,
  september: 9,
  october: 10,
  november: 11,
  december: 12
}

const CROP_AGRONOMY_META: Record<
  string,
  {
    localName: string
    season: SeasonKey
    seasonLabel: string
    stageDurations: [number, number, number, number]
    rootDepthM: number
    depletionFraction: number
    isPaddy: boolean
  }
> = {
  'T. Aus': {
    localName: 'Ropa Aus Dhan',
    season: 'aus',
    seasonLabel: 'Aus (Kharif-I)',
    stageDurations: [20, 25, 40, 25],
    rootDepthM: 0.45,
    depletionFraction: 0.25,
    isPaddy: true
  },
  'T. Aman': {
    localName: 'Ropa Aman Dhan',
    season: 'aman',
    seasonLabel: 'Aman (Kharif-II)',
    stageDurations: [25, 30, 45, 25],
    rootDepthM: 0.45,
    depletionFraction: 0.25,
    isPaddy: true
  },
  Boro: {
    localName: 'Boro Dhan',
    season: 'boro',
    seasonLabel: 'Boro (Dry / Rabi)',
    stageDurations: [30, 30, 50, 30],
    rootDepthM: 0.5,
    depletionFraction: 0.25,
    isPaddy: true
  },
  Wheat: {
    localName: 'Gom',
    season: 'boro',
    seasonLabel: 'Rabi',
    stageDurations: [20, 30, 40, 25],
    rootDepthM: 0.9,
    depletionFraction: 0.55,
    isPaddy: false
  },
  Maize: {
    localName: 'Bhutta',
    season: 'boro',
    seasonLabel: 'Rabi',
    stageDurations: [20, 35, 40, 30],
    rootDepthM: 1.0,
    depletionFraction: 0.55,
    isPaddy: false
  },
  'Potato/tomato': {
    localName: 'Alu / Tomato',
    season: 'boro',
    seasonLabel: 'Rabi',
    stageDurations: [25, 30, 35, 20],
    rootDepthM: 0.6,
    depletionFraction: 0.35,
    isPaddy: false
  },
  Pulses: {
    localName: 'Dal (Lentil / Mung)',
    season: 'boro',
    seasonLabel: 'Rabi',
    stageDurations: [15, 25, 35, 20],
    rootDepthM: 0.7,
    depletionFraction: 0.45,
    isPaddy: false
  },
  Oilseeds: {
    localName: 'Sorisha / Mustard',
    season: 'boro',
    seasonLabel: 'Rabi',
    stageDurations: [20, 25, 35, 20],
    rootDepthM: 0.8,
    depletionFraction: 0.5,
    isPaddy: false
  },
  Sunflower: {
    localName: 'Surjomukhi',
    season: 'boro',
    seasonLabel: 'Rabi',
    stageDurations: [25, 30, 40, 20],
    rootDepthM: 1.0,
    depletionFraction: 0.45,
    isPaddy: false
  },
  'Winter vegetables': {
    localName: 'Sheetkalin Shabji',
    season: 'boro',
    seasonLabel: 'Rabi',
    stageDurations: [20, 30, 35, 20],
    rootDepthM: 0.55,
    depletionFraction: 0.35,
    isPaddy: false
  }
}

function parsePlantingDate(str: string): { month: number; day: number } {
  const parts = str.trim().split(/\s+/)
  const day = Number(parts[0]) || 1
  const month = MONTH_NAME_MAP[(parts[1] || 'november').toLowerCase()] || 11
  return { month, day }
}

/**
 * Loads and enriches all crops directly from db/crop_coefficients.json
 */
export const CROP_DATABASE: CropProfile[] = (cropCoefficientsRaw.crops as RawCropEntry[]).map(c => {
  const { month, day } = parsePlantingDate(c.base_case_planting_date)
  const meta = CROP_AGRONOMY_META[c.crop] || {
    localName: c.crop,
    season: 'boro' as SeasonKey,
    seasonLabel: 'Rabi',
    stageDurations: [20, 30, 40, 25] as [number, number, number, number],
    rootDepthM: 0.7,
    depletionFraction: 0.45,
    isPaddy: false
  }
  const totalDurationDays = meta.stageDurations.reduce((a, b) => a + b, 0)
  return {
    id: c.crop.toLowerCase().replace(/[^a-z0-9]+/g, '_'),
    name: c.crop,
    localName: meta.localName,
    season: meta.season,
    seasonLabel: meta.seasonLabel,
    basePlantingDate: c.base_case_planting_date,
    plantingMonth: month,
    plantingDay: day,
    kc: {
      initial: c.crop_coefficients.initial_stage,
      mid: c.crop_coefficients.mid_season,
      end: c.crop_coefficients.end
    },
    stageDurations: meta.stageDurations,
    totalDurationDays,
    rootDepthM: meta.rootDepthM,
    depletionFraction: meta.depletionFraction,
    isPaddy: meta.isPaddy
  }
})

export function getCropByNameOrId(key: string): CropProfile {
  return (
    CROP_DATABASE.find(c => c.id === key || c.name.toLowerCase() === key.toLowerCase()) ||
    CROP_DATABASE.find(c => c.name === 'Boro') ||
    CROP_DATABASE[0]
  )
}

export function convertAreaToSqm(value: number, unit: AreaUnit): number {
  const factor = AREA_CONVERSIONS[unit] ?? 4046.85642
  return Math.max(0.01, Number(value) || 0) * factor
}

export function convertSqmToAllUnits(sqm: number) {
  return {
    sqm: Math.round(sqm),
    acres: Math.round((sqm / AREA_CONVERSIONS.Acre) * 100) / 100,
    hectares: Math.round((sqm / AREA_CONVERSIONS.Hectare) * 100) / 100,
    bigha: Math.round((sqm / AREA_CONVERSIONS['Bigha (33 Decimal)']) * 100) / 100,
    decimal: Math.round((sqm / AREA_CONVERSIONS['Decimal / Shotok']) * 10) / 10
  }
}

/**
 * USDA-SCS Monthly Effective Rainfall (Pe) in mm
 * Ported directly from irrigation_service.py
 */
export function calculateEffectiveRainfallMonthly(rainMm: number): number {
  if (rainMm <= 0) return 0
  const pe = rainMm > 75 ? Math.max(0, rainMm * 0.8 - 25.0) : Math.max(0, rainMm * 0.6 - 10.0)
  return Math.min(pe, rainMm)
}

/**
 * Daily effective rainfall for soil water balance (FAO-56 / USDA daily threshold)
 */
export function calculateEffectiveRainfallDaily(rainMm: number): number {
  if (rainMm < 2.0) return 0 // Light showers evaporate before entering root zone
  return Math.min(rainMm * 0.8, 55) // Excess above 55mm/day runs off or deep-percolates
}

/**
 * Computes daily crop coefficient Kc(dap) using FAO-56 4-stage piecewise linear curve
 */
export function getCropKcAtDay(crop: CropProfile, dap: number): { kc: number; stage: 'Initial' | 'Development' | 'Mid-Season' | 'Late Season' } {
  const [lIni, lDev, lMid, lLate] = crop.stageDurations
  if (dap <= lIni) {
    return { kc: crop.kc.initial, stage: 'Initial' }
  }
  if (dap <= lIni + lDev) {
    const frac = (dap - lIni) / Math.max(1, lDev)
    return {
      kc: crop.kc.initial + frac * (crop.kc.mid - crop.kc.initial),
      stage: 'Development'
    }
  }
  if (dap <= lIni + lDev + lMid) {
    return { kc: crop.kc.mid, stage: 'Mid-Season' }
  }
  const frac = Math.min(1, (dap - lIni - lDev - lMid) / Math.max(1, lLate))
  return {
    kc: crop.kc.mid + frac * (crop.kc.end - crop.kc.mid),
    stage: 'Late Season'
  }
}

export interface IrrigationEvent {
  eventNo: number
  cropName: string
  dateLabel: string // e.g. "12 Dec"
  month: number
  monthAbbr: string
  daysAfterPlanting: number
  stage: 'Initial' | 'Development' | 'Mid-Season' | 'Late Season'
  kc: number
  netDepthMm: number
  grossDepthMm: number
  volumeM3: number
  volumeLiters: number
}

export interface MonthlyIrrigationRow {
  month: number
  monthAbbr: string
  et0Mm: number
  kcAvg: number
  etcMm: number
  rainMm: number
  peMm: number
  nirMm: number
  girMm: number
  waterM3: number
  waterLiters: number
  irrigationEvents: number
  activeCrops: string[]
}

export interface CropIrrigationResult {
  crop: CropProfile
  plantingDateLabel: string
  harvestDateLabel: string
  totalEtcMm: number
  totalRainMm: number
  totalPeMm: number
  totalNirMm: number
  totalGirMm: number
  totalWaterM3: number
  peakMonth: string
  peakMonthlyGirMm: number
  peakDailyWaterM3: number
  events: IrrigationEvent[]
  stageBreakdown: {
    stage: string
    days: number
    kcAvg: number
    girMm: number
    waterM3: number
    eventsCount: number
  }[]
  monthlyByCrop: MonthlyIrrigationRow[]
}

export interface FarmIrrigationSchedule {
  fieldSqm: number
  fieldAcres: number
  fieldHectares: number
  irrigationMethod: IrrigationMethodKey
  efficiency: number
  soilType: SoilTypeKey
  cropResults: CropIrrigationResult[]
  /** 12-month calendar combined across all selected crops */
  monthlySummary: MonthlyIrrigationRow[]
  allEvents: IrrigationEvent[]
  totalAnnualEtcMm: number
  totalAnnualGirMm: number
  totalAnnualWaterM3: number
  peakMonth: string
  peakMonthlyGirMm: number
  peakDailyWaterM3: number
  peakDailyLps: number
  dominantSeason: SeasonKey
}

function getDayOfYearForMonthDay(month: number, day: number): number {
  const cumDays = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334]
  return cumDays[Math.max(0, Math.min(11, month - 1))] + Math.max(1, Math.min(31, day))
}

function formatDayOfYear(doy: number): { label: string; month: number; monthAbbr: string; day: number } {
  const normDoy = ((doy - 1) % 365) + 1
  const monthDays = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
  let rem = normDoy
  for (let m = 0; m < 12; m++) {
    if (rem <= monthDays[m]) {
      return {
        label: `${String(rem).padStart(2, '0')} ${MONTHS_ABBR[m]}`,
        month: m + 1,
        monthAbbr: MONTHS_ABBR[m],
        day: rem
      }
    }
    rem -= monthDays[m]
  }
  return { label: '31 Dec', month: 12, monthAbbr: 'Dec', day: 31 }
}

export interface IrrigationSimulationOptions {
  cropNames: string[]
  weather: WeatherDataset
  fieldSize: number
  fieldUnit: AreaUnit
  irrigationMethod: IrrigationMethodKey
  customEfficiency?: number | null
  soilType?: SoilTypeKey
  includeEffectiveRainfall?: boolean
  plantingDayOffset?: number // shift planting date by +/- days
  paddyPercolationMmDay?: number // optional seepage/percolation for paddy (default 2.0 mm/day)
}

/**
 * Simulates daily FAO-56 crop water balance & irrigation schedule for one or more crops
 */
export function calculateFarmIrrigationSchedule(opts: IrrigationSimulationOptions): FarmIrrigationSchedule {
  const {
    cropNames,
    weather,
    fieldSize,
    fieldUnit,
    irrigationMethod,
    customEfficiency,
    soilType = 'Clay Loam',
    includeEffectiveRainfall = true,
    plantingDayOffset = 0,
    paddyPercolationMmDay = 1.8
  } = opts

  const fieldSqm = convertAreaToSqm(fieldSize, fieldUnit)
  const fieldAcres = fieldSqm / AREA_CONVERSIONS.Acre
  const fieldHectares = fieldSqm / AREA_CONVERSIONS.Hectare
  const efficiency =
    customEfficiency !== null && customEfficiency !== undefined
      ? Math.max(0.3, Math.min(0.98, customEfficiency))
      : IRRIGATION_EFFICIENCIES[irrigationMethod] ?? 0.65

  // Build 365-day lookup map from daily weather
  const dailyByDoy = new Map<number, DailyWeatherRecord>()
  for (const d of weather.daily) {
    if (d.dayOfYear >= 1 && d.dayOfYear <= 365) {
      dailyByDoy.set(d.dayOfYear, d)
    }
  }
  const monthlyWeatherByMonth = new Map<number, MonthlyClimateRecord>()
  for (const m of weather.monthly) {
    monthlyWeatherByMonth.set(m.month, m)
  }

  const activeCropNames = cropNames.length > 0 ? cropNames : ['Boro']
  const cropResults: CropIrrigationResult[] = []

  // Combined 12-month tracker
  const combinedMonths: Record<
    number,
    {
      et0Mm: number
      kcSum: number
      kcDays: number
      etcMm: number
      rainMm: number
      peMm: number
      nirMm: number
      girMm: number
      waterM3: number
      events: number
      crops: Set<string>
    }
  > = {}
  for (let m = 1; m <= 12; m++) {
    const mw = monthlyWeatherByMonth.get(m)
    combinedMonths[m] = {
      et0Mm: mw?.et0TotalMm ?? 100,
      kcSum: 0,
      kcDays: 0,
      etcMm: 0,
      rainMm: mw?.rainTotalMm ?? 50,
      peMm: includeEffectiveRainfall ? calculateEffectiveRainfallMonthly(mw?.rainTotalMm ?? 50) : 0,
      nirMm: 0,
      girMm: 0,
      waterM3: 0,
      events: 0,
      crops: new Set<string>()
    }
  }

  const allEvents: IrrigationEvent[] = []
  const tawPerM = SOIL_TAW_MM_PER_M[soilType] ?? 160

  for (const cropKey of activeCropNames) {
    const crop = getCropByNameOrId(cropKey)
    const baseStartDoy = getDayOfYearForMonthDay(crop.plantingMonth, crop.plantingDay)
    const startDoy = (((baseStartDoy - 1 + plantingDayOffset) % 365) + 365) % 365 + 1
    const endDoy = startDoy + crop.totalDurationDays - 1

    const plantingDateLabel = formatDayOfYear(startDoy).label
    const harvestDateLabel = formatDayOfYear(endDoy).label

    // Readily Available Water (RAW) triggers irrigation events (mm)
    // For paddy (especially AWD or continuous ponding), trigger around 28-40mm net depth
    const rawMm = crop.isPaddy
      ? irrigationMethod === 'AWD (Alternate Wetting & Drying)'
        ? 38
        : 30
      : Math.max(20, Math.round(tawPerM * crop.rootDepthM * crop.depletionFraction))

    let depletionMm = 0
    const events: IrrigationEvent[] = []
    let eventNo = 0

    // Per-crop monthly accumulator
    const cropMonths: Record<
      number,
      { et0: number; kcSum: number; days: number; etc: number; rain: number; pe: number; nir: number; gir: number; events: number }
    > = {}
    for (let m = 1; m <= 12; m++) {
      cropMonths[m] = { et0: 0, kcSum: 0, days: 0, etc: 0, rain: 0, pe: 0, nir: 0, gir: 0, events: 0 }
    }

    // Per-stage accumulator
    const stageStats: Record<
      'Initial' | 'Development' | 'Mid-Season' | 'Late Season',
      { days: number; kcSum: number; girMm: number; eventsCount: number }
    > = {
      Initial: { days: 0, kcSum: 0, girMm: 0, eventsCount: 0 },
      Development: { days: 0, kcSum: 0, girMm: 0, eventsCount: 0 },
      'Mid-Season': { days: 0, kcSum: 0, girMm: 0, eventsCount: 0 },
      'Late Season': { days: 0, kcSum: 0, girMm: 0, eventsCount: 0 }
    }

    // Optional initial land preparation / establishment irrigation for Boro/paddy
    let totalEtc = 0
    let totalRain = 0
    let totalPe = 0
    let totalNir = 0
    let totalGir = 0

    for (let dap = 1; dap <= crop.totalDurationDays; dap++) {
      const doy = ((startDoy - 1 + (dap - 1)) % 365) + 1
      const dateInfo = formatDayOfYear(doy)
      const w = dailyByDoy.get(doy)
      const mw = monthlyWeatherByMonth.get(dateInfo.month)
      const et0 = w ? w.et0Api : mw?.et0DailyMean ?? 3.8
      const rain = w ? w.rainMm : (mw?.rainTotalMm ?? 0) / (mw?.daysInMonth ?? 30)
      const peDaily = includeEffectiveRainfall ? calculateEffectiveRainfallDaily(rain) : 0

      const { kc, stage } = getCropKcAtDay(crop, dap)
      const percolation = crop.isPaddy && dap <= crop.totalDurationDays - 14 ? paddyPercolationMmDay : 0
      const etcDay = et0 * kc + percolation

      // Soil water depletion update
      depletionMm = Math.max(0, depletionMm + etcDay - peDaily)

      const cm = cropMonths[dateInfo.month]
      cm.et0 += et0
      cm.kcSum += kc
      cm.days += 1
      cm.etc += etcDay
      cm.rain += rain
      cm.pe += peDaily

      stageStats[stage].days += 1
      stageStats[stage].kcSum += kc

      totalEtc += etcDay
      totalRain += rain
      totalPe += peDaily

      // No irrigation in final 10 days before harvest (ripening / field draining)
      const isDrainageWindow = dap > crop.totalDurationDays - 10
      const triggerThreshold = dap === 1 && crop.isPaddy ? rawMm * 0.5 : rawMm

      if (!isDrainageWindow && depletionMm >= triggerThreshold) {
        eventNo++
        const netDepthMm = Math.round(depletionMm * 10) / 10
        const grossDepthMm = Math.round((netDepthMm / efficiency) * 10) / 10
        const volumeM3 = Math.round(((grossDepthMm / 1000) * fieldSqm) * 10) / 10
        const volumeLiters = Math.round(volumeM3 * 1000)

        const ev: IrrigationEvent = {
          eventNo,
          cropName: crop.name,
          dateLabel: dateInfo.label,
          month: dateInfo.month,
          monthAbbr: dateInfo.monthAbbr,
          daysAfterPlanting: dap,
          stage,
          kc: Math.round(kc * 100) / 100,
          netDepthMm,
          grossDepthMm,
          volumeM3,
          volumeLiters
        }
        events.push(ev)
        allEvents.push(ev)

        cm.nir += netDepthMm
        cm.gir += grossDepthMm
        cm.events += 1
        stageStats[stage].girMm += grossDepthMm
        stageStats[stage].eventsCount += 1

        totalNir += netDepthMm
        totalGir += grossDepthMm

        // Refill root zone to field capacity
        depletionMm = 0
      }
    }

    const monthlyByCrop: MonthlyIrrigationRow[] = []
    let peakMonth = 'N/A'
    let peakMonthlyGirMm = 0

    for (let m = 1; m <= 12; m++) {
      const cm = cropMonths[m]
      if (cm.days === 0) continue

      const waterM3 = Math.round(((cm.gir / 1000) * fieldSqm) * 10) / 10
      const row: MonthlyIrrigationRow = {
        month: m,
        monthAbbr: MONTHS_ABBR[m - 1],
        et0Mm: Math.round(cm.et0 * 10) / 10,
        kcAvg: Math.round((cm.kcSum / cm.days) * 100) / 100,
        etcMm: Math.round(cm.etc * 10) / 10,
        rainMm: Math.round(cm.rain * 10) / 10,
        peMm: Math.round(cm.pe * 10) / 10,
        nirMm: Math.round(cm.nir * 10) / 10,
        girMm: Math.round(cm.gir * 10) / 10,
        waterM3,
        waterLiters: Math.round(waterM3 * 1000),
        irrigationEvents: cm.events,
        activeCrops: [crop.name]
      }
      monthlyByCrop.push(row)

      if (cm.gir > peakMonthlyGirMm) {
        peakMonthlyGirMm = cm.gir
        peakMonth = MONTHS_ABBR[m - 1]
      }

      // Accumulate into farm combined months
      const comb = combinedMonths[m]
      comb.kcSum += cm.kcSum
      comb.kcDays += cm.days
      comb.etcMm += cm.etc
      comb.nirMm += cm.nir
      comb.girMm += cm.gir
      comb.waterM3 += waterM3
      comb.events += cm.events
      comb.crops.add(crop.name)
    }

    const peakDailyMm = peakMonthlyGirMm / 30.0
    const peakDailyWaterM3 = Math.round(((peakDailyMm / 1000) * fieldSqm) * 100) / 100
    const totalWaterM3 = Math.round(((totalGir / 1000) * fieldSqm) * 10) / 10

    const stageBreakdown = (['Initial', 'Development', 'Mid-Season', 'Late Season'] as const).map(st => {
      const s = stageStats[st]
      const gir = Math.round(s.girMm * 10) / 10
      return {
        stage: st,
        days: s.days,
        kcAvg: s.days > 0 ? Math.round((s.kcSum / s.days) * 100) / 100 : 0,
        girMm: gir,
        waterM3: Math.round(((gir / 1000) * fieldSqm) * 10) / 10,
        eventsCount: s.eventsCount
      }
    })

    cropResults.push({
      crop,
      plantingDateLabel,
      harvestDateLabel,
      totalEtcMm: Math.round(totalEtc * 10) / 10,
      totalRainMm: Math.round(totalRain * 10) / 10,
      totalPeMm: Math.round(totalPe * 10) / 10,
      totalNirMm: Math.round(totalNir * 10) / 10,
      totalGirMm: Math.round(totalGir * 10) / 10,
      totalWaterM3,
      peakMonth,
      peakMonthlyGirMm: Math.round(peakMonthlyGirMm * 10) / 10,
      peakDailyWaterM3,
      events,
      stageBreakdown,
      monthlyByCrop
    })
  }

  const monthlySummary: MonthlyIrrigationRow[] = []
  let farmPeakMonth = 'Mar'
  let farmPeakGirMm = 0
  let totalAnnualEtc = 0
  let totalAnnualGir = 0
  let totalAnnualWaterM3 = 0

  for (let m = 1; m <= 12; m++) {
    const c = combinedMonths[m]
    const row: MonthlyIrrigationRow = {
      month: m,
      monthAbbr: MONTHS_ABBR[m - 1],
      et0Mm: Math.round(c.et0Mm * 10) / 10,
      kcAvg: c.kcDays > 0 ? Math.round((c.kcSum / c.kcDays) * 100) / 100 : 0,
      etcMm: Math.round(c.etcMm * 10) / 10,
      rainMm: Math.round(c.rainMm * 10) / 10,
      peMm: Math.round(c.peMm * 10) / 10,
      nirMm: Math.round(c.nirMm * 10) / 10,
      girMm: Math.round(c.girMm * 10) / 10,
      waterM3: Math.round(c.waterM3 * 10) / 10,
      waterLiters: Math.round(c.waterM3 * 1000),
      irrigationEvents: c.events,
      activeCrops: Array.from(c.crops)
    }
    monthlySummary.push(row)
    totalAnnualEtc += row.etcMm
    totalAnnualGir += row.girMm
    totalAnnualWaterM3 += row.waterM3
    if (row.girMm > farmPeakGirMm) {
      farmPeakGirMm = row.girMm
      farmPeakMonth = row.monthAbbr
    }
  }

  // Peak daily demand: take max of peak-month daily average and peak single-event daily need
  const peakMonthlyDailyM3 = ((farmPeakGirMm / 30.0) / 1000.0) * fieldSqm
  const peakDailyWaterM3 = Math.round(Math.max(peakMonthlyDailyM3, 5.0) * 100) / 100
  const peakDailyLps = Math.round(((peakDailyWaterM3 * 1000) / 86400) * 1000) / 1000

  // Determine dominant season for default lifting depth (prioritize Boro/dry season if any Rabi/Boro crop is chosen)
  const seasons = cropResults.map(r => r.crop.season)
  const dominantSeason: SeasonKey = seasons.includes('boro')
    ? 'boro'
    : seasons.includes('aus')
      ? 'aus'
      : 'aman'

  return {
    fieldSqm: Math.round(fieldSqm),
    fieldAcres: Math.round(fieldAcres * 100) / 100,
    fieldHectares: Math.round(fieldHectares * 100) / 100,
    irrigationMethod,
    efficiency,
    soilType,
    cropResults,
    monthlySummary,
    allEvents,
    totalAnnualEtcMm: Math.round(totalAnnualEtc * 10) / 10,
    totalAnnualGirMm: Math.round(totalAnnualGir * 10) / 10,
    totalAnnualWaterM3: Math.round(totalAnnualWaterM3 * 10) / 10,
    peakMonth: farmPeakMonth,
    peakMonthlyGirMm: Math.round(farmPeakGirMm * 10) / 10,
    peakDailyWaterM3,
    peakDailyLps,
    dominantSeason
  }
}
