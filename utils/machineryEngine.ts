/**
 * Smart SIP+ Productive Agricultural Machinery & Surplus Energy Utilization Engine
 * Supports default BAU / Bangladesh SIP+ machineries, multiple power presets per machine,
 * editable power consumption, custom load creation, and monthly/peak feasibility analysis.
 */
import type { EnergyBalanceSummary } from './pumpPvEngine'

export type MachineryCategory = 'Post-Harvest' | 'Cold Chain' | 'Field Machinery' | 'Mobility / EV' | 'Custom Load'

export interface PowerPreset {
  label: string
  powerKw: number
}

export interface MachineryLoad {
  id: string
  name: string
  category: MachineryCategory
  description: string
  defaultPowerKw: number
  powerKw: number // active configurable power draw (kW)
  powerPresets: PowerPreset[] // multiple selectable energy consumption levels
  quantity: number // number of units
  hoursPerDay: number // target daily operation hours
  activeMonths: number[] // 1..12 months when this machine operates
  selected: boolean
  isCustom?: boolean
}

export const ALL_MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]

/**
 * Default Smart SIP+ Agricultural Machineries
 * Exact ratings specified in project specification + EV Charging + multi-consumption presets
 */
export function createDefaultMachineries(): MachineryLoad[] {
  return [
    {
      id: 'cold_storage',
      name: 'Cold Storage',
      category: 'Cold Chain',
      description: 'Solar-assisted agro cold room for preserving potatoes, vegetables, and fruits.',
      defaultPowerKw: 5.0,
      powerKw: 5.0,
      powerPresets: [
        { label: 'Compact (3 kW)', powerKw: 3.0 },
        { label: 'Standard (5 kW)', powerKw: 5.0 },
        { label: 'Commercial (7.5 kW)', powerKw: 7.5 },
        { label: 'Large Hub (10 kW)', powerKw: 10.0 }
      ],
      quantity: 1,
      hoursPerDay: 6,
      activeMonths: [3, 4, 5, 6, 7, 8, 9, 10], // Peak hot/post-harvest preservation months
      selected: false
    },
    {
      id: 'solar_hybrid_dryer',
      name: 'Solar Hybrid Dryer',
      category: 'Post-Harvest',
      description: 'Controlled airflow solar-electric hybrid dryer for paddy, spices, fish, and high-value crops.',
      defaultPowerKw: 2.0,
      powerKw: 2.0,
      powerPresets: [
        { label: 'Small Batch (1.5 kW)', powerKw: 1.5 },
        { label: 'Standard (2 kW)', powerKw: 2.0 },
        { label: 'Medium (3 kW)', powerKw: 3.0 },
        { label: 'Heavy Duty (4 kW)', powerKw: 4.0 }
      ],
      quantity: 1,
      hoursPerDay: 5,
      activeMonths: [4, 5, 6, 10, 11, 12],
      selected: false
    },
    {
      id: 'bau_str_dryer',
      name: 'BAU STR Dryer',
      category: 'Post-Harvest',
      description: 'Bangladesh Agricultural University (BAU) portable grain dryer for rapid moisture reduction.',
      defaultPowerKw: 1.0,
      powerKw: 1.0,
      powerPresets: [
        { label: 'Eco Mode (0.75 kW)', powerKw: 0.75 },
        { label: 'Standard BAU (1 kW)', powerKw: 1.0 },
        { label: 'High Airflow (1.5 kW)', powerKw: 1.5 },
        { label: 'Dual Unit (2 kW)', powerKw: 2.0 }
      ],
      quantity: 1,
      hoursPerDay: 5,
      activeMonths: [4, 5, 11, 12],
      selected: false
    },
    {
      id: 'e_reaper',
      name: 'E-Reaper',
      category: 'Field Machinery',
      description: 'Battery-electric crop harvester charging station for paddy and wheat harvesting.',
      defaultPowerKw: 1.0,
      powerKw: 1.0,
      powerPresets: [
        { label: 'Slow Charge (0.75 kW)', powerKw: 0.75 },
        { label: 'Standard (1 kW)', powerKw: 1.0 },
        { label: 'Fast Charge (1.5 kW)', powerKw: 1.5 },
        { label: '2-Bay Charger (2 kW)', powerKw: 2.0 }
      ],
      quantity: 1,
      hoursPerDay: 4,
      activeMonths: [4, 5, 11, 12],
      selected: false
    },
    {
      id: 'e_thresher',
      name: 'E-Thresher',
      category: 'Post-Harvest',
      description: 'High-throughput electric paddy & wheat thresher powered during off-irrigation solar hours.',
      defaultPowerKw: 5.0,
      powerKw: 5.0,
      powerPresets: [
        { label: 'Mini Thresher (3 kW)', powerKw: 3.0 },
        { label: 'Standard (5 kW)', powerKw: 5.0 },
        { label: 'Heavy Commercial (7.5 kW)', powerKw: 7.5 }
      ],
      quantity: 1,
      hoursPerDay: 4,
      activeMonths: [4, 5, 11, 12],
      selected: false
    },
    {
      id: 'ev_charging',
      name: 'EV Charging (Easybike / Agri-EV)',
      category: 'Mobility / EV',
      description: 'Solar charging point for rural battery-powered Easybikes, e-vans, and agri-transport.',
      defaultPowerKw: 2.0,
      powerKw: 2.0,
      powerPresets: [
        { label: '1 Easybike (1.5 kW)', powerKw: 1.5 },
        { label: 'Standard Bay (2 kW)', powerKw: 2.0 },
        { label: 'Dual Bay (3.5 kW)', powerKw: 3.5 },
        { label: 'Fast Hub (6 kW)', powerKw: 6.0 }
      ],
      quantity: 1,
      hoursPerDay: 5,
      activeMonths: ALL_MONTHS,
      selected: false
    }
  ]
}

