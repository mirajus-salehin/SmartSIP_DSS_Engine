# Smart SIP+ DSS
[![Netlify Status](https://api.netlify.com/api/v1/badges/5e11c874-6e32-4ab7-b3a0-ce4f73b06597/deploy-status)](https://app.netlify.com/projects/smartsipplusdss/deploys) 


![version](https://img.shields.io/badge/version-1.0.0-0969da)

**Solar Irrigation Pump  and Energy Consuming Technology Decision Support System for Bangladesh**

Smart SIP+ DSS is an installable web app (PWA) that helps farmers, extension officers and solar irrigation pump (SIP) operators in Bangladesh to:

1. **Estimate crop water needs and plan irrigation** using the FAO-56 Penman-Monteith method and real historical weather.
2. **Size the pump and solar array.** It suggests a standard pump size and the PV capacity to run it, based on local groundwater lifting depth.
3. **Use surplus solar energy.** It checks month by month whether extra solar power can run farm machinery such as cold storage, dryers, reapers, threshers and EV chargers.
4. **Produce a summary report** that can be printed, saved as PDF, or exported as JSON.

🌐 Live: https://smartsipplusdss.netlify.app

---

## Features

| Area | What it does |
|------|--------------|
| **Farmer & field setup** | Farmer profile, Leaflet/OpenStreetMap location picker that finds the nearest district and division, field size in local units (Acre, Hectare, Bigha, Decimal/Shotok, Katha, Kani, m²), crop selection |
| **Irrigation tab** | FAO-56 daily root-zone soil water balance with crop coefficients (Kc) for each growth stage, USDA-SCS effective rainfall, soil types (Clay, Clay Loam, Loam, Sandy Loam), irrigation methods (Flood, AWD, Furrow, Sprinkler, Drip), paddy percolation, and settings for planting date, wind and temperature |
| **PV selection tab** | Total dynamic head from district lifting depth by season (Boro/Aus/Aman), pump hydraulic and shaft power, nearest standard pump size (0.5–30 HP), PV array size, panel count, array area, inverter rating, and the nearest existing SREDA-registered solar installations for comparison |
| **Machinery tab** | Default Smart SIP+ machinery set with several power presets each, editable kW, quantity, hours and active months, custom loads, and a month-by-month check of whether surplus energy covers them |
| **Summary tab** | Combined report with Print / Save PDF and JSON export |
| **Modes** | `Pump only` or `Pump + Technologies` (adds surplus-energy machinery) |
| **Offline-ready PWA** | Workbox caching for Open-Meteo, OSM tiles and Google Fonts. Your inputs are saved in `localStorage` |

### Supported crops
T. Aus, T. Aman, Boro, Wheat, Maize, Potato/Tomato, Pulses, Oilseeds, Sunflower, Winter vegetables (from `db/crop_coefficients.json`).

### Default machinery loads
Cold Storage, Solar Hybrid Dryer, BAU STR Dryer, E-Reaper, E-Thresher, EV Charging (Easybike / Agri-EV).

---

## Tech stack

- [Nuxt 3](https://nuxt.com) + Vue 3 + TypeScript
- Tailwind CSS (`@nuxtjs/tailwindcss`)
- `@vite-pwa/nuxt` (manifest + Workbox service worker)
- Chart.js via `vue-chartjs`
- Leaflet (map picker)
- `lucide-vue-next` icons
- Hosted on Netlify. The `/` route is prerendered and all calculations run in the browser, so there is no backend.

---

## Project structure

```
├── app.vue
├── pages/index.vue                # App shell: setup → dashboard, tabs, mode toggle
├── components/
│   ├── SetupLanding.vue           # Farmer profile, location, field & crop setup
│   ├── BangladeshMapPicker.vue    # Leaflet map location picker
│   ├── SmartSipFooter.vue
│   ├── charts/                    # SmartBarChart, SmartLineChart (Chart.js)
│   └── tabs/                      # IrrigationTab, PvSelectionTab, MachineryTab, SummaryTab
├── composables/useSmartSipStore.ts  # Global state, derived calculations, localStorage persistence
├── utils/
│   ├── weatherService.ts          # Open-Meteo archive fetch + FAO-56 Penman-Monteith ET0 + BD fallback climate
│   ├── irrigationEngine.ts        # Crop database, Kc curves, effective rainfall, soil water balance
│   ├── pumpPvEngine.ts            # Pump/PV sizing, surplus energy balance, SREDA nearest panels
│   └── machineryEngine.ts         # Machinery catalogue & feasibility evaluation
├── data/bangladeshDistricts.ts    # District/division centroids, lifting depths, haversine helpers
├── db/                            # Source datasets
│   ├── crop_coefficients.json     # Base planting dates & Kc (initial / mid / end)
│   ├── lifting_depth.json         # District-wise median STW lifting depth per season
│   ├── SREDA_data_2026_updated.csv# SREDA solar installation registry (capacity, location)
│   └── BD_Cropping Patterns.xlsx
├── public/
│   ├── data/sreda_panels.json     # Compact SREDA dataset loaded at runtime
│   ├── icons/ , images/           # PWA icons & logo
├── *.py                           # Original Python/Streamlit reference implementations
│                                  # (weather_service.py, pump_pv_service.py, pv_selector.py)
├── nuxt.config.ts
└── tailwind.config.ts
```

> The Python files are the original Streamlit prototype. They were ported to the TypeScript engines in `utils/` and are not used by the web app.

---

## Methodology (brief)

- **Reference ET₀:** FAO-56 Penman-Monteith, from daily Open-Meteo archive data (`archive-api.open-meteo.com`) for the selected location and year. If the request fails, the app uses Bangladesh BMD/FAO monthly climate averages.
- **Crop water use:** ETc = Kc × ET₀. Kc follows the four FAO-56 growth stages (Initial, Development, Mid-season, Late).
- **Effective rainfall:** USDA-SCS method.
- **Irrigation need:** daily soil water balance using total available water for the soil type, root depth and depletion fraction (p), plus percolation for paddy. The result is divided by the efficiency of the chosen irrigation method.
- **Pump sizing:**
  `P_hyd (kW) = 9.81 × Q (m³/h) × TDH (m) / 3600`, `P_pump = P_hyd / η_pump`, rounded up to the next standard HP size.
  TDH = seasonal district static lift + friction/drawdown, or a value you enter yourself.
- **PV sizing:** about a 2× PV-to-pump ratio with a performance ratio of about 0.82 (both adjustable), rounded to whole panels of the chosen wattage.
- **Surplus energy:** monthly PV output (from local irradiance) minus the pumping energy each month. The surplus is checked against the selected machinery loads.

---

## Getting started

**Requirements:** Node.js 18+ (the Netlify builds use Node 24).

```bash
npm install          # also runs `nuxt prepare`
npm run dev          # http://localhost:3000
```

Other scripts:

```bash
npm run build        # Production build
npm run generate     # Static generation
npm run preview      # Preview the production build
```

No environment variables or API keys are required. Open-Meteo and OpenStreetMap are used without keys.

---

## Deployment

The project is deployed on **Netlify**:

- Build command: `npm run build`
- Publish directory: `dist`
- Production branch: `main`

Netlify detects Nuxt automatically, so no `netlify.toml` is needed.

---

## Data sources

- **Open-Meteo Historical Weather API:** daily temperature, rainfall, radiation and ET₀
- **FAO-56** (Allen et al., 1998): Penman-Monteith ET₀, crop coefficients, soil water parameters
- **Bangladesh district groundwater lifting depths** (STW median, Boro/Aus/Aman)
- **SREDA** (Sustainable & Renewable Energy Development Authority): registered solar installations
- **BMD** agro-climatic averages (offline fallback)

---

## Acknowledgements

Developed as part of the **Smart SIP+** project ([smartsipplus.org](https://smartsipplus.org/)).

**Partners:** Bangladesh Agricultural University (BAU), Birmingham City University (BCU), Bright Green Energy Foundation (BGEF), WSUP & Thingitude.

**Funding:** UK Research and Innovation (UKRI) through the Ayrton Challenge Programme (Award reference UKRI315).

---
