/**
 * Weather & FAO-56 Penman-Monteith Evapotranspiration Service (JavaScript/TypeScript)
 * Faithfully converted from weather_service.py + full FAO-56 Penman-Monteith ET0 engine.
 */

export interface DailyWeatherRecord {
  date: string // YYYY-MM-DD
  month: number // 1..12
  dayOfYear: number // 1..366
  et0Api: number // mm/day from Open-Meteo FAO-56
  et0Fao56: number // mm/day computed by JS FAO-56 Penman-Monteith
  rainMm: number // mm/day
  tmax: number // °C
  tmin: number // °C
  solarRadMj: number // MJ/m²/day
  solarRadKwh: number // kWh/m²/day
}

export interface MonthlyClimateRecord {
  month: number // 1..12
  monthAbbr: string
  daysInMonth: number
  et0DailyMean: number // mm/day
  et0TotalMm: number // mm/month
  rainTotalMm: number // mm/month
  tmax: number // °C
  tmin: number // °C
  solarRadMj: number // MJ/m²/day
  solarRadKwhM2: number // kWh/m²/day
}

export interface WeatherDataset {
  lat: number
  lon: number
  year: number
  isLiveData: boolean
  sourceLabel: string
  daily: DailyWeatherRecord[]
  monthly: MonthlyClimateRecord[]
}

export const MONTHS_ABBR = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
export const DAYS_IN_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]

/**
 * Representative Bangladesh 12-month fallback climate data (Jan-Dec)
 * Ported directly from weather_service.py (BMD / FAO Penman-Monteith agro-climatic averages)
 */
export const BANGLADESH_CLIMATE_FALLBACK: MonthlyClimateRecord[] = [
  { month: 1, monthAbbr: 'Jan', daysInMonth: 31, et0DailyMean: 2.6, et0TotalMm: 80.6, rainTotalMm: 7.0, tmax: 25.5, tmin: 12.5, solarRadMj: 15.12, solarRadKwhM2: 4.2 },
  { month: 2, monthAbbr: 'Feb', daysInMonth: 28, et0DailyMean: 3.5, et0TotalMm: 98.0, rainTotalMm: 25.0, tmax: 28.5, tmin: 15.5, solarRadMj: 17.64, solarRadKwhM2: 4.9 },
  { month: 3, monthAbbr: 'Mar', daysInMonth: 31, et0DailyMean: 4.4, et0TotalMm: 136.4, rainTotalMm: 55.0, tmax: 32.5, tmin: 20.0, solarRadMj: 20.16, solarRadKwhM2: 5.6 },
  { month: 4, monthAbbr: 'Apr', daysInMonth: 30, et0DailyMean: 5.8, et0TotalMm: 174.0, rainTotalMm: 130.0, tmax: 34.5, tmin: 23.5, solarRadMj: 21.96, solarRadKwhM2: 6.1 },
  { month: 5, monthAbbr: 'May', daysInMonth: 31, et0DailyMean: 5.1, et0TotalMm: 158.1, rainTotalMm: 270.0, tmax: 33.5, tmin: 24.5, solarRadMj: 19.8, solarRadKwhM2: 5.5 },
  { month: 6, monthAbbr: 'Jun', daysInMonth: 30, et0DailyMean: 4.2, et0TotalMm: 126.0, rainTotalMm: 450.0, tmax: 32.0, tmin: 25.5, solarRadMj: 16.56, solarRadKwhM2: 4.6 },
  { month: 7, monthAbbr: 'Jul', daysInMonth: 31, et0DailyMean: 4.1, et0TotalMm: 127.1, rainTotalMm: 500.0, tmax: 31.5, tmin: 26.0, solarRadMj: 15.12, solarRadKwhM2: 4.2 },
  { month: 8, monthAbbr: 'Aug', daysInMonth: 31, et0DailyMean: 3.4, et0TotalMm: 105.4, rainTotalMm: 400.0, tmax: 31.5, tmin: 26.0, solarRadMj: 14.76, solarRadKwhM2: 4.1 },
  { month: 9, monthAbbr: 'Sep', daysInMonth: 30, et0DailyMean: 3.7, et0TotalMm: 111.0, rainTotalMm: 300.0, tmax: 31.8, tmin: 25.5, solarRadMj: 15.48, solarRadKwhM2: 4.3 },
  { month: 10, monthAbbr: 'Oct', daysInMonth: 31, et0DailyMean: 3.2, et0TotalMm: 99.2, rainTotalMm: 160.0, tmax: 31.0, tmin: 23.0, solarRadMj: 16.2, solarRadKwhM2: 4.5 },
  { month: 11, monthAbbr: 'Nov', daysInMonth: 30, et0DailyMean: 3.3, et0TotalMm: 99.0, rainTotalMm: 20.0, tmax: 29.0, tmin: 18.0, solarRadMj: 15.84, solarRadKwhM2: 4.4 },
  { month: 12, monthAbbr: 'Dec', daysInMonth: 31, et0DailyMean: 2.8, et0TotalMm: 86.8, rainTotalMm: 5.0, tmax: 26.0, tmin: 13.5, solarRadMj: 14.76, solarRadKwhM2: 4.1 }
]

