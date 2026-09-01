import streamlit as st
import pandas as pd
import plotly.graph_objects as go
from sidebar import show_sidebar
from ui.styles import load_styles
from services.crop_service import get_all_crops, get_crop_by_display_name
from services.irrigation_service import calculate_crop_irrigation_demand, get_growth_stage_breakdown, convert_area_to_sqm
from services.pump_pv_service import get_division_from_coords

st.set_page_config(
    page_title="Irrigation Calculation - SmartSIP DSS",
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

st.title("🌾 Crop Water & Irrigation Requirement")
st.caption("Calculated using FAO-56 Penman-Monteith Evapotranspiration (ET₀) retrieved from Open-Meteo Historical Archive API.")

# Ensure session state defaults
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

# Control Bar / Parameter Adjustments
all_crops = get_all_crops()
crop_display_names = [c["display_name"] for c in all_crops]

with st.expander("⚙️ Adjust Field & Simulation Parameters", expanded=False):
    col_p1, col_p2, col_p3, col_p4 = st.columns(4)
    with col_p1:
        current_crop_name = st.session_state.selected_crops[0] if st.session_state.selected_crops else crop_display_names[0]
        crop_idx = crop_display_names.index(current_crop_name) if current_crop_name in crop_display_names else 0
        active_crop_name = st.selectbox("Primary Crop for Analysis", crop_display_names, index=crop_idx)
    with col_p2:
        field_sz = st.number_input("Field Size", min_value=0.1, max_value=10000.0, value=float(st.session_state.field_size), step=0.5)
        st.session_state.field_size = field_sz
    with col_p3:
        units = ["Acre", "Hectare", "Bigha (Standard)", "Decimal / Shotok", "Square Meter (m²)"]
        u_idx = units.index(st.session_state.field_unit) if st.session_state.field_unit in units else 0
        field_u = st.selectbox("Unit", units, index=u_idx)
        st.session_state.field_unit = field_u
    with col_p4:
        irrig_methods = ["Surface / Furrow / Flood", "Sprinkler Irrigation", "Drip / Micro-Irrigation"]
        im_idx = irrig_methods.index(st.session_state.irrigation_method) if st.session_state.irrigation_method in irrig_methods else 0
        irrig_m = st.selectbox("Irrigation Method", irrig_methods, index=im_idx)
        st.session_state.irrigation_method = irrig_m

# Fetch Crop metadata
selected_crop_obj = get_crop_by_display_name(active_crop_name)
if not selected_crop_obj:
    selected_crop_obj = all_crops[0]

crop_id = selected_crop_obj["id"]

# Run calculation
with st.spinner("Fetching Open-Meteo climate data & calculating water requirements..."):
    results = calculate_crop_irrigation_demand(
        crop_id=crop_id,
        lat=lat,
        lon=lon,
        field_size=st.session_state.field_size,
        field_unit=st.session_state.field_unit,
        irrigation_method=st.session_state.irrigation_method
    )

if not results or results.get("schedule_df", pd.DataFrame()).empty:
    st.error("No irrigation schedule could be computed for this crop.")
    st.stop()

# Store primary results into session_state for solar and business pages
st.session_state.latest_irrigation_results = results

# Display Key Metric Cards
st.subheader(f"Summary for {results['crop_name']} ({st.session_state.field_size} {st.session_state.field_unit})")

m1, m2, m3, m4, m5 = st.columns(5)
with m1:
    st.metric(
        label="Total Water Volume",
        value=f"{results['total_water_m3']:,.1f} m³",
        help="Total gross irrigation volume needed for the entire crop season"
    )
with m2:
    st.metric(
        label="Total Water (Liters)",
        value=f"{results['total_water_liters']:,.0f} L",
        help="Equivalent water demand in liters"
    )
with m3:
    st.metric(
        label="Seasonal Gross Depth",
        value=f"{results['total_gir_mm']:.1f} mm",
        help="Gross Irrigation Requirement (GIR) accounting for irrigation efficiency"
    )
with m4:
    st.metric(
        label="Peak Daily Demand",
        value=f"{results['peak_daily_water_m3']:.1f} m³/day",
        help=f"Occurs in {results['peak_month']} ({results['peak_daily_water_liters']:,.0f} Liters/day)"
    )
with m5:
    st.metric(
        label="Peak Flow Rate",
        value=f"{results['peak_daily_lps']:.2f} L/s",
        help="24-hour continuous equivalent flow rate during peak month"
    )

# Crop Metadata Banner
col_meta1, col_meta2, col_meta3, col_meta4 = st.columns(4)
with col_meta1:
    st.info(f"🌱 **Category:** {selected_crop_obj.get('category', 'Cereal').title()}")
with col_meta2:
    st.info(f"🗓️ **Growth Duration:** {selected_crop_obj.get('growth_duration_days', '90-120')} days")
with col_meta3:
    st.info(f"📅 **Planting/Harvest:** {selected_crop_obj.get('planting_period', 'N/A')} to {selected_crop_obj.get('harvest_period', 'N/A')}")
with col_meta4:
    live_status = "🟢 Open-Meteo Live API" if results.get("is_live_weather") else "🟡 Regional Agro-Climate Benchmark"
    st.info(f"🛰️ **Weather Source:** {live_status}")

st.divider()

# Charts Section
col_c1, col_c2 = st.columns([1.6, 1])

df_sched = results["schedule_df"]

with col_c1:
    st.subheader("Monthly Water Balance & Irrigation Requirement")
    
    fig = go.Figure()
    
    # Reference ET0
    fig.add_trace(go.Bar(
        x=df_sched["month"],
        y=df_sched["et0_mm"],
        name="Reference ET₀ (mm)",
        marker_color="#93c5fd",
        opacity=0.7
    ))
    
    # Crop ETc
    fig.add_trace(go.Bar(
        x=df_sched["month"],
        y=df_sched["etc_mm"],
        name="Crop ETc (mm)",
        marker_color="#3b82f6"
    ))
    
    # Effective Rain
    fig.add_trace(go.Bar(
        x=df_sched["month"],
        y=df_sched["pe_mm"],
        name="Effective Rain Pe (mm)",
        marker_color="#10b981"
    ))
    
    # Gross Irrigation Requirement GIR
    fig.add_trace(go.Scatter(
        x=df_sched["month"],
        y=df_sched["gir_mm"],
        name="Gross Irrigation (GIR mm)",
        mode="lines+markers",
        line=dict(color="#ef4444", width=3),
        marker=dict(size=8)
    ))
    
    fig.update_layout(
        barmode="group",
        xaxis_title="Crop Growing Months",
        yaxis_title="Water Depth (mm/month)",
        legend=dict(orientation="h", yanchor="bottom", y=1.02, xanchor="right", x=1),
        margin=dict(l=20, r=20, t=30, b=20),
        height=380
    )
    st.plotly_chart(fig, use_container_width=True)

with col_c2:
    st.subheader("Monthly Water Volume Needed")
    fig_vol = go.Figure()
    fig_vol.add_trace(go.Bar(
        x=df_sched["month"],
        y=df_sched["water_m3"],
        marker_color="#f59e0b",
        text=[f"{v:,.0f} m³" for v in df_sched["water_m3"]],
        textposition="auto"
    ))
    fig_vol.update_layout(
        xaxis_title="Month",
        yaxis_title="Volume (m³)",
        margin=dict(l=20, r=20, t=30, b=20),
        height=380
    )
    st.plotly_chart(fig_vol, use_container_width=True)

# Detailed Table
st.subheader("📋 Comprehensive Monthly Irrigation Schedule")
display_df = df_sched[[
    "month", "kc", "et0_mm", "etc_mm", "rain_mm", "pe_mm", "nir_mm", "gir_mm", "water_m3", "water_liters"
]].copy()

display_df.columns = [
    "Month", "Crop Kc", "ET₀ (mm)", "ETc (mm)", "Total Rain (mm)", "Effective Rain Pe (mm)",
    "Net Irrigation NIR (mm)", "Gross Irrigation GIR (mm)", "Water Volume (m³)", "Water Volume (Liters)"
]

st.dataframe(
    display_df.style.format({
        "Crop Kc": "{:.2f}",
        "ET₀ (mm)": "{:.1f}",
        "ETc (mm)": "{:.1f}",
        "Total Rain (mm)": "{:.1f}",
        "Effective Rain Pe (mm)": "{:.1f}",
        "Net Irrigation NIR (mm)": "{:.1f}",
        "Gross Irrigation GIR (mm)": "{:.1f}",
        "Water Volume (m³)": "{:,.1f}",
        "Water Volume (Liters)": "{:,.0f}"
    }),
    use_container_width=True
)

st.divider()

# Growth Stage Breakdown
st.subheader("🌱 Growth Stage Water Distribution (FAO-56)")
df_stages = get_growth_stage_breakdown(selected_crop_obj, results["total_gir_mm"], results["total_water_m3"])

col_st1, col_st2 = st.columns([1, 1])
with col_st1:
    fig_pie = go.Figure(data=[go.Pie(
        labels=df_stages["Stage"],
        values=df_stages["Water Volume (m³)"],
        hole=.4,
        marker=dict(colors=["#60a5fa", "#3b82f6", "#1d4ed8"])
    )])
    fig_pie.update_layout(margin=dict(l=20, r=20, t=20, b=20), height=280)
    st.plotly_chart(fig_pie, use_container_width=True)

with col_st2:
    st.dataframe(
        df_stages[["Stage", "Kc Avg", "Water Depth (mm)", "Water Volume (m³)", "Description"]].style.format({
            "Kc Avg": "{:.2f}",
            "Water Depth (mm)": "{:.1f}",
            "Water Volume (m³)": "{:,.1f}"
        }),
        use_container_width=True
    )

st.divider()

# Action Buttons
st.markdown("#### Ready to size your Solar Pump?")
act_c1, act_c2 = st.columns(2)
with act_c1:
    if st.button("⚡ Calculate Pump & Solar PV Sizing (2x Pump Rule)", use_container_width=True):
        st.switch_page("pages/solar.py")
with act_c2:
    if st.button("📄 Generate Crop Irrigation Advisory Report", use_container_width=True):
        st.switch_page("pages/business.py")