import liftingDepthRaw from '~/db/lifting_depth.json'

export type SeasonKey = 'boro' | 'aus' | 'aman'

export interface DistrictInfo {
  name: string
  division: string
  lat: number
  lon: number
}

export interface LiftingDepthData {
  title: string
  source_file: string
  seasons: Record<
    SeasonKey,
    {
      measurement: string
      districts: Record<string, number>
    }
  >
}

export const LIFTING_DEPTH_DB = liftingDepthRaw as LiftingDepthData

/**
 * All 64 districts of Bangladesh matching the exact keys in db/lifting_depth.json
 * with accurate administrative headquarters coordinates.
 */
export const BANGLADESH_DISTRICTS: DistrictInfo[] = [
  { name: 'Bagerhat', division: 'Khulna', lat: 22.6516, lon: 89.7859 },
  { name: 'Bandarban', division: 'Chattogram', lat: 22.1953, lon: 92.2184 },
  { name: 'Barguna', division: 'Barishal', lat: 22.1592, lon: 90.1256 },
  { name: 'Barisal', division: 'Barishal', lat: 22.701, lon: 90.3535 },
  { name: 'Bhola', division: 'Barishal', lat: 22.6859, lon: 90.6482 },
  { name: 'Bogra', division: 'Rajshahi', lat: 24.8465, lon: 89.3776 },
  { name: 'Brahmanbaria', division: 'Chattogram', lat: 23.9571, lon: 91.1119 },
  { name: 'Chandpur', division: 'Chattogram', lat: 23.2333, lon: 90.6713 },
  { name: 'Chittagong', division: 'Chattogram', lat: 22.3569, lon: 91.7832 },
  { name: 'Chuadanga', division: 'Khulna', lat: 23.6402, lon: 88.8418 },
  { name: 'Comilla', division: 'Chattogram', lat: 23.4607, lon: 91.1809 },
  { name: "Cox's Bazar", division: 'Chattogram', lat: 21.4272, lon: 92.0058 },
  { name: 'Dhaka', division: 'Dhaka', lat: 23.8103, lon: 90.4125 },
  { name: 'Dinajpur', division: 'Rangpur', lat: 25.6279, lon: 88.6332 },
  { name: 'Faridpur', division: 'Dhaka', lat: 23.607, lon: 89.8429 },
  { name: 'Feni', division: 'Chattogram', lat: 23.0159, lon: 91.3976 },
  { name: 'Gaibandha', division: 'Rangpur', lat: 25.3297, lon: 89.543 },
  { name: 'Gazipur', division: 'Dhaka', lat: 23.9999, lon: 90.4203 },
  { name: 'Gopalganj', division: 'Dhaka', lat: 23.0051, lon: 89.8266 },
  { name: 'Habiganj', division: 'Sylhet', lat: 24.3749, lon: 91.4155 },
  { name: 'Jamalpur', division: 'Mymensingh', lat: 24.9375, lon: 89.9378 },
  { name: 'Jessore', division: 'Khulna', lat: 23.1664, lon: 89.2081 },
  { name: 'Jhalokati', division: 'Barishal', lat: 22.6406, lon: 90.1987 },
  { name: 'Jhenaidah', division: 'Khulna', lat: 23.5448, lon: 89.1539 },
  { name: 'Joypurhat', division: 'Rajshahi', lat: 25.0968, lon: 89.0227 },
  { name: 'Khagrachhari', division: 'Chattogram', lat: 23.1193, lon: 91.9847 },
  { name: 'Khulna', division: 'Khulna', lat: 22.8456, lon: 89.5403 },
  { name: 'Kishoreganj', division: 'Dhaka', lat: 24.4449, lon: 90.7766 },
  { name: 'Kurigram', division: 'Rangpur', lat: 25.8054, lon: 89.6362 },
  { name: 'Kushtia', division: 'Khulna', lat: 23.9013, lon: 89.1204 },
  { name: 'Lakshmipur', division: 'Chattogram', lat: 22.9425, lon: 90.8412 },
  { name: 'Lalmonirhat', division: 'Rangpur', lat: 25.9165, lon: 89.4532 },
  { name: 'Madaripur', division: 'Dhaka', lat: 23.1641, lon: 90.1897 },
  { name: 'Magura', division: 'Khulna', lat: 23.4855, lon: 89.4198 },
  { name: 'Manikganj', division: 'Dhaka', lat: 23.8644, lon: 90.0047 },
  { name: 'Maulvibazar', division: 'Sylhet', lat: 24.4829, lon: 91.7774 },
  { name: 'Meherpur', division: 'Khulna', lat: 23.7622, lon: 88.6318 },
  { name: 'Munshiganj', division: 'Dhaka', lat: 23.5422, lon: 90.5305 },
  { name: 'Mymensingh', division: 'Mymensingh', lat: 24.7471, lon: 90.4203 },
  { name: 'Naogaon', division: 'Rajshahi', lat: 24.7936, lon: 88.9318 },
  { name: 'Narail', division: 'Khulna', lat: 23.1725, lon: 89.5127 },
  { name: 'Narayanganj', division: 'Dhaka', lat: 23.6238, lon: 90.5 },
  { name: 'Narsingdi', division: 'Dhaka', lat: 23.9322, lon: 90.7154 },
  { name: 'Natore', division: 'Rajshahi', lat: 24.4206, lon: 89.0003 },
  { name: 'Nawabganj', division: 'Rajshahi', lat: 24.5965, lon: 88.2775 },
  { name: 'Netrakona', division: 'Mymensingh', lat: 24.8709, lon: 90.7279 },
  { name: 'Nilphamari', division: 'Rangpur', lat: 25.9318, lon: 88.856 },
  { name: 'Noakhali', division: 'Chattogram', lat: 22.8696, lon: 91.0994 },
  { name: 'Pabna', division: 'Rajshahi', lat: 24.0064, lon: 89.2372 },
  { name: 'Panchagarh', division: 'Rangpur', lat: 26.3411, lon: 88.5542 },
  { name: 'Patuakhali', division: 'Barishal', lat: 22.3596, lon: 90.3299 },
  { name: 'Pirojpur', division: 'Barishal', lat: 22.5841, lon: 89.972 },
  { name: 'Rajbari', division: 'Dhaka', lat: 23.7574, lon: 89.6445 },
  { name: 'Rajshahi', division: 'Rajshahi', lat: 24.3745, lon: 88.6042 },
  { name: 'Rangamati', division: 'Chattogram', lat: 22.6533, lon: 92.1789 },
  { name: 'Rangpur', division: 'Rangpur', lat: 25.7439, lon: 89.2752 },
  { name: 'Satkhira', division: 'Khulna', lat: 22.7185, lon: 89.0705 },
  { name: 'Shariatpur', division: 'Dhaka', lat: 23.2423, lon: 90.4348 },
  { name: 'Sherpur', division: 'Mymensingh', lat: 25.0205, lon: 90.0153 },
  { name: 'Sirajganj', division: 'Rajshahi', lat: 24.4534, lon: 89.7007 },
  { name: 'Sunamganj', division: 'Sylhet', lat: 25.0658, lon: 91.395 },
  { name: 'Sylhet', division: 'Sylhet', lat: 24.8949, lon: 91.8687 },
  { name: 'Tangail', division: 'Dhaka', lat: 24.2513, lon: 89.9167 },
  { name: 'Thakurgaon', division: 'Rangpur', lat: 26.0337, lon: 88.4617 }
]

