import json
import os
import pandas as pd
import numpy as np
from typing import Dict, Any, Tuple, Optional
from services.pv_selector import find_nearest_panels, capacity_range

PUMP_DB_PATH = os.path.join(os.path.dirname(__file__), "..", "db", "pump,json")

# Standard commercial pump sizes (Horsepower)
STANDARD_PUMP_HP = [0.5, 1.0, 1.5, 2.0, 3.0, 5.0, 7.5, 10.0, 15.0, 20.0, 25.0, 30.0]

def load_pump_head_database(json_path: str = PUMP_DB_PATH) -> Dict[str, Any]:
    """Loads division-wise pump head ranges (DTW, STW, LLP) from db/pump,json."""
    if not os.path.exists(json_path):
        json_path = "db/pump,json"
    if os.path.exists(json_path):
        with open(json_path, "r", encoding="utf-8") as f:
            return json.load(f)
    return {}

def get_division_from_coords(lat: float, lon: float) -> str:
    """
    Infers the closest Bangladesh administrative division based on coordinate centroids.
    """
    division_centroids = {
        "Dhaka": (23.8103, 90.4125),
        "Chattogram": (22.3569, 91.7832),
        "Rajshahi": (24.3745, 88.6042),
        "Rangpur": (25.7439, 89.2752),
        "Khulna": (22.8456, 89.5403),
        "Barishal": (22.7010, 90.3535),
        "Sylhet": (24.8949, 91.8687),
        "Mymensingh": (24.7471, 90.4203)
    }
    
    closest_div = "Dhaka"
    min_dist_sq = float("inf")
    
    for div, (clat, clon) in division_centroids.items():
        dist_sq = (lat - clat) ** 2 + (lon - clon) ** 2
        if dist_sq < min_dist_sq:
            min_dist_sq = dist_sq
            closest_div = div
            
    return closest_div

def get_recommended_head(division: str, pump_type: str = "STW") -> Tuple[float, float, float]:
    """
    Returns (min_head, max_head, default_head) in meters for the given division and pump type.
    """
    db = load_pump_head_database()
    div_data = db.get(division, db.get("Dhaka", {}))
    pt_data = div_data.get(pump_type, {"min": 5.0, "max": 15.0})
    min_h = pt_data.get("min", 5.0)
    max_h = pt_data.get("max", 15.0)
    mean_h = (min_h + max_h) / 2.0
    return min_h, max_h, round(mean_h, 1)

def calculate_pump_and_pv_capacity(
    peak_daily_water_m3: float,
    operating_hours: float = 6.0,
    head_meters: float = 12.0,
    pump_efficiency: float = 0.65,
    panel_wattage: int = 550
) -> Dict[str, Any]:
    """
    Calculates required pump capacity based on field irrigation requirement,
    and determines recommended Solar PV capacity (strictly PV = 2 x Pump Capacity).
    """
    # Safeguard against zero or negative water requirement
    if peak_daily_water_m3 <= 0:
        peak_daily_water_m3 = 5.0  # minimal baseline
        
    operating_hours = max(1.0, float(operating_hours))
    head_meters = max(1.0, float(head_meters))
    pump_efficiency = max(0.2, min(0.95, float(pump_efficiency)))
    
    # 1. Flow Rate Required
    flow_rate_m3_hr = peak_daily_water_m3 / operating_hours
    flow_rate_lps = (flow_rate_m3_hr * 1000.0) / 3600.0
    flow_rate_gpm = flow_rate_m3_hr * 4.40287
    
    # 2. Hydraulic Power (Theoretical Water Power)
    # P_hyd (kW) = (rho * g * Q * H) / 1000 = (9.81 * Q(m3/hr) * H(m)) / 3600
    hyd_power_kw = (9.81 * flow_rate_m3_hr * head_meters) / 3600.0
    
    # 3. Pump Motor Power (Pump Capacity)
    pump_power_kw = hyd_power_kw / pump_efficiency
    pump_power_hp = pump_power_kw / 0.7457
    
    # Match with nearest standard commercial pump rating
    standard_hp = STANDARD_PUMP_HP[-1]
    for hp in STANDARD_PUMP_HP:
        if hp >= pump_power_hp:
            standard_hp = hp
            break
            
    recommended_pump_kw = round(standard_hp * 0.7457, 2)
    pv_capacity_kw = round(pump_power_kw * 2.0, 2)
    pv_capacity_standard_kw = round(recommended_pump_kw * 2.0, 2)
    
    # 5. Solar Module Configuration
    panel_w = float(panel_wattage)
    num_panels_calculated = int(np.ceil((pv_capacity_kw * 1000.0) / panel_w))
    num_panels_standard = int(np.ceil((pv_capacity_standard_kw * 1000.0) / panel_w))
    actual_pv_kw = round((num_panels_standard * panel_w) / 1000.0, 2)
    
    # Array footprint area (assuming ~200 W/m2 efficiency for modern mono-PERC modules)
    array_area_m2 = round((actual_pv_kw * 1000.0) / 200.0, 1)
    
    # Recommended Solar Inverter / Pump Controller Rating (typically 1.25x pump rating)
    inverter_rating_kw = round(recommended_pump_kw * 1.25, 2)
    inverter_rating_hp = round(standard_hp * 1.25, 1)
    
    # Daily estimated solar energy generation (assuming 4.5 peak sun hours/day in Bangladesh)
    daily_energy_kwh = round(actual_pv_kw * 4.5 * 0.82, 2)  # 82% PR
    
    return {
        "flow_rate_m3_hr": round(flow_rate_m3_hr, 2),
        "flow_rate_lps": round(flow_rate_lps, 2),
        "flow_rate_gpm": round(flow_rate_gpm, 1),
        "head_meters": round(head_meters, 1),
        "operating_hours": round(operating_hours, 1),
        "pump_efficiency_pct": round(pump_efficiency * 100.0, 1),
        "hyd_power_kw": round(hyd_power_kw, 2),
        "pump_power_kw": round(pump_power_kw, 2),
        "pump_power_hp": round(pump_power_hp, 2),
        "recommended_pump_hp": standard_hp,
        "recommended_pump_kw": recommended_pump_kw,
        "pv_capacity_kw": pv_capacity_kw,
        "pv_capacity_standard_kw": pv_capacity_standard_kw,
        "panel_wattage": int(panel_wattage),
        "num_panels": num_panels_standard,
        "actual_pv_kw": actual_pv_kw,
        "array_area_m2": array_area_m2,
        "inverter_rating_kw": inverter_rating_kw,
        "inverter_rating_hp": inverter_rating_hp,
        "daily_energy_kwh": daily_energy_kwh
    }