export type FeasibilityStatus = 'optimal' | 'time_share' | 'upsize_needed'

export interface MachineEvaluation {
  machine: MachineryLoad
  totalPowerKw: number
  dailyEnergyNeedKwh: number
  annualEnergyNeedKwh: number
  canPowerPeakDirectly: boolean
  maxAchievableHoursPerDay: number
  surplusCoveragePct: number // % of its active-months demand covered by surplus
  status: FeasibilityStatus
  statusLabel: string
  recommendation: string
}

export interface MonthlyPortfolioRow {
  month: number
  monthAbbr: string
  pvGenKwh: number
  pumpKwh: number
  availableSurplusKwh: number
  machineryDemandKwh: number
  machinerySuppliedKwh: number
  unusedSurplusKwh: number
  energyDeficitKwh: number
}

export interface MachineryPortfolioAnalysis {
  evaluations: MachineEvaluation[]
  selectedEvaluations: MachineEvaluation[]
  monthlyPortfolio: MonthlyPortfolioRow[]
  totalSelectedPeakKw: number
  largestSingleMachineKw: number
  annualMachineryDemandKwh: number
  annualMachinerySuppliedKwh: number
  annualUnusedSurplusKwh: number
  annualDeficitKwh: number
  surplusUtilizationPct: number
  /** Extra PV capacity (kWp) needed if selected loads exceed current PV surplus or peak power */
  recommendedExtraPvKw: number
  recommendedTotalPvKw: number
  peakPowerStatus: 'ok' | 'sequential' | 'insufficient'
  summaryNote: string
}

/**
 * Evaluates every agricultural machine individually AND the combined selected machinery portfolio
 * against the system's calculated PV peak output and monthly surplus energy.
 */
