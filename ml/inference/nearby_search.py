from __future__ import annotations

import json
import math
import re
import unicodedata
from pathlib import Path
from typing import Any, Sequence

from pydantic import BaseModel, Field

CATALOG_PATH = Path(__file__).resolve().parent / "data" / "catalog.json"
SEED_PLACES_PATH = Path(__file__).resolve().parents[2] / "data" / "seed" / "places.json"

MAX_NEARBY_RESULTS = 20
EARTH_RADIUS_KM = 6371.0088

DISTANCE_ASK_PROMPT = (
    "Bạn muốn kiếm quán ăn trong khoảng cách bao nhiêu km? "
    "(Ví dụ: 2 km, 5 km hoặc 500 m)"
)
LOCATION_REQUIRED_PROMPT = (
    "Mình chưa nhận được vị trí GPS của bạn. "
    "Hãy bật/cho phép truy cập vị trí trên trình duyệt rồi gửi lại khoảng cách nhé!"
)
INVALID_DISTANCE_PROMPT = (
    "Khoảng cách cần lớn hơn 0 (ví dụ: 500 m, 2 km hoặc 5 km). "
    "Bạn muốn kiếm trong bán kính bao nhiêu?"
)

NEARBY_QUERY_RE = re.compile(
    r"(?:quanh\s+(?:tôi|mình|đây|vị\s+trí)|"
    r"gần\s+(?:tôi|mình|đây|nhất|vị\s+trí)|"
    r"trong\s+bán\s+kính|bán\s+kính|"
    r"cách\s+(?:tôi|mình|đây)|"
    r"\b(?:near\s+me|around\s+me|nearby)\b)",
    re.IGNORECASE,
)

RADIUS_KM_RE = re.compile(
    r"(?<!\d)(\d+(?:[.,]\d+)?)\s*(?:km|kilômét|kilomet|cây\s*số|cây)\b",
    re.IGNORECASE,
)
RADIUS_M_RE = re.compile(
    r"(?<!\d)(\d+(?:[.,]\d+)?)\s*(?:m|mét|met)\b",
    re.IGNORECASE,
)
BARE_NUMBER_RE = re.compile(r"^\s*(?:khoảng\s+|tầm\s+|trong\s+)?(\d+(?:[.,]\d+)?)\s*$", re.IGNORECASE)

TIME_RANGE_RE = re.compile(r"(\d{1,2}):(\d{2})\s*[-–—]\s*(\d{1,2}):(\d{2})")

# Khung giờ (phút tính từ 00:00) cho từng buổi ăn
MEAL_PERIODS: tuple[tuple[str, str, tuple[str, ...], int, int, bool], ...] = (
    # (key, nhãn hiển thị, từ khóa, start_min, end_min, only_main_meal_by_default)
    ("sang", "ăn sáng", ("an sang", "buoi sang", "sang som", "bua sang"), 5 * 60, 10 * 60 + 30, True),
    ("trua", "ăn trưa", ("an trua", "buoi trua", "bua trua"), 10 * 60 + 30, 14 * 60, True),
    ("chieu", "ăn chiều", ("an chieu", "buoi chieu", "xe chieu"), 14 * 60, 17 * 60 + 30, False),
    ("toi", "ăn tối", ("an toi", "buoi toi", "bua toi"), 17 * 60 + 30, 22 * 60, True),
    ("khuya", "ăn khuya", ("an khuya", "an dem", "buoi dem", "ve dem"), 22 * 60, 26 * 60, False),
)

MEAL_CATEGORY_HINTS: tuple[tuple[str, str, tuple[str, ...]], ...] = (
    ("an-vat", "ăn vặt", ("an vat", "trang mieng", "an choi")),
    ("quan-nuoc", "đồ uống", ("quan nuoc", "do uong", "thuc uong", "uong nuoc", "ca phe", "cafe", "tra sua")),
    ("bua-chinh", "ăn no", ("an no", "bua chinh", "mon chinh")),
)