/**
 * Full FAO-56 Penman-Monteith Reference Evapotranspiration (ET0, mm/day)
 * Reference: Allen et al. (1998), FAO Irrigation and Drainage Paper No. 56
 */
export function calculateFao56PenmanMonteithET0(params: {
  tmax: number // °C
  tmin: number // °C
  solarRadMj: number // Rs in MJ/m²/day
  latDeg: number // latitude in decimal degrees
  dayOfYear: number // J (1..366)
  elevationM?: number // z in meters (Bangladesh plains ~ 12m)
  windSpeed2m?: number // u2 in m/s (FAO-56 default = 2.0 m/s)
  rhMeanPct?: number // optional relative humidity %; if omitted, Tdew ≈ Tmin
}): number {
  const {
    tmax,
    tmin,
    solarRadMj,
    latDeg,
    dayOfYear,
    elevationM = 12,
    windSpeed2m = 2.0,
    rhMeanPct
  } = params

  const tmean = (tmax + tmin) / 2.0

  // 1. Atmospheric pressure P (kPa) & Psychrometric constant gamma (kPa/°C)
  const P = 101.3 * Math.pow((293 - 0.0065 * elevationM) / 293, 5.26)
  const gamma = 0.000665 * P

  // 2. Saturation vapour pressure es (kPa) & slope delta (kPa/°C)
  const eTmax = 0.6108 * Math.exp((17.27 * tmax) / (tmax + 237.3))
  const eTmin = 0.6108 * Math.exp((17.27 * tmin) / (tmin + 237.3))
  const es = (eTmax + eTmin) / 2.0
  const delta = (4098 * (0.6108 * Math.exp((17.27 * tmean) / (tmean + 237.3)))) / Math.pow(tmean + 237.3, 2)

  // 3. Actual vapour pressure ea (kPa)
  const ea = rhMeanPct !== undefined ? (rhMeanPct / 100) * es : eTmin

  // 4. Extraterrestrial radiation Ra (MJ/m²/day)
  const phi = (Math.PI / 180) * latDeg
  const dr = 1 + 0.033 * Math.cos((2 * Math.PI * dayOfYear) / 365)
  const solarDecl = 0.409 * Math.sin((2 * Math.PI * dayOfYear) / 365 - 1.39)
  const wsArg = Math.max(-1, Math.min(1, -Math.tan(phi) * Math.tan(solarDecl)))
  const ws = Math.acos(wsArg)
  const Gsc = 0.082
  const Ra =
    ((24 * 60) / Math.PI) *
    Gsc *
    dr *
    (ws * Math.sin(phi) * Math.sin(solarDecl) + Math.cos(phi) * Math.cos(solarDecl) * Math.sin(ws))

  // 5. Clear-sky solar radiation Rso & Net radiation Rn (MJ/m²/day)
  const Rso = (0.75 + 2e-5 * elevationM) * Ra
  const Rs = Math.max(0.5, solarRadMj)
  const albedo = 0.23
  const Rns = (1 - albedo) * Rs

  const sigma = 4.903e-9 // Stefan-Boltzmann constant (MJ K^-4 m^-2 day^-1)
  const tmaxK4 = Math.pow(tmax + 273.16, 4)
  const tminK4 = Math.pow(tmin + 273.16, 4)
  const rsRatio = Math.min(1.0, Math.max(0.3, Rs / Math.max(0.1, Rso)))
  const Rnl = sigma * ((tmaxK4 + tminK4) / 2) * (0.34 - 0.14 * Math.sqrt(Math.max(0.01, ea))) * (1.35 * rsRatio - 0.35)
  const Rn = Math.max(0, Rns - Rnl)

  // 6. FAO-56 Penman-Monteith equation (soil heat flux G ≈ 0 for daily step)
  const G = 0
  const numerator =
    0.408 * delta * (Rn - G) + gamma * (900 / (tmean + 273)) * windSpeed2m * Math.max(0, es - ea)
  const denominator = delta + gamma * (1 + 0.34 * windSpeed2m)

  return Math.max(0.2, Math.round((numerator / denominator) * 100) / 100)
}

