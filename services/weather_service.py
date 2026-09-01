import requests
import pandas as pd
import numpy as np
import streamlit as st
from datetime import datetime, timedelta
from typing import Dict, Any, Tuple

# Representative Bangladesh 12-month fallback climate data (Jan-Dec)
# Based on BMD / FAO Penman-Monteith agro-climatic averages
BANGLADESH_CLIMATE_FALLBACK = {
    "month": [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    "month_abbr": ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
    "et0_daily_mean": [2.6, 3.5, 4.4, 5.8, 5.1, 4.2, 4.1, 3.4, 3.7, 3.2, 3.3, 2.8],
    "et0_total_mm": [80.6, 98.0, 136.4, 174.0, 158.1, 126.0, 127.1, 105.4, 111.0, 99.2, 99.0, 86.8],
    "rain_total_mm": [7.0, 25.0, 55.0, 130.0, 270.0, 450.0, 500.0, 400.0, 300.0, 160.0, 20.0, 5.0],
    "tmax": [25.5, 28.5, 32.5, 34.5, 33.5, 32.0, 31.5, 31.5, 31.8, 31.0, 29.0, 26.0],
    "tmin": [12.5, 15.5, 20.0, 23.5, 24.5, 25.5, 26.0, 26.0, 25.5, 23.0, 18.0, 13.5],
    "solar_rad_kwh_m2": [4.2, 4.9, 5.6, 6.1, 5.5, 4.6, 4.2, 4.1, 4.3, 4.5, 4.4, 4.1]
}

@st.cache_data(ttl=86400, show_spinner=False)
def fetch_historical_weather(lat: float, lon: float, year: int = 2024) -> Tuple[pd.DataFrame, pd.DataFrame, bool]:
    """
    Fetches historical daily weather & ET0 data from Open-Meteo Archive API.
    Returns:
      (daily_df, monthly_df, is_live_data)
    """
    url = "https://archive-api.open-meteo.com/v1/archive"
    start_date = f"{year}-01-01"
    end_date = f"{year}-12-31"
    
    params = {
        "latitude": round(lat, 4),
        "longitude": round(lon, 4),
        "start_date": start_date,
        "end_date": end_date,
        "daily": [
            "et0_fao_evapotranspiration",
            "precipitation_sum",
            "temperature_2m_max",
            "temperature_2m_min",
            "shortwave_radiation_sum"
        ],
        "timezone": "auto"
    }
    
    try:
        resp = requests.get(url, params=params, timeout=8)
        if resp.status_code == 200:
            data = resp.json()
            daily_dict = data.get("daily", {})
            if "time" in daily_dict and len(daily_dict["time"]) > 0:
                df_daily = pd.DataFrame(daily_dict)
                df_daily["time"] = pd.to_datetime(df_daily["time"])
                df_daily["month"] = df_daily["time"].dt.month
                
                # Monthly aggregation
                monthly = df_daily.groupby("month").agg(
                    et0_daily_mean=("et0_fao_evapotranspiration", "mean"),
                    et0_total_mm=("et0_fao_evapotranspiration", "sum"),
                    rain_total_mm=("precipitation_sum", "sum"),
                    tmax=("temperature_2m_max", "mean"),
                    tmin=("temperature_2m_min", "mean"),
                    solar_rad_mj=("shortwave_radiation_sum", "mean")
                ).reset_index()
                
                months_abbr = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
                monthly["month_abbr"] = [months_abbr[m - 1] for m in monthly["month"]]
                # Convert MJ/m2/day to kWh/m2/day: 1 MJ = 0.277778 kWh
                monthly["solar_rad_kwh_m2"] = monthly["solar_rad_mj"] * 0.277778
                
                return df_daily, monthly, True
    except Exception as e:
        # Fallback to local representative climate dataset
        pass
    
    # Return fallback dataset
    df_monthly = pd.DataFrame(BANGLADESH_CLIMATE_FALLBACK)
    return pd.DataFrame(), df_monthly, False

def get_monthly_climate_summary(lat: float, lon: float) -> pd.DataFrame:
    """Convenience helper to get monthly climate summary table."""
    _, df_monthly, _ = fetch_historical_weather(lat, lon)
    return df_monthly
