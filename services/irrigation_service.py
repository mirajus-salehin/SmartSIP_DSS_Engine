import pandas as pd
import numpy as np
from typing import Dict, Any, List, Optional
from services.crop_service import get_crop_by_id, get_all_crops
from services.weather_service import fetch_historical_weather

# Unit conversion constants to square meters (m2)
AREA_CONVERSIONS = {
    "Acre": 4046.85642,
    "Hectare": 10000.0,
    "Bigha (Standard)": 1333.333,
    "Decimal / Shotok": 40.4686,
    "Square Meter (m²)": 1.0
}

# Irrigation application efficiencies
IRRIGATION_EFFICIENCIES = {
    "Surface / Furrow / Flood": 0.65,
    "Sprinkler Irrigation": 0.75,
    "Drip / Micro-Irrigation": 0.88
}

def convert_area_to_sqm(value: float, unit: str = "Acre") -> float:
    """Converts land area from given unit to square meters (m2)."""
    factor = AREA_CONVERSIONS.get(unit, 4046.85642)
    return float(value) * factor

def calculate_effective_rainfall(rain_mm: float) -> float:
    """
    Calculates effective rainfall (Pe) in mm using USDA Soil Conservation Service (SCS) method.
    """
    if rain_mm <= 0:
        return 0.0
    if rain_mm > 75.0:
        pe = max(0.0, rain_mm * 0.8 - 25.0)
    else:
        pe = max(0.0, rain_mm * 0.6 - 10.0)
    return min(pe, rain_mm)

def calculate_crop_irrigation_demand(
    crop_id: str,
    lat: float,
    lon: float,
    field_size: float = 1.0,
    field_unit: str = "Acre",
    irrigation_method: str = "Surface / Furrow / Flood"
) -> Dict[str, Any]:
    """
    Calculates complete monthly and seasonal irrigation water requirement for a given crop.
    """
    crop = get_crop_by_id(crop_id)
    if not crop:
        return {}
    
    field_sqm = convert_area_to_sqm(field_size, field_unit)
    field_acres = field_sqm / 4046.85642
    eff = IRRIGATION_EFFICIENCIES.get(irrigation_method, 0.65)
    
    _, df_monthly, is_live = fetch_historical_weather(lat, lon)
    kc_monthly = crop.get("kc_monthly", {})
    
    monthly_records = []
    
    for _, row in df_monthly.iterrows():
        m_abbr = row["month_abbr"]
        kc = kc_monthly.get(m_abbr)
        
        # Only process months where crop is in the ground (Kc is not None)
        if kc is not None:
            et0 = float(row["et0_total_mm"])
            etc = et0 * kc
            rain = float(row["rain_total_mm"])
            pe = calculate_effective_rainfall(rain)
            nir = max(0.0, etc - pe)
            gir = nir / eff
            vol_m3 = (gir / 1000.0) * field_sqm
            vol_liters = vol_m3 * 1000.0
            
            monthly_records.append({
                "month_num": int(row["month"]),
                "month": m_abbr,
                "et0_mm": round(et0, 1),
                "kc": round(kc, 2),
                "etc_mm": round(etc, 1),
                "rain_mm": round(rain, 1),
                "pe_mm": round(pe, 1),
                "nir_mm": round(nir, 1),
                "gir_mm": round(gir, 1),
                "water_m3": round(vol_m3, 1),
                "water_liters": round(vol_liters, 0)
            })
    
    df_schedule = pd.DataFrame(monthly_records)
    
    if df_schedule.empty:
        # Fallback if no matching months found (e.g. crop definition anomaly)
        total_etc = 0.0
        total_gir = 0.0
        total_m3 = 0.0
        peak_monthly_gir = 0.0
        peak_month = "N/A"
        peak_daily_m3 = 0.0
        peak_daily_lps = 0.0
    else:
        total_etc = df_schedule["etc_mm"].sum()
        total_gir = df_schedule["gir_mm"].sum()
        total_m3 = df_schedule["water_m3"].sum()
        
        peak_row = df_schedule.loc[df_schedule["gir_mm"].idxmax()]
        peak_monthly_gir = peak_row["gir_mm"]
        peak_month = peak_row["month"]
        # Peak daily water demand (assumes 30 days in peak month)
        peak_daily_mm = peak_monthly_gir / 30.0
        peak_daily_m3 = (peak_daily_mm / 1000.0) * field_sqm
        # Equivalent continuous flow in liters per second (24 hr basis)
        peak_daily_lps = (peak_daily_m3 * 1000.0) / 86400.0
        
    return {
        "crop": crop,
        "crop_id": crop_id,
        "crop_name": crop["display_name"],
        "field_size": field_size,
        "field_unit": field_unit,
        "field_sqm": field_sqm,
        "field_acres": field_acres,
        "irrigation_method": irrigation_method,
        "efficiency": eff,
        "schedule_df": df_schedule,
        "total_etc_mm": round(total_etc, 1),
        "total_gir_mm": round(total_gir, 1),
        "total_water_m3": round(total_m3, 1),
        "total_water_liters": round(total_m3 * 1000.0, 0),
        "peak_month": peak_month,
        "peak_monthly_gir_mm": round(peak_monthly_gir, 1),
        "peak_daily_water_m3": round(peak_daily_m3, 2),
        "peak_daily_water_liters": round(peak_daily_m3 * 1000.0, 0),
        "peak_daily_lps": round(peak_daily_lps, 3),
        "is_live_weather": is_live
    }

def get_growth_stage_breakdown(crop: Dict[str, Any], total_gir_mm: float, total_m3: float) -> pd.DataFrame:
    """
    Estimates water consumption and irrigation depth across FAO-56 crop growth stages.
    """
    kc = crop.get("kc", {})
    initial_kc = kc.get("initial", 0.4)
    mid_kc = kc.get("mid", 1.1)
    end_kc = kc.get("end", 0.6)
    
    # Proportions based on FAO-56 stage duration and crop coefficients
    stage_weights = [0.18, 0.52, 0.30]
    stages = [
        {"Stage": "1. Initial Stage (Establishment)", "Proportion (%)": 18, "Kc Avg": initial_kc, "Description": "Germination and early vegetative growth; frequent light irrigation"},
        {"Stage": "2. Mid-Season Stage (Flowering / Yield Formation)", "Proportion (%)": 52, "Kc Avg": mid_kc, "Description": "Peak canopy and reproductive development; critical moisture sensitivity"},
        {"Stage": "3. Late Season Stage (Ripening / Maturation)", "Proportion (%)": 30, "Kc Avg": end_kc, "Description": "Grain filling / ripening; gradual tapering of irrigation before harvest"}
    ]
    
    for i, s in enumerate(stages):
        w = stage_weights[i]
        s["Water Depth (mm)"] = round(total_gir_mm * w, 1)
        s["Water Volume (m³)"] = round(total_m3 * w, 1)
        s["Water Volume (Liters)"] = round(total_m3 * w * 1000.0, 0)
        
    return pd.DataFrame(stages)