function getDayOfYear(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number)
  const start = Date.UTC(y, 0, 1)
  const current = Date.UTC(y, m - 1, d)
  return Math.floor((current - start) / 86400000) + 1
}

/**
 * Generates deterministic daily weather series from monthly fallback averages
 * so daily irrigation scheduling works seamlessly even when offline.
 */
export function buildFallbackDailySeries(lat: number, year: number): DailyWeatherRecord[] {
  const daily: DailyWeatherRecord[] = []
  let doy = 0
  for (const m of BANGLADESH_CLIMATE_FALLBACK) {
    const days = m.month === 2 && ((year % 4 === 0 && year % 100 !== 0) || year % 400 === 0) ? 29 : m.daysInMonth
    // Distribute monthly rainfall into realistic storm events (every ~4-6 days during monsoon, ~10 days in dry season)
    const rainInterval = m.rainTotalMm > 100 ? 4 : m.rainTotalMm > 30 ? 7 : 14
    const numRainDays = Math.max(1, Math.floor(days / rainInterval))
    const rainPerEvent = m.rainTotalMm / numRainDays

    for (let d = 1; d <= days; d++) {
      doy++
      const dateStr = `${year}-${String(m.month).padStart(2, '0')}-${String(d).padStart(2, '0')}`
      const rainMm = d % rainInterval === 0 ? Math.round(rainPerEvent * 10) / 10 : 0
      const et0Fao56 = calculateFao56PenmanMonteithET0({
        tmax: m.tmax,
        tmin: m.tmin,
        solarRadMj: m.solarRadMj,
        latDeg: lat,
        dayOfYear: doy
      })
      daily.push({
        date: dateStr,
        month: m.month,
        dayOfYear: doy,
        et0Api: m.et0DailyMean,
        et0Fao56,
        rainMm,
        tmax: m.tmax,
        tmin: m.tmin,
        solarRadMj: m.solarRadMj,
        solarRadKwh: m.solarRadKwhM2
      })
    }
  }
  return daily
}

const CACHE_PREFIX = 'smartsip_weather_v1_'
const CACHE_TTL_MS = 24 * 60 * 60 * 1000 // 24 hours (matches @st.cache_data ttl=86400)

function readWeatherCache(key: string): WeatherDataset | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = localStorage.getItem(CACHE_PREFIX + key)
    if (!raw) return null
    const parsed = JSON.parse(raw) as { ts: number; data: WeatherDataset }
    if (Date.now() - parsed.ts > CACHE_TTL_MS) {
      localStorage.removeItem(CACHE_PREFIX + key)
      return null
    }
    return parsed.data
  } catch {
    return null
  }
}