DISH_FILTER_HINTS: tuple[tuple[str, tuple[str, ...]], ...] = (
    ("mì quảng", ("mi quang", "my quang")),
    ("bún chả cá", ("bun cha ca",)),
    ("bánh xèo", ("banh xeo",)),
    ("bánh tráng kẹp", ("banh trang kep",)),
    ("bánh tráng cuốn", ("banh trang cuon",)),
    ("bánh canh", ("banh canh",)),
    ("bánh mì", ("banh mi",)),
    ("bánh bèo", ("banh beo",)),
    ("cơm gà", ("com ga",)),
    ("cơm sườn", ("com suon",)),
    ("cơm dương châu", ("duong chau",)),
    ("phở", ("pho",)),
    ("xôi", ("xoi",)),
    ("cao lầu", ("cao lau",)),
    ("hải sản", ("hai san",)),
    ("cà phê", ("ca phe", "cafe", "coffee")),
    ("chè", ("che",)),
    ("kem", ("kem",)),
    ("flan", ("flan",)),
    ("mít trộn", ("mit tron",)),
)


class UserLocation(BaseModel):
    lat: float = Field(ge=-90.0, le=90.0)
    lng: float = Field(ge=-180.0, le=180.0)


def _normalize_vi(text: str) -> str:
    nfkd = unicodedata.normalize("NFD", text.lower().replace("đ", "d"))
    stripped = "".join(ch for ch in nfkd if unicodedata.category(ch) != "Mn")
    return re.sub(r"[^a-z0-9]+", " ", stripped).strip()


def haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    d_phi = math.radians(lat2 - lat1)
    d_lambda = math.radians(lng2 - lng1)
    a = (
        math.sin(d_phi / 2.0) ** 2
        + math.cos(phi1) * math.cos(phi2) * math.sin(d_lambda / 2.0) ** 2
    )
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(max(0.0, 1.0 - a)))
    return EARTH_RADIUS_KM * c


def format_distance(km: float) -> str:
    if km < 1.0:
        meters = max(10, int(round(km * 1000 / 10.0) * 10))
        return f"{meters} m"
    return f"{km:.1f} km"


def format_radius(km: float) -> str:
    if km < 1.0:
        return f"{int(round(km * 1000))} m"
    if abs(km - round(km)) < 1e-6:
        return f"{int(round(km))} km"
    return f"{km:g} km"


def _format_vnd(amount: int) -> str:
    return f"{amount:,}".replace(",", ".") + "đ"


def _format_price_range(p_min: int | None, p_max: int | None) -> str | None:
    if p_min is None and p_max is None:
        return None
    if p_min is not None and p_max is not None:
        if p_min == p_max:
            return _format_vnd(p_min)
        return f"{_format_vnd(p_min)}–{_format_vnd(p_max)}"
    val = p_min if p_min is not None else p_max
    return _format_vnd(val) if val is not None else None


def extract_radius_km(text: str, *, allow_bare_number: bool = False) -> float | None:
    km_match = RADIUS_KM_RE.search(text)
    if km_match:
        return float(km_match.group(1).replace(",", "."))

    m_match = RADIUS_M_RE.search(text)
    if m_match:
        return float(m_match.group(1).replace(",", ".")) / 1000.0

    if allow_bare_number:
        bare_match = BARE_NUMBER_RE.match(text)
        if bare_match:
            return float(bare_match.group(1).replace(",", "."))

    return None


def _extract_dish_filter(text: str) -> str | None:
    norm = _normalize_vi(text)
    for label, patterns in DISH_FILTER_HINTS:
        for pat in patterns:
            if re.search(rf"\b{re.escape(pat)}\b", norm):
                return label
    return None


def _extract_meal_period(text: str) -> tuple[str, str, int, int, bool] | None:
    norm = _normalize_vi(text)
    for key, label, patterns, start_min, end_min, only_main in MEAL_PERIODS:
        for pat in patterns:
            if re.search(rf"\b{re.escape(pat)}\b", norm):
                return (key, label, start_min, end_min, only_main)
    return None


