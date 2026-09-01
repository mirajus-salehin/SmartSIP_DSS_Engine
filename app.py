import streamlit as st
from sidebar import show_sidebar
from ui.styles import load_styles
from streamlit_folium import st_folium
import folium
from services.crop_service import get_all_crops
from services.pump_pv_service import get_division_from_coords


st.set_page_config(
    page_title="SmartSIP DSS Engine",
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

st.title("Main Menu")

# Initialize session state defaults
if "selected_location" not in st.session_state:
    st.session_state.selected_location = [23.8103, 90.4125]

if "selected_crops" not in st.session_state:
    st.session_state.selected_crops = ["Rice (Boro) [Boro Dhan]"]

if "field_size" not in st.session_state:
    st.session_state.field_size = 2.0

if "field_unit" not in st.session_state:
    st.session_state.field_unit = "Acre"

if "irrigation_method" not in st.session_state:
    st.session_state.irrigation_method = "Surface / Furrow / Flood"

# Load crops dynamically from db/crop_coefficients.json
all_crops = get_all_crops()
crop_display_names = [c["display_name"] for c in all_crops]

left_col, right_col = st.columns([1, 1.6], gap="large")

with left_col:
    st.subheader("User Information & Farm Profile")

    name = st.text_input(
        "Name",
        placeholder="Enter your name",
        value=st.session_state.get("user_name", "")
    )
    st.session_state.user_name = name

    col_u1, col_u2 = st.columns(2)
    with col_u1:
        age = st.number_input(
            "Age",
            min_value=0,
            max_value=120,
            value=st.session_state.get("user_age", 35),
            step=1
        )
        st.session_state.user_age = age
    with col_u2:
        occupation = st.text_input(
            "Occupation",
            placeholder="e.g. Farmer / Agri-entrepreneur",
            value=st.session_state.get("user_occupation", "Farmer")
        )
        st.session_state.user_occupation = occupation
    
    # Preferred crops multiselect loaded from crop_coefficients.json
    default_crops = [c for c in st.session_state.selected_crops if c in crop_display_names]
    if not default_crops and "Rice (Boro) [Boro Dhan]" in crop_display_names:
        default_crops = ["Rice (Boro) [Boro Dhan]"]

    crop_selected_options = st.multiselect(
        "Choose your preferred crops (from DB):",
        options=crop_display_names,
        default=default_crops,
        help="Crops dynamically loaded from Bangladesh Crop Coefficients Database (db/crop_coefficients.json)"
    )
    st.session_state.selected_crops = crop_selected_options

    # Field Size & Unit Inputs
    st.markdown("#### Farm Field Size & Irrigation Setup")
    col_f1, col_f2 = st.columns([1, 1])
    with col_f1:
        field_size_val = st.number_input(
            "Field / Land Size",
            min_value=0.1,
            max_value=10000.0,
            value=float(st.session_state.get("field_size", 2.0)),
            step=0.5,
            help="Specify the size of your agricultural field"
        )
        st.session_state.field_size = field_size_val
    with col_f2:
        unit_options = ["Acre", "Hectare", "Bigha (Standard)", "Decimal / Shotok", "Square Meter (m²)"]
        default_unit_idx = unit_options.index(st.session_state.field_unit) if st.session_state.field_unit in unit_options else 0
        field_unit_val = st.selectbox(
            "Unit of Measurement",
            options=unit_options,
            index=default_unit_idx
        )
        st.session_state.field_unit = field_unit_val

    irrigation_methods = ["Surface / Furrow / Flood", "Sprinkler Irrigation", "Drip / Micro-Irrigation"]
    default_irrig_idx = irrigation_methods.index(st.session_state.irrigation_method) if st.session_state.irrigation_method in irrigation_methods else 0
    irrigation_method_val = st.selectbox(
        "Irrigation Method",
        options=irrigation_methods,
        index=default_irrig_idx,
        help="Application efficiency will be adjusted automatically"
    )
    st.session_state.irrigation_method = irrigation_method_val

    # SIP+ Systems
    sip_options = ["Cold storage", "BAU STR Dryer", "BAU Hybrid dryer", "Thresher", "EV charging", "Huller", "Water purifier"]
    sip_selected_options = st.multiselect(
        "Choose your preferred SIP+ systems",
        options=sip_options,
        default=st.session_state.get("sip_selected", ["Thresher"])
    )
    st.session_state.sip_selected = sip_selected_options

    st.divider()

    lat, lon = st.session_state.selected_location
    division_inferred = get_division_from_coords(lat, lon)
    st.session_state.division = division_inferred

    col_loc1, col_loc2, col_loc3 = st.columns(3)
    with col_loc1:
        st.write(f"**Latitude:** `{lat:.4f}`")
    with col_loc2:
        st.write(f"**Longitude:** `{lon:.4f}`")
    with col_loc3:
        st.write(f"**Division:** `{division_inferred}`")

with right_col:
    st.subheader("Select Farm Location on Map")
    st.caption("Click anywhere on the map to choose your farm location. Historical Open-Meteo ET0 data will adapt automatically.")
    
    # Create map centered at selected location
    m = folium.Map(
        location=st.session_state.selected_location,
        zoom_start=8,
        height="50%"
    )

    # Add marker
    folium.Marker(
        st.session_state.selected_location,
        tooltip="Selected Location",
        popup=f"Lat: {lat:.4f}, Lon: {lon:.4f} ({division_inferred})"
    ).add_to(m)

    # Display map
    map_data = st_folium(
        m,
        width=None,
        height=480,
        key="map"
    )

clicked = map_data.get("last_clicked")

if clicked:
    new_location = [
        clicked["lat"],
        clicked["lng"]
    ]

    # Update only if location changed
    if new_location != st.session_state.selected_location:
        st.session_state.selected_location = new_location
        st.rerun()

st.divider()

# Navigation Action Cards
st.subheader("Explore DSS Engine Modules")
act_col1, act_col2, act_col3, act_col4 = st.columns(4)

with act_col1:
    if st.button("🌾 Irrigation Calculation", use_container_width=True):
        st.switch_page("pages/irrigation.py")
    st.caption("Calculate ETc, effective rain, and water requirements.")

with act_col2:
    if st.button("☀️ Solar & Pump Sizing", use_container_width=True):
        st.switch_page("pages/solar.py")
    st.caption("Size pump (HP/kW) and PV capacity (2x pump).")

with act_col3:
    if st.button("📋 Crop Irrigation Report", use_container_width=True):
        st.switch_page("pages/business.py")
    st.caption("When and how much to irrigate with pump schedules.")

with act_col4:
    if st.button("📍 Nearby Solar Panels", use_container_width=True):
        st.switch_page("pages/nearest_panels.py")
    st.caption("Benchmark with operational SREDA solar plants.")