<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref, watch } from 'vue'
import { MapPin, LocateFixed, Sun } from 'lucide-vue-next'
import { BANGLADESH_DISTRICTS, getDistrictLiftingDepths } from '~/data/bangladeshDistricts'
import type { SredaPanelRecord } from '~/utils/pumpPvEngine'

const props = withDefaults(
  defineProps<{
    lat: number
    lon: number
    district: string
    division: string
    sredaPanels?: SredaPanelRecord[]
    showSredaOverlay?: boolean
    heightClass?: string
  }>(),
  {
    sredaPanels: () => [],
    showSredaOverlay: false,
    heightClass: 'h-72 sm:h-80 lg:h-96'
  }
)

const emit = defineEmits<{
  (e: 'select-coords', lat: number, lon: number): void
  (e: 'select-district', districtName: string): void
}>()

const mapContainer = ref<HTMLElement | null>(null)
const locating = ref(false)
const geoError = ref('')

let L: typeof import('leaflet') | null = null
let mapInstance: import('leaflet').Map | null = null
let markerInstance: import('leaflet').Marker | null = null
let sredaLayer: import('leaflet').LayerGroup | null = null

const quickDistricts = ['Mymensingh', 'Bogra', 'Dinajpur', 'Rajshahi', 'Dhaka', 'Khulna', 'Barisal', 'Sylhet']