def _extract_meal_category(text: str) -> tuple[str, str] | None:
    norm = _normalize_vi(text)
    for key, label, patterns in MEAL_CATEGORY_HINTS:
        for pat in patterns:
            if re.search(rf"\b{re.escape(pat)}\b", norm):
                return (key, label)
    return None


def _parse_hours_intervals(hours_str: str) -> list[tuple[int, int]]:
    intervals: list[tuple[int, int]] = []
    for match in TIME_RANGE_RE.finditer(hours_str or ""):
        sh, sm, eh, em = (int(match.group(i)) for i in range(1, 5))
        start = sh * 60 + sm
        end = eh * 60 + em
        if end <= start:
            end += 24 * 60
        intervals.append((start, end))
    return intervals


def _is_open_during(hours_str: str, win_start: int, win_end: int) -> bool:
    intervals = _parse_hours_intervals(hours_str)
    if not intervals:
        return False
    for start, end in intervals:
        # Cần giao tối thiểu 30 phút với khung giờ bữa ăn (vd mở 09:00-21:30 giao 05:00-10:30 được 90 phút; mở 14:00 không giao)
        overlap = min(end, win_end) - max(start, win_start)
        if overlap >= 30:
            return True
    return False


def _load_seed_places() -> list[dict[str, Any]]:
    if not SEED_PLACES_PATH.exists():
        return []
    try:
        raw = json.loads(SEED_PLACES_PATH.read_text(encoding="utf-8"))
    except (OSError, UnicodeError, json.JSONDecodeError):
        return []

    places: list[dict[str, Any]] = []
    for idx, item in enumerate(raw):
        lat = item.get("lat")
        lng = item.get("lng")
        name = item.get("name")
        if not name or not isinstance(lat, (int, float)) or not isinstance(lng, (int, float)):
            continue
        hours_obj = item.get("opening_hours")
        hours_str = ""
        if isinstance(hours_obj, dict):
            hours_str = str(next((v for v in hours_obj.values() if v), ""))
        menu_names = [m.get("name", "") for m in (item.get("menu") or []) if isinstance(m, dict)]
        places.append(
            {
                "restaurant_id": f"SEED-{idx + 1:03d}",
                "restaurant": name,
                "address": item.get("address") or "",
                "latitude": float(lat),
                "longitude": float(lng),
                "dish": item.get("signature_dish") or "",
                "price": _format_price_range(item.get("price_min_vnd"), item.get("price_max_vnd")),
                "hours": hours_str,
                "meal_category": item.get("meal_category") or "bua-chinh",
                "_search_blob": _normalize_vi(
                    " ".join(
                        str(x or "")
                        for x in (
                            name,
                            item.get("signature_dish"),
                            (item.get("dish_type") or "").replace("-", " "),
                            *menu_names,
                        )
                    )
                ),
            }
        )
    return places


def _load_catalog_places() -> list[dict[str, Any]]:
    if not CATALOG_PATH.exists():
        return []
    try:
        raw = json.loads(CATALOG_PATH.read_text(encoding="utf-8"))
    except (OSError, UnicodeError, json.JSONDecodeError):
        return []

    places: list[dict[str, Any]] = []
    for loc in raw.get("locations", []):
        lat = loc.get("latitude")
        lng = loc.get("longitude")
        name = loc.get("restaurant")
        if not name or not isinstance(lat, (int, float)) or not isinstance(lng, (int, float)):
            continue
        items = loc.get("items") or []
        mins = [i["price_min_vnd"] for i in items if isinstance(i.get("price_min_vnd"), int)]
        maxs = [i["price_max_vnd"] for i in items if isinstance(i.get("price_max_vnd"), int)]
        dishes = [str(i.get("dish") or "") for i in items if i.get("dish")]
        all_dessert = bool(items) and all(i.get("type") == "trang_mieng" for i in items)
        places.append(
            {
                "restaurant_id": loc.get("restaurant_id") or name,
                "restaurant": name,
                "address": loc.get("address") or "",
                "latitude": float(lat),
                "longitude": float(lng),
                "dish": dishes[0] if dishes else "",
                "price": _format_price_range(min(mins) if mins else None, max(maxs) if maxs else None),
                "hours": loc.get("hours") or "",
                "meal_category": "an-vat" if all_dessert else "bua-chinh",
                "_search_blob": _normalize_vi(" ".join([name, *dishes])),
            }
        )
    return places