export function evaluateMachineryPortfolio(params: {
  machines: MachineryLoad[]
  energyBalance: EnergyBalanceSummary
  actualPvKw: number
  inverterRatingKw: number
  performanceRatio?: number
}): MachineryPortfolioAnalysis {
  const { machines, energyBalance, actualPvKw, inverterRatingKw, performanceRatio = 0.82 } = params

  // Usable instantaneous AC power during midday sun (accounts for inverter & PV peak output)
  const effectivePeakAcKw = Math.max(0.5, Math.min(energyBalance.peakOutputPowerKw, inverterRatingKw * 1.15))

  const evaluations: MachineEvaluation[] = machines.map(m => {
    const totalPowerKw = Math.round(m.powerKw * Math.max(1, m.quantity) * 100) / 100
    const dailyEnergyNeedKwh = Math.round(totalPowerKw * m.hoursPerDay * 100) / 100
    const activeSet = new Set(m.activeMonths.length ? m.activeMonths : ALL_MONTHS)

    let activeMonthsSurplus = 0
    let activeMonthsDemand = 0
    let activeDays = 0

    for (const row of energyBalance.monthly) {
      if (activeSet.has(row.month)) {
        activeMonthsSurplus += row.surplusMonthKwh
        activeMonthsDemand += dailyEnergyNeedKwh * row.daysInMonth
        activeDays += row.daysInMonth
      }
    }

    const avgDailySurplusActive = activeDays > 0 ? activeMonthsSurplus / activeDays : 0
    const maxAchievableHoursPerDay =
      totalPowerKw > 0 ? Math.round(Math.min(8, avgDailySurplusActive / totalPowerKw) * 10) / 10 : 0
    const surplusCoveragePct =
      activeMonthsDemand > 0 ? Math.min(100, Math.round((activeMonthsSurplus / activeMonthsDemand) * 1000) / 10) : 100

    const canPowerPeakDirectly = effectivePeakAcKw >= totalPowerKw * 0.92

    let status: FeasibilityStatus
    let statusLabel: string
    let recommendation: string

    if (canPowerPeakDirectly && surplusCoveragePct >= 85) {
      status = 'optimal'
      statusLabel = 'Ready to Run'
      recommendation = `Runs well on your extra solar power (~${maxAchievableHoursPerDay} hrs/day available during active months).`
    } else if (canPowerPeakDirectly && surplusCoveragePct >= 40) {
      status = 'time_share'
      statusLabel = 'Run on Off-Pump Days'
      recommendation = `Your solar panels can start this ${totalPowerKw} kW machine (~${maxAchievableHoursPerDay} hrs/day available). Best used on days when not pumping.`
    } else {
      status = 'upsize_needed'
      statusLabel = !canPowerPeakDirectly ? 'Needs More Solar Power' : 'Limited Extra Power'
      const minPvNeeded = Math.ceil((totalPowerKw / (0.72 * performanceRatio)) * 10) / 10
      recommendation = !canPowerPeakDirectly
        ? `This ${totalPowerKw} kW machine needs about ${minPvNeeded} kWp of solar panels (your panels currently give ~${effectivePeakAcKw.toFixed(1)} kW at midday) or a battery backup.`
        : `Extra solar power covers ${surplusCoveragePct}% of your target hours. Try fewer hours/day or a slightly larger solar array.`
    }

    return {
      machine: m,
      totalPowerKw,
      dailyEnergyNeedKwh,
      annualEnergyNeedKwh: Math.round(activeMonthsDemand * 10) / 10,
      canPowerPeakDirectly,
      maxAchievableHoursPerDay,
      surplusCoveragePct,
      status,
      statusLabel,
      recommendation
    }
  })

  const selectedEvaluations = evaluations.filter(e => e.machine.selected)
  const totalSelectedPeakKw = Math.round(selectedEvaluations.reduce((s, e) => s + e.totalPowerKw, 0) * 100) / 100
  const largestSingleMachineKw = selectedEvaluations.reduce((max, e) => Math.max(max, e.totalPowerKw), 0)

  let annualMachineryDemandKwh = 0
  let annualMachinerySuppliedKwh = 0
  let annualUnusedSurplusKwh = 0
  let annualDeficitKwh = 0
  let maxMonthlyDeficitDailyKwh = 0

  const monthlyPortfolio: MonthlyPortfolioRow[] = energyBalance.monthly.map(row => {
    let monthDemand = 0
    for (const ev of selectedEvaluations) {
      if (ev.machine.activeMonths.includes(row.month)) {
        monthDemand += ev.dailyEnergyNeedKwh * row.daysInMonth
      }
    }
    const supplied = Math.min(row.surplusMonthKwh, monthDemand)
    const unused = Math.max(0, row.surplusMonthKwh - monthDemand)
    const deficit = Math.max(0, monthDemand - row.surplusMonthKwh)

    annualMachineryDemandKwh += monthDemand
    annualMachinerySuppliedKwh += supplied
    annualUnusedSurplusKwh += unused
    annualDeficitKwh += deficit

    if (deficit > 0) {
      maxMonthlyDeficitDailyKwh = Math.max(maxMonthlyDeficitDailyKwh, deficit / row.daysInMonth)
    }

    return {
      month: row.month,
      monthAbbr: row.monthAbbr,
      pvGenKwh: row.pvMonthlyGenKwh,
      pumpKwh: row.pumpEnergyMonthKwh,
      availableSurplusKwh: row.surplusMonthKwh,
      machineryDemandKwh: Math.round(monthDemand * 10) / 10,
      machinerySuppliedKwh: Math.round(supplied * 10) / 10,
      unusedSurplusKwh: Math.round(unused * 10) / 10,
      energyDeficitKwh: Math.round(deficit * 10) / 10
    }
  })

  const surplusUtilizationPct =
    energyBalance.annualSurplusKwh > 0
      ? Math.round((annualMachinerySuppliedKwh / energyBalance.annualSurplusKwh) * 1000) / 10
      : 0

  // Extra PV capacity estimation (from both peak kW requirement & energy deficit)
  const extraPvForEnergy = maxMonthlyDeficitDailyKwh > 0 ? maxMonthlyDeficitDailyKwh / (4.5 * performanceRatio * 0.9) : 0
  const pvForLargestLoad = largestSingleMachineKw > 0 ? largestSingleMachineKw / (0.72 * performanceRatio) : 0
  const extraPvForPower = Math.max(0, pvForLargestLoad - actualPvKw)
  const recommendedExtraPvKw = Math.round(Math.max(extraPvForEnergy, extraPvForPower) * 10) / 10
  const recommendedTotalPvKw = Math.round((actualPvKw + recommendedExtraPvKw) * 10) / 10

  let peakPowerStatus: 'ok' | 'sequential' | 'insufficient' = 'ok'
  let summaryNote = 'Select one or more farm machines below to see if your extra solar power can run them.'

  if (selectedEvaluations.length > 0) {
    if (largestSingleMachineKw > effectivePeakAcKw * 1.05) {
      peakPowerStatus = 'insufficient'
      summaryNote = `Your largest chosen machine (${largestSingleMachineKw} kW) needs more midday power than your panels produce (~${effectivePeakAcKw.toFixed(1)} kW). Add about +${recommendedExtraPvKw} kWp of solar panels or a battery backup to run it.`
    } else if (totalSelectedPeakKw > effectivePeakAcKw) {
      peakPowerStatus = 'sequential'
      summaryNote = `Running all chosen machines at the exact same time (${totalSelectedPeakKw} kW) exceeds midday solar power (~${effectivePeakAcKw.toFixed(1)} kW). Run them one at a time during sunny hours.`
    } else {
      peakPowerStatus = 'ok'
      summaryNote =
        annualDeficitKwh <= 10
          ? `Great match! Your ${actualPvKw} kWp solar panels can easily run all selected machines using extra solar power (${surplusUtilizationPct}% of extra energy used).`
          : `Your panels can power these machines, with a small shortfall (${Math.round(annualDeficitKwh)} kWh/yr) in busy months. Adding +${recommendedExtraPvKw} kWp covers 100%.`
    }
  }

  return {
    evaluations,
    selectedEvaluations,
    monthlyPortfolio,
    totalSelectedPeakKw,
    largestSingleMachineKw,
    annualMachineryDemandKwh: Math.round(annualMachineryDemandKwh * 10) / 10,
    annualMachinerySuppliedKwh: Math.round(annualMachinerySuppliedKwh * 10) / 10,
    annualUnusedSurplusKwh: Math.round(annualUnusedSurplusKwh * 10) / 10,
    annualDeficitKwh: Math.round(annualDeficitKwh * 10) / 10,
    surplusUtilizationPct,
    recommendedExtraPvKw,
    recommendedTotalPvKw,
    peakPowerStatus,
    summaryNote
  }
}