function writeWeatherCache(key: string, data: WeatherDataset): void {
  if (typeof window === 'undefined') return
  try {
    localStorage.setItem(CACHE_PREFIX + key, JSON.stringify({ ts: Date.now(), data }))
  } catch {
    // ignore quota errors
  }
}

/**
 * Fetches historical daily weather & ET0 data from Open-Meteo Archive API
 * Faithfully mirrors weather_service.py with 24h localStorage cache & Bangladesh BMD/FAO fallback.
 */
export async function fetchHistoricalWeather(
  lat: number,
  lon: number,
  year: number = 2024,
  options?: { windSpeed2m?: number; tempOffsetC?: number }
): Promise<WeatherDataset> {
  const latR = Math.round(lat * 10000) / 10000
  const lonR = Math.round(lon * 10000) / 10000
  const cacheKey = `${latR}_${lonR}_${year}`

  // Try cache first (only for base unmodified weather; tweaks applied dynamically in UI)
  const cached = readWeatherCache(cacheKey)
  if (cached) {
    return applyWeatherOverrides(cached, options)
  }

  const startDate = `${year}-01-01`
  const endDate = `${year}-12-31`
  const params = new URLSearchParams({
    latitude: String(latR),
    longitude: String(lonR),
    start_date: startDate,
    end_date: endDate,
    daily: [
      'et0_fao_evapotranspiration',
      'precipitation_sum',
      'temperature_2m_max',
      'temperature_2m_min',
      'shortwave_radiation_sum'
    ].join(','),
    timezone: 'auto'
  })

  const url = `https://archive-api.open-meteo.com/v1/archive?${params.toString()}`

  try {
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), 9000)
    const resp = await fetch(url, { signal: controller.signal })
    clearTimeout(timeoutId)

    if (resp.ok) {
      const json = await resp.json()
      const d = json?.daily
      if (d && Array.isArray(d.time) && d.time.length > 0) {
        const daily: DailyWeatherRecord[] = []
        const byMonth: Record<number, DailyWeatherRecord[]> = {}

        for (let i = 0; i < d.time.length; i++) {
          const dateStr: string = d.time[i]
          const month = Number(dateStr.split('-')[1])
          const doy = getDayOfYear(dateStr)
          const tmax = Number(d.temperature_2m_max?.[i] ?? 30)
          const tmin = Number(d.temperature_2m_min?.[i] ?? 20)
          const rainMm = Number(d.precipitation_sum?.[i] ?? 0)
          const solarRadMj = Number(d.shortwave_radiation_sum?.[i] ?? 16)
          const solarRadKwh = Math.round(solarRadMj * 0.277778 * 100) / 100
          const et0Fao56 = calculateFao56PenmanMonteithET0({
            tmax,
            tmin,
            solarRadMj,
            latDeg: latR,
            dayOfYear: doy
          })
          const et0Api = Number(d.et0_fao_evapotranspiration?.[i] ?? et0Fao56)

          const rec: DailyWeatherRecord = {
            date: dateStr,
            month,
            dayOfYear: doy,
            et0Api: Math.round(et0Api * 100) / 100,
            et0Fao56,
            rainMm: Math.round(rainMm * 10) / 10,
            tmax: Math.round(tmax * 10) / 10,
            tmin: Math.round(tmin * 10) / 10,
            solarRadMj: Math.round(solarRadMj * 100) / 100,
            solarRadKwh
          }
          daily.push(rec)
          if (!byMonth[month]) byMonth[month] = []
          byMonth[month].push(rec)
        }

        const monthly: MonthlyClimateRecord[] = []
        for (let m = 1; m <= 12; m++) {
          const list = byMonth[m] || []
          const n = list.length || 1
          const et0Sum = list.reduce((acc, r) => acc + r.et0Api, 0)
          const rainSum = list.reduce((acc, r) => acc + r.rainMm, 0)
          const tmaxAvg = list.reduce((acc, r) => acc + r.tmax, 0) / n
          const tminAvg = list.reduce((acc, r) => acc + r.tmin, 0) / n
          const solMjAvg = list.reduce((acc, r) => acc + r.solarRadMj, 0) / n

          monthly.push({
            month: m,
            monthAbbr: MONTHS_ABBR[m - 1],
            daysInMonth: list.length || DAYS_IN_MONTH[m - 1],
            et0DailyMean: Math.round((et0Sum / n) * 100) / 100,
            et0TotalMm: Math.round(et0Sum * 10) / 10,
            rainTotalMm: Math.round(rainSum * 10) / 10,
            tmax: Math.round(tmaxAvg * 10) / 10,
            tmin: Math.round(tminAvg * 10) / 10,
            solarRadMj: Math.round(solMjAvg * 100) / 100,
            // Convert MJ/m2/day to kWh/m2/day: 1 MJ = 0.277778 kWh (from weather_service.py)
            solarRadKwhM2: Math.round(solMjAvg * 0.277778 * 100) / 100
          })
        }

        const dataset: WeatherDataset = {
          lat: latR,
          lon: lonR,
          year,
          isLiveData: true,
          sourceLabel: `Open-Meteo Historical Archive (${year})`,
          daily,
          monthly
        }

        writeWeatherCache(cacheKey, dataset)
        return applyWeatherOverrides(dataset, options)
      }
    }
  } catch {
    // Graceful fallback to BMD/FAO representative climate dataset
  }

  const fallbackDataset: WeatherDataset = {
    lat: latR,
    lon: lonR,
    year,
    isLiveData: false,
    sourceLabel: 'Bangladesh BMD / FAO-56 Agro-Climatic Reference (Offline Fallback)',
    daily: buildFallbackDailySeries(latR, year),
    monthly: BANGLADESH_CLIMATE_FALLBACK.map(m => ({ ...m }))
  }
  return applyWeatherOverrides(fallbackDataset, options)
}