def _is_same_place(a: dict[str, Any], b: dict[str, Any]) -> bool:
    na = _normalize_vi(a["restaurant"])
    nb = _normalize_vi(b["restaurant"])
    if na == nb:
        return True
    # Tránh trùng kiểu "Chè Liên (Hoàng Diệu)" và "Chè Liên" ở cùng vị trí
    if (na.startswith(nb + " ") or nb.startswith(na + " ")) and haversine_km(
        a["latitude"], a["longitude"], b["latitude"], b["longitude"]
    ) < 0.2:
        return True
    return False


def load_all_places() -> list[dict[str, Any]]:
    """Gộp danh sách quán từ data/seed/places.json (ưu tiên tọa độ mới nhất) và catalog.json, loại trùng."""
    merged: list[dict[str, Any]] = []
    for place in _load_seed_places() + _load_catalog_places():
        if any(_is_same_place(existing, place) for existing in merged):
            continue
        merged.append(place)
    return merged


def _was_asking_distance_or_gps(assistant_text: str) -> bool:
    norm = _normalize_vi(assistant_text)
    return (
        "khoang cach bao nhieu" in norm
        or "ban kinh bao nhieu" in norm
        or "vi tri gps" in norm
        or "trong ban kinh" in norm
    )


def _find_pending_user_context(messages: Sequence[Any]) -> str:
    for msg in reversed(messages):
        if msg.role != "user":
            continue
        if NEARBY_QUERY_RE.search(msg.content):
            return msg.content
    return ""


