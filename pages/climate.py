import streamlit as st
import pandas as pd
import plotly.graph_objects as go
from sidebar import show_sidebar
from ui.styles import load_styles
from services.weather_service import fetch_historical_weather
from services.pump_pv_service import get_division_from_coords

st.set_page_config(
    page_title="Climate & ET₀ Data - SmartSIP DSS",
    layout="wide"
)

st.markdown(
    """
    <style>
    div[data-testid="stSidebarNav"] {
        display: none !important;
    }
    </style>
    """,
    unsafe_allow_html=True
)

show_sidebar()
load_styles()

st.title("🌤️ Historical Climate & Evapotranspiration (ET₀)")
st.caption("Powered by Open-Meteo Historical Archive API (FAO-56 Penman-Monteith methodology).")

# Session state defaults
if "selected_location" not in st.session_state:
    st.session_state.selected_location = [23.8103, 90.4125]

lat, lon = st.session_state.selected_location
division = get_division_from_coords(lat, lon)

col_ctrl1, col_ctrl2 = st.columns([2, 1])
with col_ctrl1:
    st.markdown(f"📍 **Target Coordinates:** `{lat:.4f}° N, {lon:.4f}° E` ({division} Division)")
with col_ctrl2:
    selected_year = st.selectbox("Historical Climate Year", [2024, 2023, 2022], index=0)

# Fetch weather
with st.spinner("Fetching Open-Meteo climate dataset..."):
    df_daily, df_monthly, is_live = fetch_historical_weather(lat, lon, year=selected_year)

# Top Metrics
annual_et0 = df_monthly["et0_total_mm"].sum()
annual_rain = df_monthly["rain_total_mm"].sum()
peak_et0_month = df_monthly.loc[df_monthly["et0_total_mm"].idxmax()]["month_abbr"]
max_et0_val = df_monthly["et0_total_mm"].max()
avg_solar = df_monthly["solar_rad_kwh_m2"].mean()

m1, m2, m3, m4, m5 = st.columns(5)
with m1:
    st.metric("Annual Total ET₀", f"{annual_et0:,.1f} mm", help="Annual cumulative reference evapotranspiration")
with m2:
    st.metric("Annual Total Rainfall", f"{annual_rain:,.1f} mm", help="Annual cumulative precipitation")
with m3:
    st.metric("Peak ET₀ Month", f"{peak_et0_month} ({max_et0_val:.1f} mm)", help="Month with highest atmospheric water demand")
with m4:
    st.metric("Avg Daily Solar Insolation", f"{avg_solar:.2f} kWh/m²", help="Mean daily global horizontal irradiance")
with m5:
    st.metric("Data Feed Status", "🟢 Live API" if is_live else "🟡 Offline Model")

st.divider()

# Charts
col_ch1, col_ch2 = st.columns(2)

with col_ch1:
    st.subheader("Monthly Reference ET₀ vs. Rainfall")
    fig_et_rain = go.Figure()
    fig_et_rain.add_trace(go.Bar(x=df_monthly["month_abbr"], y=df_monthly["rain_total_mm"], name="Rainfall (mm)", marker_color="#34d399"))
    fig_et_rain.add_trace(go.Scatter(x=df_monthly["month_abbr"], y=df_monthly["et0_total_mm"], name="Reference ET₀ (mm)", mode="lines+markers", line=dict(color="#f59e0b", width=3), marker=dict(size=8)))
    fig_et_rain.update_layout(
        xaxis_title="Month",
        yaxis_title="mm / month",
        legend=dict(orientation="h", y=1.1, x=0),
        margin=dict(l=20, r=20, t=30, b=20),
        height=350
    )
    st.plotly_chart(fig_et_rain, use_container_width=True)

with col_ch2:
    st.subheader("Monthly Temperature & Solar Radiation")
    fig_temp = go.Figure()
    fig_temp.add_trace(go.Scatter(x=df_monthly["month_abbr"], y=df_monthly["tmax"], name="Max Temp (°C)", line=dict(color="#ef4444", width=2)))
    fig_temp.add_trace(go.Scatter(x=df_monthly["month_abbr"], y=df_monthly["tmin"], name="Min Temp (°C)", line=dict(color="#3b82f6", width=2), fill="tonexty", fillcolor="rgba(59,130,246,0.1)"))
    fig_temp.add_trace(go.Bar(x=df_monthly["month_abbr"], y=df_monthly["solar_rad_kwh_m2"] * 5, name="Solar Irradiance (scaled x5)", marker_color="#fbbf24", opacity=0.5))
    fig_temp.update_layout(
        xaxis_title="Month",
        yaxis_title="Temperature (°C)",
        legend=dict(orientation="h", y=1.1, x=0),
        margin=dict(l=20, r=20, t=30, b=20),
        height=350
    )
    st.plotly_chart(fig_temp, use_container_width=True)

# Table Summary
st.subheader("📋 12-Month Agro-Climatic Data Table")
display_climate = df_monthly[["month_abbr", "et0_daily_mean", "et0_total_mm", "rain_total_mm", "tmax", "tmin", "solar_rad_kwh_m2"]].copy()
display_climate.columns = ["Month", "Mean Daily ET₀ (mm/d)", "Total Monthly ET₀ (mm)", "Total Rain (mm)", "Max Temp (°C)", "Min Temp (°C)", "Solar Radiation (kWh/m²/d)"]

st.dataframe(
    display_climate.style.format({
        "Mean Daily ET₀ (mm/d)": "{:.2f}",
        "Total Monthly ET₀ (mm)": "{:.1f}",
        "Total Rain (mm)": "{:.1f}",
        "Max Temp (°C)": "{:.1f}",
        "Min Temp (°C)": "{:.1f}",
        "Solar Radiation (kWh/m²/d)": "{:.2f}"
    }),
    use_container_width=True
)