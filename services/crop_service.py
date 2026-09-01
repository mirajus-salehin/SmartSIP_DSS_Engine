import json
import os
from typing import List, Dict, Any, Optional

CROP_DB_PATH = os.path.join(os.path.dirname(__file__), "..", "db", "crop_coefficients.json")

def load_crop_database(json_path: str = CROP_DB_PATH) -> Dict[str, Any]:
    """Loads raw crop coefficients JSON data."""
    if not os.path.exists(json_path):
        json_path = "db/crop_coefficients.json"
    with open(json_path, "r", encoding="utf-8") as f:
        return json.load(f)

def get_all_crops(json_path: str = CROP_DB_PATH) -> List[Dict[str, Any]]:
    """
    Returns an enriched list of all crops from crop_coefficients.json.
    Includes unique display_name and formatted labels.
    """
    data = load_crop_database(json_path)
    crops = data.get("crops", [])
    
    enriched_crops = []
    for c in crops:
        crop_obj = dict(c)
        season_str = f" ({c['season']})" if c.get("season") else ""
        local_str = f" [{c['local_name']}]" if c.get("local_name") else ""
        crop_obj["display_name"] = f"{c['name']}{season_str}{local_str}"
        crop_obj["short_name"] = f"{c['name']}{season_str}"
        enriched_crops.append(crop_obj)
    
    return enriched_crops

def get_crop_by_id(crop_id: str, json_path: str = CROP_DB_PATH) -> Optional[Dict[str, Any]]:
    """Retrieves a single crop by its unique ID."""
    crops = get_all_crops(json_path)
    for c in crops:
        if c.get("id") == crop_id:
            return c
    return None

def get_crop_by_display_name(display_name: str, json_path: str = CROP_DB_PATH) -> Optional[Dict[str, Any]]:
    """Retrieves a single crop by its formatted display name."""
    crops = get_all_crops(json_path)
    for c in crops:
        if c.get("display_name") == display_name or c.get("name") == display_name or c.get("short_name") == display_name:
            return c
    return None

def get_crop_options() -> Dict[str, str]:
    """
    Returns a mapping of display_name -> crop_id for Streamlit select / multiselect widgets.
    """
    crops = get_all_crops()
    return {c["display_name"]: c["id"] for c in crops}
