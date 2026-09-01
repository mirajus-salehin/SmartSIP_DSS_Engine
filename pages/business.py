import streamlit as st
import pandas as pd
import numpy as np
import plotly.graph_objects as go
from sidebar import show_sidebar
from ui.styles import load_styles
from services.crop_service import get_all_crops, get_crop_by_display_name
from services.irrigation_service import calculate_crop_irrigation_demand, get_growth_stage_breakdown
from services.pump_pv_service import calculate_pump_and_pv_capacity, get_division_from_coords, get_recommended_head

st.set_page_config(
    page_title="Crop Irrigation Report & Advisory - SmartSIP DSS",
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

st.title("📋 Crop Irrigation Advisory & System Report")
st.caption("Actionable guidance on how much and when to irrigate for your selected crops, including pump operating durations and economic benefits.")

# Session state defaults
if "selected_location" not in st.session_state:
    st.session_state.selected_location = [23.8103, 90.4125]

if "selected_crops" not in st.session_state or not st.session_state.selected_crops:
    st.session_state.selected_crops = ["Rice (Boro) [Boro Dhan]"]

if "field_size" not in st.session_state:
    st.session_state.field_size = 2.0

if "field_unit" not in st.session_state:
    st.session_state.field_unit = "Acre"

if "irrigation_method" not in st.session_state:
    st.session_state.irrigation_method = "Surface / Furrow / Flood"

lat, lon = st.session_state.selected_location
division = get_division_from_coords(lat, lon)
user_name = st.session_state.get("user_name", "Valued Farmer")
field_sz = st.session_state.field_size
field_u = st.session_state.field_unit
selected_crops_list = st.session_state.selected_crops

# Header Farm Profile Card
st.markdown(
    f"""
    <div style='background: linear-gradient(135deg, #1e3a8a, #3b82f6); color:white; padding:18px 24px; border-radius:12px; margin-bottom:20px;'>
    <h3 style='margin:0; color:white;'>🌾 Irrigation Management Plan for {user_name if user_name else 'Farm Operation'}</h3>
    <p style='margin:6px 0 0 0; opacity:0.9; font-size:14px;'>
    📍 <b>Location:</b> {division} Division ({lat:.4f}° N, {lon:.4f}° E) &nbsp;|&nbsp; 
    🌱 <b>Field Area:</b> {field_sz} {field_u} &nbsp;|&nbsp; 
    💧 <b>Method:</b> {st.session_state.irrigation_method}
    </p>
    </div>
    """,
    unsafe_allow_html=True
)

# Multi-crop selector if multiple crops are chosen
all_crops = get_all_crops()
crop_display_names = [c["display_name"] for c in all_crops]

report_crop_name = st.selectbox(
    "Select Crop to Generate Detailed Watering Report",
    options=selected_crops_list if selected_crops_list else crop_display_names,
    index=0
)

selected_crop_obj = get_crop_by_display_name(report_crop_name)
if not selected_crop_obj:
    selected_crop_obj = all_crops[0]

# Calculate demand & pump sizing
with st.spinner("Compiling irrigation recommendations..."):
    demand = calculate_crop_irrigation_demand(
        crop_id=selected_crop_obj["id"],
        lat=lat,
        lon=lon,
        field_size=field_sz,
        field_unit=field_u,
        irrigation_method=st.session_state.irrigation_method
    )
    
    # Get pump head
    _, _, def_head = get_recommended_head(division, "STW")
    pump_sizing = calculate_pump_and_pv_capacity(
        peak_daily_water_m3=demand.get("peak_daily_water_m3", 40.0),
        operating_hours=6.0,
        head_meters=def_head
    )

flow_rate_m3_hr = pump_sizing["flow_rate_m3_hr"]

# 1. Summary Metrics
st.subheader("💧 Seasonal Water & Irrigation Requirements")
m1, m2, m3, m4 = st.columns(4)

with m1:
    st.metric("Total Seasonal Water", f"{demand['total_water_m3']:,.1f} m³", help="Total gross water needed for full season")
with m2:
    st.metric("Total Water in Liters", f"{demand['total_water_liters']:,.0f} L", help="Equivalent in liters")
with m3:
    st.metric("Peak Month", f"{demand['peak_month']}", help=f"Maximum irrigation demand occurs in {demand['peak_month']}")
with m4:
    st.metric("Peak Daily Requirement", f"{demand['peak_daily_water_m3']:.1f} m³/day", help=f"~{demand['peak_daily_water_liters']:,.0f} Liters/day")

st.divider()

# 2. Section: How Much to Irrigate by Growth Stage
st.subheader(f"📅 Stage-by-Stage Irrigation Advisory: {selected_crop_obj['name']}")
st.markdown("Detailed breakdown of irrigation depths, recommended intervals between watering, and required pump runtime per event:")

df_stages = get_growth_stage_breakdown(selected_crop_obj, demand["total_gir_mm"], demand["total_water_m3"])

# Add operational scheduling metrics
advisory_rows = []
# Standard typical irrigation frequencies by stage (days)
interval_days = [7, 4, 8]  # Initial (light), Mid (frequent/peak), Late (tapering)
stage_durations = [25, 45, 30] # Approx days

for idx, s_row in df_stages.iterrows():
    int_d = interval_days[idx]
    s_vol_m3 = s_row["Water Volume (m³)"]
    s_depth_mm = s_row["Water Depth (mm)"]
    
    # Number of watering applications in this stage
    num_irrigations = max(1, int(np.round(stage_durations[idx] / int_d)))
    vol_per_irrigation_m3 = s_vol_m3 / num_irrigations
    vol_per_irrigation_liters = vol_per_irrigation_m3 * 1000.0
    depth_per_event_mm = s_depth_mm / num_irrigations
    
    # Pump runtime per irrigation event (hours)
    runtime_hours = vol_per_irrigation_m3 / flow_rate_m3_hr if flow_rate_m3_hr > 0 else 0
    runtime_hrs_int = int(runtime_hours)
    runtime_mins = int((runtime_hours - runtime_hrs_int) * 60)
    runtime_str = f"{runtime_hrs_int}h {runtime_mins:02d}m"
    
    advisory_rows.append({
        "Growth Stage": s_row["Stage"].split(" (")[0],
        "Stage Description": s_row["Stage"],
        "Watering Frequency": f"Every {int_d} Days",
        "Events in Stage": f"{num_irrigations} times",
        "Water Depth / Event": f"{depth_per_event_mm:.1f} mm",
        "Volume / Event (m³)": round(vol_per_irrigation_m3, 1),
        "Volume / Event (Liters)": f"{vol_per_irrigation_liters:,.0f} L",
        "Pump Runtime / Event": runtime_str,
        "Agronomic Management": s_row["Description"]
    })

df_advisory = pd.DataFrame(advisory_rows)

st.dataframe(
    df_advisory[[
        "Growth Stage", "Watering Frequency", "Events in Stage", "Water Depth / Event",
        "Volume / Event (m³)", "Volume / Event (Liters)", "Pump Runtime / Event", "Agronomic Management"
    ]],
    hide_index=True,
    use_container_width=True
)

st.divider()

# 3. Monthly Action Schedule Table
st.subheader("🗓️ Monthly Watering Guide & Operating Schedule")

sched_df = demand["schedule_df"].copy()
sched_df["Operating Hours/Month"] = (sched_df["water_m3"] / flow_rate_m3_hr).round(1)
sched_df["Avg Pump Run/Day (hrs)"] = (sched_df["Operating Hours/Month"] / 30.0).round(1)

st.dataframe(
    sched_df[[
        "month", "kc", "etc_mm", "pe_mm", "gir_mm", "water_m3", "water_liters", "Operating Hours/Month", "Avg Pump Run/Day (hrs)"
    ]].rename(columns={
        "month": "Month",
        "kc": "Crop Kc",
        "etc_mm": "ETc (mm)",
        "pe_mm": "Eff. Rain (mm)",
        "gir_mm": "Gross Irrigation (mm)",
        "water_m3": "Volume (m³)",
        "water_liters": "Volume (Liters)"
    }).style.format({
        "Crop Kc": "{:.2f}",
        "ETc (mm)": "{:.1f}",
        "Eff. Rain (mm)": "{:.1f}",
        "Gross Irrigation (mm)": "{:.1f}",
        "Volume (m³)": "{:,.1f}",
        "Volume (Liters)": "{:,.0f}",
        "Operating Hours/Month": "{:.1f} hrs",
        "Avg Pump Run/Day (hrs)": "{:.1f} hrs/day"
    }),
    use_container_width=True
)

st.divider()

# 4. Solar vs Diesel Cost-Benefit Analysis
st.subheader("💰 Solar vs. Conventional Diesel Irrigation Economics")

col_e1, col_e2 = st.columns([1.2, 1])

# SREDA / Bangladesh Agricultural economics benchmark:
# Diesel pump consumes ~0.8 Liters of diesel per hour for 1.5 - 2.0 HP pump
# Diesel cost in Bangladesh ~108 BDT/Liter
total_pump_hours = sched_df["Operating Hours/Month"].sum()
diesel_consumption_liters = total_pump_hours * (pump_sizing["recommended_pump_hp"] * 0.45)
diesel_price_bdt = 108.0
diesel_seasonal_cost_bdt = diesel_consumption_liters * diesel_price_bdt

# Solar system estimated capital cost (~85,000 BDT per kWp including pump and panels)
solar_cost_bdt = pump_sizing["pv_capacity_standard_kw"] * 85000.0
annual_savings_bdt = diesel_seasonal_cost_bdt * 1.5  # assuming additional crop / SIP+ usage
payback_years = round(solar_cost_bdt / annual_savings_bdt, 1) if annual_savings_bdt > 0 else 5.0
co2_avoided_kg = round(diesel_consumption_liters * 2.68, 1) # 2.68 kg CO2 per liter diesel

with col_e1:
    fig_econ = go.Figure()
    years = list(range(1, 11))
    diesel_cum_cost = [annual_savings_bdt * y for y in years]
    solar_cum_cost = [solar_cost_bdt + (solar_cost_bdt * 0.02 * y) for y in years]
    
    fig_econ.add_trace(go.Scatter(x=years, y=diesel_cum_cost, name="Diesel Pump Cumulative Cost", line=dict(color="#ef4444", width=3)))
    fig_econ.add_trace(go.Scatter(x=years, y=solar_cum_cost, name="Solar PV Cumulative Cost", line=dict(color="#22c55e", width=3)))
    
    fig_econ.update_layout(
        title="10-Year Cumulative Cost Comparison (BDT)",
        xaxis_title="Years of Operation",
        yaxis_title="Cumulative Cost (BDT)",
        margin=dict(l=20, r=20, t=40, b=20),
        height=320,
        legend=dict(orientation="h", y=1.1, x=0)
    )
    st.plotly_chart(fig_econ, use_container_width=True)

with col_e2:
    st.markdown("#### Economic & Environmental Highlights")
    st.write(f"⛽ **Seasonal Diesel Saved:** `{diesel_consumption_liters:,.0f} Liters`")
    st.write(f"💵 **Seasonal Fuel Cost Saved:** `৳ {diesel_seasonal_cost_bdt:,.0f} BDT`")
    st.write(f"☀️ **Estimated Solar PV Cost:** `৳ {solar_cost_bdt:,.0f} BDT` ({pump_sizing['pv_capacity_standard_kw']} kWp)")
    st.write(f"⏱️ **Estimated Payback Period:** `{payback_years} Years`")
    st.write(f"🌿 **CO₂ Emissions Avoided:** `{co2_avoided_kg:,.0f} kg CO₂e / season`")

st.divider()

# Download Report
st.subheader("📥 Export Irrigation Plan & Report")
csv_data = df_advisory.to_csv(index=False).encode('utf-8')

st.download_button(
    label="📄 Download Crop Irrigation Advisory (CSV)",
    data=csv_data,
    file_name=f"SmartSIP_Irrigation_Advisory_{selected_crop_obj['id']}.csv",
    mime="text/csv",
    use_container_width=True
)