function createCustomPin(leaflet: typeof import('leaflet')) {
  return leaflet.divIcon({
    className: 'smartsip-pin',
    html: `<div style="width:28px;height:28px;border-radius:50% 50% 50% 0;background:#31512A;border:3px solid #FDD062;transform:rotate(-45deg);box-shadow:0 4px 12px rgba(49,81,42,0.45);display:flex;align-items:center;justify-content:center;">
      <div style="width:8px;height:8px;border-radius:50%;background:#FDD062;transform:rotate(45deg);"></div>
    </div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 28],
    popupAnchor: [0, -28]
  })
}

function updateMarkerAndPopup(lat: number, lon: number, districtName: string) {
  if (!L || !mapInstance) return
  const depths = getDistrictLiftingDepths(districtName)
  const popupHtml = `
    <div style="font-family:Roboto,system-ui,sans-serif;min-width:175px;">
      <div style="font-family:Prata,Georgia,serif;font-weight:500;color:#31512A;font-size:14px;">${districtName} District</div>
      <div style="font-size:11px;color:#777777;margin-bottom:6px;">${lat.toFixed(4)}°N, ${lon.toFixed(4)}°E</div>
      <div style="font-size:11px;display:grid;grid-template-columns:1fr 1fr 1fr;gap:4px;background:#F0EFEB;padding:5px 7px;border:1px solid #E2DFD5;">
        <div><span style="color:#777777;">Boro</span><br/><strong style="color:#31512A;">${depths.boro}m</strong></div>
        <div><span style="color:#777777;">Aus</span><br/><strong style="color:#1D86B8;">${depths.aus}m</strong></div>
        <div><span style="color:#777777;">Aman</span><br/><strong style="color:#5B8C51;">${depths.aman}m</strong></div>
      </div>
    </div>
  `
  if (!markerInstance) {
    markerInstance = L.marker([lat, lon], {
      draggable: true,
      icon: createCustomPin(L)
    }).addTo(mapInstance)

    markerInstance.on('dragend', () => {
      const pos = markerInstance?.getLatLng()
      if (pos) {
        emit('select-coords', pos.lat, pos.lng)
      }
    })
  } else {
    markerInstance.setLatLng([lat, lon])
  }
  markerInstance.bindPopup(popupHtml)
}

function renderSredaMarkers() {
  if (!L || !mapInstance) return
  if (sredaLayer) {
    sredaLayer.clearLayers()
  } else {
    sredaLayer = L.layerGroup().addTo(mapInstance)
  }

  if (!props.showSredaOverlay || !props.sredaPanels.length) return

  for (const p of props.sredaPanels) {
    const circle = L.circleMarker([p.lat, p.lon], {
      radius: 6,
      fillColor: '#ECB41C',
      color: '#31512A',
      weight: 2,
      opacity: 1,
      fillOpacity: 0.92
    })
    circle.bindPopup(`
      <div style="font-family:Roboto,system-ui,sans-serif;font-size:12px;">
        <div style="font-family:Prata,Georgia,serif;color:#31512A;font-size:13px;">SREDA SIP #${p.kid}</div>
        <div><strong style="color:#9D6B34;">${p.dcCapacityKw} kWp DC</strong></div>
        <div style="color:#54595F;font-size:11px;">${p.upazila}, ${p.district}</div>
        <div style="color:#777777;font-size:10px;">${p.agency}</div>
        ${p.distanceKm !== undefined ? `<div style="color:#5B8C51;font-weight:600;margin-top:2px;">${p.distanceKm} km away</div>` : ''}
      </div>
    `)
    circle.addTo(sredaLayer)
  }
}

onMounted(async () => {
  if (!mapContainer.value) return
  L = await import('leaflet')

  mapInstance = L.map(mapContainer.value, {
    center: [props.lat, props.lon],
    zoom: 7,
    minZoom: 6,
    maxZoom: 16,
    maxBounds: [
      [20.2, 87.5],
      [27.0, 93.2]
    ]
  })

  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors'
  }).addTo(mapInstance)

  mapInstance.on('click', (e: import('leaflet').LeafletMouseEvent) => {
    emit('select-coords', e.latlng.lat, e.latlng.lng)
  })

  updateMarkerAndPopup(props.lat, props.lon, props.district)
  renderSredaMarkers()
})

onBeforeUnmount(() => {
  if (mapInstance) {
    mapInstance.remove()
    mapInstance = null
  }
})

watch(
  () => [props.lat, props.lon, props.district] as const,
  ([newLat, newLon, newDist]) => {
    if (!mapInstance) return
    updateMarkerAndPopup(newLat, newLon, newDist)
    mapInstance.panTo([newLat, newLon], { animate: true, duration: 0.5 })
  }
)

watch(
  () => [props.sredaPanels, props.showSredaOverlay],
  () => {
    renderSredaMarkers()
  },
  { deep: true }
)

function locateUserGps() {
  geoError.value = ''
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    geoError.value = 'Geolocation is not supported on this browser.'
    return
  }
  locating.value = true
  navigator.geolocation.getCurrentPosition(
    pos => {
      locating.value = false
      const { latitude, longitude } = pos.coords
      if (latitude < 20.3 || latitude > 26.8 || longitude < 87.8 || longitude > 92.9) {
        geoError.value = 'Detected GPS is outside Bangladesh. Click the map or pick a district.'
        return
      }
      emit('select-coords', latitude, longitude)
    },
    () => {
      locating.value = false
      geoError.value = 'Could not read GPS location. Please tap directly on the Bangladesh map.'
    },
    { enableHighAccuracy: true, timeout: 7000 }
  )
}
</script>

<template>
  <div class="space-y-3">
    <!-- Top bar: District Dropdown + GPS button -->
    <div class="flex flex-col sm:flex-row gap-2">
      <div class="flex-1">
        <label class="sr-only" for="district-select">Select Bangladesh District</label>
        <select
          id="district-select"
          :value="district"
          class="w-full rounded-lg border border-[#E2DFD5] bg-white px-3.5 py-2.5 text-sm font-medium text-[#31512A] focus:border-[#5B8C51] focus:outline-none focus:ring-2 focus:ring-[#5B8C51]/20"
          @change="emit('select-district', ($event.target as HTMLSelectElement).value)"
        >
          <option v-for="d in BANGLADESH_DISTRICTS" :key="d.name" :value="d.name">
            {{ d.name }} ({{ d.division }} Division)
          </option>
        </select>
      </div>
      <button
        type="button"
        :disabled="locating"
        class="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#5B8C51] bg-[#F3F7F2] px-4 py-2.5 text-sm font-medium text-[#31512A] hover:bg-[#5B8C51] hover:text-white transition disabled:opacity-60"
        @click="locateUserGps"
      >
        <LocateFixed class="w-4 h-4" :class="{ 'animate-spin': locating }" />
        <span>{{ locating ? 'Locating...' : 'My GPS' }}</span>
      </button>
    </div>

    <p v-if="geoError" class="text-xs text-[#7D501E] bg-[#FEF8DB] border border-[#FDD062] rounded-lg px-3 py-1.5">
      {{ geoError }}
    </p>

    <!-- Interactive Leaflet Map -->
    <div class="relative rounded-lg overflow-hidden border border-[#E2DFD5] shadow-sm bg-[#F0EFEB]">
      <div ref="mapContainer" :class="heightClass" class="w-full" />
      <div
        class="pointer-events-none absolute bottom-2.5 left-2.5 z-[400] flex flex-wrap items-center gap-1.5 rounded-full bg-white/95 backdrop-blur px-3.5 py-1.5 text-xs shadow border border-[#E2DFD5]"
      >
        <MapPin class="w-3.5 h-3.5 text-[#5B8C51]" />
        <span class="font-semibold text-[#31512A]">{{ district }}</span>
        <span class="text-[#ADADAD]">•</span>
        <span class="text-[#777777] font-mono text-[11px]">{{ lat.toFixed(4) }}°N, {{ lon.toFixed(4) }}°E</span>
        <span
          v-if="showSredaOverlay && sredaPanels.length"
          class="ml-1 inline-flex items-center gap-1 text-[#9D6B34] font-semibold"
        >
          <Sun class="w-3 h-3 text-[#ECB41C]" />
          {{ sredaPanels.length }} nearby SREDA SIPs
        </span>
      </div>
    </div>

    <!-- Quick Regional Chips -->
    <div class="flex flex-wrap items-center gap-1.5">
      <span class="text-xs font-medium text-[#777777] mr-1">Quick select:</span>
      <button
        v-for="q in quickDistricts"
        :key="q"
        type="button"
        class="rounded-full px-3 py-1 text-xs font-medium transition border"
        :class="
          district === q
            ? 'bg-[#31512A] text-white border-[#31512A]'
            : 'bg-white text-[#54595F] border-[#E2DFD5] hover:border-[#5B8C51] hover:text-[#31512A]'
        "
        @click="emit('select-district', q)"
      >
        {{ q }}
      </button>
    </div>
  </div>
</template>
