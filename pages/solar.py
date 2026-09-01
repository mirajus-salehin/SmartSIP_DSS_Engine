import streamlit as st
import pandas as pd
import numpy as np
import plotly.graph_objects as go
from sidebar import show_sidebar
from ui.styles import load_styles
from services.crop_service import get_all_crops, get_crop_by_display_name
from services.irrigation_service import calculate_crop_irrigation_demand
from services.pump_pv_service import (
    calculate_pump_and_pv_capacity,
    get_division_from_coords,
    get_recommended_head,
    load_pump_head_database,
    STANDARD_PUMP_HP
)
from services.pv_selector import find_nearest_panels, capacity_quartiles, capacity_range

st.set_page_config(
    page_title="Solar & Pump Sizing - SmartSIP DSS",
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

st.title("☀️ Solar PV & Pump Capacity Sizing")
st.caption("Engineered sizing based on field size, peak crop irrigation demand, regional borehole head, and the 2x Solar-to-Pump Sizing Rule.")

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
inferred_division = get_division_from_coords(lat, lon)

# Retrieve or calculate current crop water demand
all_crops = get_all_crops()
crop_display_names = [c["display_name"] for c in all_crops]
active_crop_name = st.session_state.selected_crops[0] if st.session_state.selected_crops else crop_display_names[0]
selected_crop_obj = get_crop_by_display_name(active_crop_name)
if not selected_crop_obj:
    selected_crop_obj = all_crops[0]

crop_demand = calculate_crop_irrigation_demand(
    crop_id=selected_crop_obj["id"],
    lat=lat,
    lon=lon,
    field_size=st.session_state.field_size,
    field_unit=st.session_state.field_unit,
    irrigation_method=st.session_state.irrigation_method
)

peak_daily_m3 = crop_demand.get("peak_daily_water_m3", 40.0)

# Sidebar / Config Expander for Technical Parameters
pump_db = load_pump_head_database()
division_list = list(pump_db.keys()) if pump_db else ["Dhaka", "Rajshahi", "Rangpur", "Khulna", "Barishal", "Sylhet", "Chattogram", "Mymensingh"]

with st.expander("⚙️ System Sizing Inputs & Head Parameters", expanded=True):
    col_c1, col_c2, col_c3, col_c4 = st.columns(4)
    
    with col_c1:
        div_idx = division_list.index(inferred_division) if inferred_division in division_list else 0
        selected_division = st.selectbox("Administrative Division", division_list, index=div_idx)
        pump_type = st.selectbox(
            "Pump Technology",
            options=["STW", "DTW", "LLP"],
            format_func=lambda x: "STW (Shallow Tube Well)" if x == "STW" else ("DTW (Deep Tube Well)" if x == "DTW" else "LLP (Low Lift Pump)"),
            help="Pump type matching local hydro-geological conditions"
        )
    
    # Get regional head range from db/pump,json
    min_h, max_h, def_h = get_recommended_head(selected_division, pump_type)
    
    with col_c2:
        head_val = st.slider(
            f"Total Dynamic Head (H in meters)",
            min_value=max(1.0, float(min_h - 2.0)),
            max_value=float(max_h + 15.0),
            value=float(def_h),
            step=0.5,
            help=f"Typical range for {selected_division} {pump_type}: {min_h:.1f}m - {max_h:.1f}m (from db/pump,json)"
        )
        st.caption(f"📍 Database benchmark for {selected_division} {pump_type}: **{min_h:.1f}m - {max_h:.1f}m**")
        
    with col_c3:
        op_hours = st.slider(
            "Daily Solar Pumping Hours",
            min_value=3.0,
            max_value=10.0,
            value=6.0,
            step=0.5,
            help="Effective solar pumping window per sunny day (typically 5.5 - 7.0 hours)"
        )
        eff_pump = st.slider(
            "Pump-Motor Combined Efficiency",
            min_value=0.40,
            max_value=0.85,
            value=0.65,
            step=0.05,
            help="Efficiency of standard submersible/centrifugal solar pumps"
        )
        
    with col_c4:
        panel_watts = st.selectbox("Solar PV Module Wattage", [400, 450, 500, 550, 600], index=3)
        st.write(f"🌾 **Field Size:** {st.session_state.field_size} {st.session_state.field_unit}")
        st.write(f"💧 **Peak Demand:** {peak_daily_m3:.1f} m³/day ({crop_demand.get('peak_month', 'N/A')})")

# Execute Pump and 2x PV Sizing calculation
sizing = calculate_pump_and_pv_capacity(
    peak_daily_water_m3=peak_daily_m3,
    operating_hours=op_hours,
    head_meters=head_val,
    pump_efficiency=eff_pump,
    panel_wattage=panel_watts
)

st.divider()

# Primary Metrics Display
st.subheader("🎯 Recommended System Capacities")

col_res1, col_res2, col_res3, col_res4 = st.columns(4)

with col_res1:
    st.markdown(
        f"""
        <div style='background-color:#eff6ff; border:2px solid #3b82f6; padding:16px; border-radius:12px;'>
        <h4 style='color:#1e40af; margin:0;'>🚜 Pump Motor Power</h4>
        <h2 style='color:#1e3a8a; margin:8px 0;'>{sizing['recommended_pump_hp']} HP <span style='font-size:18px;'>({sizing['recommended_pump_kw']} kW)</span></h2>
        <p style='margin:0; font-size:13px; color:#475569;'>Calculated min: {sizing['pump_power_hp']:.2f} HP ({sizing['pump_power_kw']:.2f} kW)</p>
        </div>
        """,
        unsafe_allow_html=True
    )

with col_res2:
    st.markdown(
        f"""
        <div style='background-color:#fefce8; border:2px solid #eab308; padding:16px; border-radius:12px;'>
        <h4 style='color:#854d0e; margin:0;'>☀️ Suggested PV Capacity</h4>
        <h2 style='color:#713f12; margin:8px 0;'>{sizing['pv_capacity_standard_kw']:.2f} kWp</h2>
        <p style='margin:0; font-size:13px; color:#475569;'><b>Exact 2x Pump Rule:</b> 2 × {sizing['recommended_pump_kw']} kW</p>
        </div>
        """,
        unsafe_allow_html=True
    )

with col_res3:
    st.markdown(
        f"""
        <div style='background-color:#f0fdf4; border:2px solid #22c55e; padding:16px; border-radius:12px;'>
        <h4 style='color:#166534; margin:0;'>⚡ Solar PV Modules</h4>
        <h2 style='color:#14532d; margin:8px 0;'>{sizing['num_panels']} Panels</h2>
        <p style='margin:0; font-size:13px; color:#475569;'>{sizing['num_panels']} × {panel_watts}W = <b>{sizing['actual_pv_kw']:.2f} kWp</b></p>
        </div>
        """,
        unsafe_allow_html=True
    )

with col_res4:
    st.markdown(
        f"""
        <div style='background-color:#faf5ff; border:2px solid #a855f7; padding:16px; border-radius:12px;'>
        <h4 style='color:#6b21a8; margin:0;'>💧 Required Flow Rate</h4>
        <h2 style='color:#581c87; margin:8px 0;'>{sizing['flow_rate_m3_hr']:.2f} m³/h</h2>
        <p style='margin:0; font-size:13px; color:#475569;'><b>{sizing['flow_rate_lps']:.2f} L/s</b> ({sizing['flow_rate_gpm']:.0f} GPM)</p>
        </div>
        """,
        unsafe_allow_html=True
    )

st.write("")

# Detailed Technical Specifications & Visual Comparison
col_v1, col_v2 = st.columns([1.2, 1])

with col_v1:
    st.subheader("📊 Power Ratio: Pump Capacity vs. Suggested PV Array (2x)")
    
    fig_bar = go.Figure()
    fig_bar.add_trace(go.Bar(
        x=["Hydraulic Power", "Pump Motor Capacity", "Suggested PV Array (2x Pump)"],
        y=[sizing["hyd_power_kw"], sizing["recommended_pump_kw"], sizing["pv_capacity_standard_kw"]],
        text=[f"{sizing['hyd_power_kw']:.2f} kW", f"{sizing['recommended_pump_kw']:.2f} kW ({sizing['recommended_pump_hp']} HP)", f"{sizing['pv_capacity_standard_kw']:.2f} kWp (2x)"],
        textposition="auto",
        marker_color=["#60a5fa", "#3b82f6", "#f59e0b"]
    ))
    fig_bar.update_layout(
        yaxis_title="Power (kW / kWp)",
        margin=dict(l=20, r=20, t=20, b=20),
        height=320
    )
    st.plotly_chart(fig_bar, use_container_width=True)

with col_v2:
    st.subheader("📋 System Technical Specification")
    spec_data = {
        "Design Parameter": [
            "Peak Daily Irrigation Demand",
            "Operating Solar Hours",
            "Total Dynamic Head (H)",
            "Design Flow Rate (Q)",
            "Hydraulic Water Power",
            "Recommended Pump Capacity",
            "Suggested PV Array Capacity (2x)",
            "Solar Panel Count & Type",
            "Actual Installed PV Power",
            "Required Solar Array Area",
            "Recommended VFD / Controller",
            "Estimated Daily Solar Generation"
        ],
        "Value / Rating": [
            f"{peak_daily_m3:.1f} m³/day ({peak_daily_m3*1000:,.0f} Liters/day)",
            f"{op_hours:.1f} hours/day",
            f"{head_val:.1f} meters",
            f"{sizing['flow_rate_m3_hr']:.2f} m³/hr ({sizing['flow_rate_lps']:.2f} L/s)",
            f"{sizing['hyd_power_kw']:.2f} kW",
            f"**{sizing['recommended_pump_hp']} HP** ({sizing['recommended_pump_kw']} kW)",
            f"**{sizing['pv_capacity_standard_kw']:.2f} kWp** (Exact 2x rule)",
            f"{sizing['num_panels']} × {panel_watts}W Monocrystalline",
            f"{sizing['actual_pv_kw']:.2f} kWp",
            f"~{sizing['array_area_m2']:.1f} m² (~{sizing['array_area_m2']*10.7639:.0f} sq.ft)",
            f"{sizing['inverter_rating_hp']} HP / {sizing['inverter_rating_kw']} kW Solar VFD",
            f"~{sizing['daily_energy_kwh']:.1f} kWh/day"
        ]
    }
    st.dataframe(pd.DataFrame(spec_data), hide_index=True, use_container_width=True)

st.divider()

# Benchmark against nearby SREDA solar plants
st.subheader("📍 Benchmarking with Nearby SREDA Solar Irrigation Plants")
st.caption(f"Comparing suggested {sizing['pv_capacity_standard_kw']:.2f} kWp system against operational installations near lat {lat:.4f}, lon {lon:.4f}")

try:
    nearest_df = find_nearest_panels(lat, lon, n=8)
    quartiles = capacity_quartiles(nearest_df)
    
    col_nb1, col_nb2, col_nb3, col_nb4 = st.columns(4)
    with col_nb1:
        st.metric("Nearest Plant Distance", f"{nearest_df.iloc[0]['distance_km']:.1f} km")
    with col_nb2:
        st.metric("Local Q1 PV Capacity", f"{quartiles['Q1']:.2f} kWp")
    with col_nb3:
        st.metric("Local Median PV Capacity", f"{quartiles['Median']:.2f} kWp")
    with col_nb4:
        st.metric("Local Max PV Capacity", f"{quartiles['Max']:.2f} kWp")
        
    st.dataframe(
        nearest_df[["Implementing Agency or Responsible Utility", "Division", "District", "Upazilla", "DC Capacity", "distance_km"]].rename(
            columns={"DC Capacity": "DC Capacity (kWp)", "distance_km": "Distance (km)"}
        ).style.format({"DC Capacity (kWp)": "{:.2f}", "Distance (km)": "{:.2f}"}),
        use_container_width=True
    )
except Exception as e:
    st.info("SREDA dataset lookup available in offline mode.")

st.divider()

# Navigation Action
col_a1, col_a2 = st.columns(2)
with col_a1:
    if st.button("📋 View Full Crop Irrigation & Pumping Advisory Report", use_container_width=True):
        st.switch_page("pages/business.py")
with col_a2:
    if st.button("🌤️ View Historical Climate & ET₀ Analysis", use_container_width=True):
        st.switch_page("pages/climate.py")