def handle_nearby_chat(
    messages: Sequence[Any],
    user_location: UserLocation | None,
    *,
    places_override: list[dict[str, Any]] | None = None,
) -> dict[str, Any] | None:
    """
    Xử lý hội thoại tìm quán ăn quanh vị trí GPS theo bán kính x (km).
    Hỗ trợ lọc theo buổi ăn (sáng/trưa/chiều/tối/khuya), phân loại (ăn no/ăn vặt/đồ uống), tên món.
    Trả về None nếu lượt hội thoại hiện tại không thuộc luồng tìm quán quanh tôi.
    Không ghi log hay lưu tọa độ GPS thô (RULE-03).
    """
    if not messages:
        return None

    latest_text = messages[-1].content.strip()
    prev_assistant = next(
        (m.content for m in reversed(messages[:-1]) if m.role == "assistant"),
        "",
    )
    prev_asked_nearby = bool(prev_assistant) and _was_asking_distance_or_gps(prev_assistant)
    explicit_nearby = NEARBY_QUERY_RE.search(latest_text) is not None

    radius_from_latest = extract_radius_km(
        latest_text,
        allow_bare_number=prev_asked_nearby,
    )

    if not explicit_nearby and not (prev_asked_nearby and radius_from_latest is not None):
        return None

    if radius_from_latest is None:
        return {
            "status": "needs_clarification",
            "reply": DISTANCE_ASK_PROMPT,
            "needs_location": user_location is None,
        }

    if radius_from_latest <= 0:
        return {
            "status": "needs_clarification",
            "reply": INVALID_DISTANCE_PROMPT,
            "needs_location": user_location is None,
        }

    if user_location is None:
        return {
            "status": "needs_clarification",
            "reply": LOCATION_REQUIRED_PROMPT,
            "needs_location": True,
        }

    prior_context = _find_pending_user_context(messages[:-1]) if prev_asked_nearby else ""
    dish_filter = _extract_dish_filter(latest_text) or _extract_dish_filter(prior_context)
    dish_filter_norm = _normalize_vi(dish_filter) if dish_filter else None
    meal_period = _extract_meal_period(latest_text) or _extract_meal_period(prior_context)
    meal_category = _extract_meal_category(latest_text) or _extract_meal_category(prior_context)

    all_places = places_override if places_override is not None else load_all_places()
    matched: list[tuple[float, dict[str, Any]]] = []
    for place in all_places:
        if dish_filter_norm and dish_filter_norm not in place.get(
            "_search_blob", _normalize_vi(place["restaurant"] + " " + place.get("dish", ""))
        ):
            continue
        if meal_category is not None and place.get("meal_category") != meal_category[0]:
            continue
        if meal_period is not None:
            _, _, win_start, win_end, only_main = meal_period
            if not _is_open_during(place.get("hours") or "", win_start, win_end):
                continue
            # Khi hỏi "ăn sáng / ăn trưa / ăn tối" mà không nêu món ăn vặt/đồ uống → ưu tiên quán Ăn no
            if only_main and meal_category is None and dish_filter is None:
                if place.get("meal_category") != "bua-chinh":
                    continue

        dist_km = haversine_km(
            user_location.lat,
            user_location.lng,
            place["latitude"],
            place["longitude"],
        )
        if dist_km <= radius_from_latest:
            matched.append((dist_km, place))

    matched.sort(key=lambda pair: (pair[0], pair[1]["restaurant"]))
    total_found = len(matched)
    top_matches = matched[:MAX_NEARBY_RESULTS]
    radius_label = format_radius(radius_from_latest)

    context_tags: list[str] = []
    if meal_period is not None:
        context_tags.append(meal_period[1])
    if meal_category is not None:
        context_tags.append(meal_category[1])
    if dish_filter is not None:
        context_tags.append(dish_filter)
    tag_note = f" ({', '.join(context_tags)})" if context_tags else ""

    if not top_matches:
        return {
            "status": "no_match",
            "reply": (
                f"Trong bán kính {radius_label} quanh vị trí của bạn hiện chưa có quán{tag_note} phù hợp. "
                "Bạn thử tăng khoảng cách (ví dụ: 5 km hoặc 10 km) nhé!"
            ),
            "places": [],
        }

    if total_found > MAX_NEARBY_RESULTS:
        header = (
            f"Tìm thấy {total_found} quán{tag_note} trong bán kính {radius_label} quanh bạn "
            f"(hiển thị tối đa {MAX_NEARBY_RESULTS} quán gần nhất):"
        )
    else:
        header = (
            f"Tìm thấy {total_found} quán{tag_note} trong bán kính {radius_label} quanh bạn "
            "(sắp xếp từ gần nhất):"
        )

    lines = [header, ""]
    response_places: list[dict[str, Any]] = []
    for idx, (dist_km, place) in enumerate(top_matches, start=1):
        dist_text = format_distance(dist_km)
        parts = [f"{idx}. {place['restaurant']} — cách {dist_text}"]
        if place.get("dish"):
            parts.append(place["dish"])
        if place.get("price"):
            parts.append(place["price"])
        if place.get("hours"):
            parts.append(f"Mở {place['hours']}")
        if place.get("address"):
            parts.append(place["address"])
        lines.append(" · ".join(parts))

        response_places.append(
            {
                "restaurant_id": place["restaurant_id"],
                "restaurant": place["restaurant"],
                "address": place["address"],
                "latitude": place["latitude"],
                "longitude": place["longitude"],
                "dish": place.get("dish") or None,
                "price": place.get("price") or None,
                "hours": place.get("hours") or "",
                "distance_km": round(dist_km, 2),
            }
        )

    return {
        "status": "recommended",
        "reply": "\n".join(lines),
        "places": response_places,
    }