/**
 * Recomputes FAO-56 Penman-Monteith ET0 when user tweaks wind speed or climate temperature offset.
 */
export function applyWeatherOverrides(
  base: WeatherDataset,
  options?: { windSpeed2m?: number; tempOffsetC?: number; useCustomFao56?: boolean }
): WeatherDataset {
  const wind = options?.windSpeed2m ?? 2.0
  const tempOffset = options?.tempOffsetC ?? 0
  const useCustom = options?.useCustomFao56 ?? (wind !== 2.0 || tempOffset !== 0)

  if (!useCustom && wind === 2.0 && tempOffset === 0) {
    return base
  }

  const daily = base.daily.map(d => {
    const tmax = d.tmax + tempOffset
    const tmin = d.tmin + tempOffset
    const et0Fao56 = calculateFao56PenmanMonteithET0({
      tmax,
      tmin,
      solarRadMj: d.solarRadMj,
      latDeg: base.lat,
      dayOfYear: d.dayOfYear,
      windSpeed2m: wind
    })
    return {
      ...d,
      tmax: Math.round(tmax * 10) / 10,
      tmin: Math.round(tmin * 10) / 10,
      et0Fao56,
      et0Api: useCustom ? et0Fao56 : d.et0Api
    }
  })

  const monthly: MonthlyClimateRecord[] = base.monthly.map(m => {
    const rows = daily.filter(r => r.month === m.month)
    if (!rows.length) return m
    const et0Sum = rows.reduce((s, r) => s + r.et0Fao56, 0)
    return {
      ...m,
      tmax: Math.round((m.tmax + tempOffset) * 10) / 10,
      tmin: Math.round((m.tmin + tempOffset) * 10) / 10,
      et0DailyMean: Math.round((et0Sum / rows.length) * 100) / 100,
      et0TotalMm: Math.round(et0Sum * 10) / 10
    }
  })

  return {
    ...base,
    daily,
    monthly
  }
}
