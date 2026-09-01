import streamlit as st
from sidebar import show_sidebar
from ui.styles import load_styles
from services.pv_selector import find_nearest_panels, capacity_quartiles, capacity_range
import plotly.graph_objects as go

st.set_page_config(
    page_title="Nearest Solar Panels - SmartSIP DSS",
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

st.title("📍 Nearby Operational Solar Panels")
st.caption("Benchmark against operational solar irrigation plants in Bangladesh from the national SREDA database.")

if "selected_location" not in st.session_state:
    st.warning("Please select a location on the Main Menu first.")
    st.stop()

lat, lon = st.session_state.selected_location

nearest = find_nearest_panels(
    lat,
    lon,
    n=10
)

quartiles = capacity_quartiles(nearest)
stats = capacity_range(nearest)

m1, m2, m3, m4 = st.columns(4)
with m1:
    st.metric("Closest Installation Distance", f"{nearest.iloc[0]['distance_km']:.1f} km")
with m2:
    st.metric("Min DC Capacity (Local)", f"{stats['min_capacity']:.2f} kWp")
with m3:
    st.metric("Max DC Capacity (Local)", f"{stats['max_capacity']:.2f} kWp")
with m4:
    st.metric("Max Compatible Pump Capacity", f"{stats['max_capacity'] / 2.0:.2f} kW")

st.divider()

col_t1, col_t2 = st.columns([1.4, 1])

with col_t1:
    st.subheader("📋 Top 10 Nearest Operational Solar Plants")
    st.dataframe(
        nearest[[
            "Implementing Agency or Responsible Utility", "Division", "District", "Upazilla", "DC Capacity", "distance_km"
        ]].rename(columns={
            "Implementing Agency or Responsible Utility": "Agency",
            "DC Capacity": "DC Capacity (kWp)",
            "distance_km": "Distance (km)"
        }).style.format({
            "DC Capacity (kWp)": "{:.2f}",
            "Distance (km)": "{:.2f}"
        }),
        use_container_width=True
    )

with col_t2:
    st.subheader("📊 Local Solar Plant Capacity Distribution")
    fig_hist = go.Figure()
    fig_hist.add_trace(go.Bar(
        x=[f"{r['District']} ({r['distance_km']:.1f}km)" for _, r in nearest.iterrows()],
        y=nearest["DC Capacity"],
        marker_color="#f59e0b",
        text=[f"{c:.1f} kWp" for c in nearest["DC Capacity"]],
        textposition="auto"
    ))
    fig_hist.update_layout(
        xaxis_title="Location & Distance",
        yaxis_title="DC Capacity (kWp)",
        margin=dict(l=20, r=20, t=20, b=20),
        height=340
    )
    st.plotly_chart(fig_hist, use_container_width=True)