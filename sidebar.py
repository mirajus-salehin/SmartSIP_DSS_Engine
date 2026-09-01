import streamlit as st


def show_sidebar():

    with st.sidebar:

        st.image("./assets/LOGO_smart_sip.png", width=120)
        
        st.markdown(
            """
            <h2 style='text-align:center; margin-top:-10px; margin-bottom: 0px;'>
            SmartSIP DSS Engine
            </h2>
            <p style='text-align:center; color:gray; font-size:13px;'>Solar Irrigation & Advisory System</p>
            """,
            unsafe_allow_html=True
        )

        st.divider()

        st.page_link(
            "app.py",
            label="🏠 Main Menu"
        )

        st.page_link(
            "pages/irrigation.py",
            label="🌾 Irrigation Calculation"
        )

        st.page_link(
            "pages/solar.py",
            label="☀️ Solar & Pump Sizing"
        )

        st.page_link(
            "pages/business.py",
            label="📋 Crop Irrigation Report"
        )

        st.page_link(
            "pages/climate.py",
            label="🌤️ Climate & ET0 Data"
        )

        st.page_link(
            "pages/nearest_panels.py",
            label="📍 Nearby Solar Panels"
        )

        st.divider()

        # Mini status summary
        if "selected_location" in st.session_state:
            lat, lon = st.session_state.selected_location
            field_sz = st.session_state.get("field_size", 2.0)
            field_u = st.session_state.get("field_unit", "Acre")
            div = st.session_state.get("division", "Dhaka")
            crops = st.session_state.get("selected_crops", [])
            crop_txt = ", ".join([c.split(" (")[0].split(" [")[0] for c in crops[:2]])
            if len(crops) > 2:
                crop_txt += f" +{len(crops)-2}"
            if not crop_txt:
                crop_txt = "Not selected"

            st.markdown(
                f"""
                <div style='background-color:#f3f4f6; padding:10px; border-radius:8px; font-size:12px;'>
                <b>📍 Location:</b> {div} ({lat:.2f}°, {lon:.2f}°)<br>
                <b>🌱 Field:</b> {field_sz} {field_u}<br>
                <b>🌾 Crop:</b> {crop_txt}
                </div>
                """,
                unsafe_allow_html=True
            )