/**
 * Division-wise borehole head ranges (m) by pump type (DTW, STW, LLP)
 * Ported from db/pump,json & pump_pv_service.py
 */
export const DIVISION_PUMP_HEADS: Record<
  string,
  Record<'DTW' | 'STW' | 'LLP', { min: number; max: number }>
> = {
  Rangpur: { DTW: { min: 9.77, max: 15.5 }, STW: { min: 5.07, max: 7.5 }, LLP: { min: 5.08, max: 5.75 } },
  Rajshahi: { DTW: { min: 13.41, max: 39.1 }, STW: { min: 7.18, max: 8.0 }, LLP: { min: 4.08, max: 5.8 } },
  Khulna: { DTW: { min: 7.52, max: 17.02 }, STW: { min: 4.07, max: 7.8 }, LLP: { min: 4.15, max: 5.08 } },
  Mymensingh: { DTW: { min: 13.82, max: 24.52 }, STW: { min: 7.4, max: 8.0 }, LLP: { min: 4.8, max: 5.6 } },
  Dhaka: { DTW: { min: 9.22, max: 19.42 }, STW: { min: 4.57, max: 8.0 }, LLP: { min: 4.65, max: 5.58 } },
  Barishal: { DTW: { min: 5.52, max: 7.52 }, STW: { min: 3.33, max: 4.5 }, LLP: { min: 2.2, max: 4.25 } },
  Sylhet: { DTW: { min: 7.52, max: 14.07 }, STW: { min: 5.23, max: 7.41 }, LLP: { min: 5.08, max: 6.8 } },
  Chattogram: { DTW: { min: 7.52, max: 19.12 }, STW: { min: 3.44, max: 7.3 }, LLP: { min: 3.52, max: 6.15 } }
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371
  const toRad = (deg: number) => (deg * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLon = toRad(lon2 - lon1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return R * c
}

export function findNearestDistrict(lat: number, lon: number): DistrictInfo & { distanceKm: number } {
  let closest = BANGLADESH_DISTRICTS[38] // Mymensingh default
  let minDist = Infinity
  for (const d of BANGLADESH_DISTRICTS) {
    const dist = haversineKm(lat, lon, d.lat, d.lon)
    if (dist < minDist) {
      minDist = dist
      closest = d
    }
  }
  return { ...closest, distanceKm: Math.round(minDist * 10) / 10 }
}

export function getDistrictByName(name: string): DistrictInfo | undefined {
  return BANGLADESH_DISTRICTS.find(d => d.name.toLowerCase() === name.toLowerCase())
}

/**
 * Returns seasonal lifting depths (in meters) for a district from db/lifting_depth.json
 */
export function getDistrictLiftingDepths(districtName: string): {
  boro: number
  aus: number
  aman: number
  measurements: Record<SeasonKey, string>
} {
  const seasons = LIFTING_DEPTH_DB.seasons
  const boro = seasons.boro.districts[districtName] ?? seasons.boro.districts['Dhaka'] ?? 6.29
  const aus = seasons.aus.districts[districtName] ?? seasons.aus.districts['Dhaka'] ?? 5.1
  const aman = seasons.aman.districts[districtName] ?? seasons.aman.districts['Dhaka'] ?? 4.95
  return {
    boro: Number(boro.toFixed(2)),
    aus: Number(aus.toFixed(2)),
    aman: Number(aman.toFixed(2)),
    measurements: {
      boro: seasons.boro.measurement,
      aus: seasons.aus.measurement,
      aman: seasons.aman.measurement
    }
  }
}

export function getDivisionFromCoords(lat: number, lon: number): string {
  const centroids: Record<string, [number, number]> = {
    Dhaka: [23.8103, 90.4125],
    Chattogram: [22.3569, 91.7832],
    Rajshahi: [24.3745, 88.6042],
    Rangpur: [25.7439, 89.2752],
    Khulna: [22.8456, 89.5403],
    Barishal: [22.701, 90.3535],
    Sylhet: [24.8949, 91.8687],
    Mymensingh: [24.7471, 90.4203]
  }
  let closestDiv = 'Dhaka'
  let minDistSq = Infinity
  for (const [div, [clat, clon]] of Object.entries(centroids)) {
    const distSq = (lat - clat) ** 2 + (lon - clon) ** 2
    if (distSq < minDistSq) {
      minDistSq = distSq
      closestDiv = div
    }
  }
  return closestDiv
}

export function getRecommendedHeadByPumpType(
  division: string,
  pumpType: 'DTW' | 'STW' | 'LLP' = 'STW'
): { min: number; max: number; mean: number } {
  const divData = DIVISION_PUMP_HEADS[division] || DIVISION_PUMP_HEADS['Dhaka']
  const range = divData[pumpType] || { min: 5.0, max: 15.0 }
  return {
    min: range.min,
    max: range.max,
    mean: Math.round(((range.min + range.max) / 2) * 10) / 10
  }
}
