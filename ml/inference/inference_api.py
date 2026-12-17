import json
import os
import re
from contextvars import ContextVar
from datetime import datetime
from pathlib import Path
from typing import Callable, Literal, TypeVar

import torch
import uvicorn
from fastapi import FastAPI, HTTPException
from peft import PeftModel
from pydantic import BaseModel, ConfigDict, Field, StrictInt, ValidationError
from transformers import AutoModelForCausalLM, AutoTokenizer, BitsAndBytesConfig

from itinerary_parser import (
    DAY_SECTION_RE,
    DURATION_DAYS_RE,
    AmbiguousItineraryMealError,
    ParsedItineraryParams,
    apply_itinerary_time_update,
    parse_itinerary_request,
    parse_vn_int,
)
from nearby_search import UserLocation, handle_nearby_chat, places_from_catalog


MODEL_ID = "Qwen/Qwen2.5-1.5B-Instruct"
ADAPTER_DIR = Path(__file__).resolve().parent / "adapter"
# Danh mục quán KHÔNG đọc từ file: backend gửi kèm mỗi request (chỉ quán đang công khai trong database).
# Dịch vụ này chỉ được gọi từ backend (POST /api/assistant/chat), không mở cho trình duyệt.
_REQUEST_CATALOG: ContextVar[dict | None] = ContextVar("locavia_request_catalog", default=None)

SCOPE_PROMPT = (
    "Phân loại yêu cầu cho ứng dụng gợi ý món ăn, quán ăn "
    "và lịch ăn uống tại Đà Nẵng. "
    "Trả IN_SCOPE nếu người dùng muốn gợi ý món, tìm quán, lập lịch ăn uống, "
    "hoặc cung cấp/đổi số người, ngân sách mỗi người, giờ ăn, loại món khô/nước "
    "(ví dụ: 'Tối nay đi 3 người, tầm 50.000 mỗi người', "
    "'Đi hai người, mỗi người 60k', 'Nay mình muốn ăn khô'). "
    "Trả OUT_OF_SCOPE nếu họ yêu cầu việc ngoài ăn uống "
    "(như viết thơ, viết code, thời tiết, cách nấu ăn tại nhà, "
    "viết email, giải toán, đặt khách sạn, vé máy bay). "
    "Chỉ xuất đúng một nhãn: IN_SCOPE hoặc OUT_OF_SCOPE."
)

INTENT_SYSTEM_PROMPT = """Bạn là bộ phân loại ý định (intent) cho ứng dụng ăn uống Locavia tại Đà Nẵng.
Chỉ trả về DUY NHẤT một đối tượng JSON thuần trên một dòng với đúng một khóa "intent", không giải thích, không bọc markdown.

Giá trị hợp lệ của "intent":
- "recommendation": người dùng muốn gợi ý một món ăn, một quán ăn hoặc vài quán ăn.
- "itinerary": người dùng muốn lập lịch ăn uống theo nhiều bữa hoặc nhiều ngày.
- null: chưa rõ người dùng muốn gợi ý hay lập lịch, hoặc yêu cầu nằm ngoài phạm vi ăn uống (như viết code, dịch thuật, thời tiết...).

Quy tắc ngữ cảnh:
- Nếu đầu vào có nhiều lượt hội thoại ("Người dùng:" / "Trợ lý:") và lượt cuối là câu trả lời ngắn (ví dụ cung cấp số người, ngân sách), hãy dựa vào ngữ cảnh các lượt trước để xác định intent hiện tại.
""".strip()

INTENT_FEW_SHOT = [
    {"role": "user", "content": "Tìm giúp mình một quán bánh xèo ngon ở Hải Châu."},
    {"role": "assistant", "content": '{"intent": "recommendation"}'},
    {"role": "user", "content": "Lên kế hoạch ăn sáng, trưa, chiều cho chuyến đi Đà Nẵng 3 ngày."},
    {"role": "assistant", "content": '{"intent": "itinerary"}'},
    {"role": "user", "content": "Dịch giúp tôi câu này sang tiếng Anh."},
    {"role": "assistant", "content": '{"intent": null}'},
    {"role": "user", "content": "Đi ba người, ngân sách mỗi người 50k."},
    {"role": "assistant", "content": '{"intent": null}'},
]

FIELD_PROMPT = """
Trích bốn trường từ hội thoại của người dùng thành DUY NHẤT một đối tượng JSON thuần trên một dòng (không giải thích, không bọc markdown):
- party_size: số người (số nguyên > 0) hoặc null.
- budget_per_person_vnd: ngân sách mỗi người tính bằng đồng (số nguyên >= 0) hoặc null.
- meal_time: giờ ăn định dạng 24 giờ "HH:MM" CHỈ KHI có con số giờ cụ thể, ngược lại trả null.
- dish_type: "kho" (món khô) hoặc "nuoc" (món nước) nếu nêu rõ, ngược lại trả null.

Quy tắc:
- Thiếu trường nào trả null cho trường đó.
- Nếu lượt sau không nhắc lại trường đã biết ở lượt trước, GIỮ NGUYÊN giá trị đã biết (không ghi đè bằng null).
- Nếu lượt sau đổi giá trị mới, lấy giá trị mới nhất.
- Nếu đi một mình và nêu ngân sách, đó cũng là ngân sách mỗi người.
- Quy đổi mọi cách viết ngân sách về số nguyên VND (ví dụ: 50k, 50000, 50.000, 50 nghìn, 50.000đ đều thành 50000).
""".strip()

FIELD_FEW_SHOT = [
    {"role": "user", "content": "Mình đi ba người."},
    {
        "role": "assistant",
        "content": '{"party_size": 3, "budget_per_person_vnd": null, "meal_time": null, "dish_type": null}',
    },
    {
        "role": "user",
        "content": (
            "Người dùng: 6 giờ chiều nay ăn bánh cuốn\n"
            "Trợ lý: Ngân sách mỗi người khoảng bao nhiêu?\n"
            "Người dùng: Mỗi người khoảng 45k."
        ),
    },
    {
        "role": "assistant",
        "content": '{"party_size": null, "budget_per_person_vnd": 45000, "meal_time": "18:00", "dish_type": "kho"}',
    },
]

T = TypeVar("T")

TIME_PATTERNS = [
    re.compile(r"\b(?P<h>\d{1,2})\s*:\s*(?P<m>\d{2})\b"),
    re.compile(
        r"\b(?P<h>\d{1,2})h"
        r"(?:(?P<m>\d{1,2})(?!\s*(?:người|bạn|khách|k\b|km\b|nghìn|ngàn|triệu|đồng|tô|bát|suất|phần))\b"
        r"|\s*(?P<ruoi>rưỡi)\b|\b)"
    ),
    re.compile(
        r"\b(?P<h>\d{1,2})\s*giờ"
        r"(?:\s*(?P<m>\d{1,2})(?!\s*(?:người|bạn|khách|k\b|km\b|nghìn|ngàn|triệu|đồng|tô|bát|suất|phần))\b"
        r"|\s*(?P<ruoi>rưỡi)\b)?"
    ),
    re.compile(r"\b(?P<h>\d{1,2})\s*(?P<ruoi>rưỡi)\b"),
]

VI_NUM_WORDS = {
    "một": 1,
    "hai": 2,
    "ba": 3,
    "bốn": 4,
    "tư": 4,
    "năm": 5,
    "sáu": 6,
    "bảy": 7,
    "tám": 8,
    "chín": 9,
    "mười": 10,
}

PARTY_SOLO_RE = re.compile(r"\b(?:đi\s+)?(?:một|1)\s+mình\b", re.IGNORECASE)
PARTY_DIGIT_RE = re.compile(r"\b(\d{1,2})\s*(?:người|bạn|khách)\b", re.IGNORECASE)
PARTY_WORD_RE = re.compile(
    r"\b(một|hai|ba|bốn|tư|năm|sáu|bảy|tám|chín|mười)\s+(?:người|bạn|khách)\b",
    re.IGNORECASE,
)

BUDGET_TR_SHORT_RE = re.compile(
    r"\b(\d+)\s*(?:tr|triệu)\s*(\d{1,3})(?!\s*(?:người|bạn|khách|giờ|h\b))\b",
    re.IGNORECASE,
)
BUDGET_TR_RE = re.compile(r"\b(\d+(?:[.,]\d+)?)\s*(?:tr|triệu)\b", re.IGNORECASE)
BUDGET_K_RE = re.compile(r"\b(\d+(?:[.,]\d+)?)\s*(?:k|nghìn|ngàn)\b", re.IGNORECASE)
BUDGET_VND_RE = re.compile(
    r"\b(\d{1,3}(?:[.,]\d{3})+|\d{4,7})\s*(?:đồng|đ|vnd)\b",
    re.IGNORECASE,
)
BUDGET_VND_FORMATTED_RE = re.compile(
    r"(?<![:\d])\b(\d{1,3}(?:[.,]\d{3})+)\b(?!\s*(?:m|km|g|kg|ml)\b)",
    re.IGNORECASE,
)
BUDGET_BARE_INT_RE = re.compile(
    r"(?<![:\d.,])\b(\d{5,7})\b(?![.,]\d|\s*(?:m|km|g|kg|ml)\b)",
    re.IGNORECASE,
)
TOTAL_BUDGET_RE = re.compile(r"\b(?:tổng|cả\s+nhóm|tất\s+cả|chung)\b", re.IGNORECASE)
STRICT_BUDGET_RE = re.compile(
    r"\b(?:dưới|ít\s+hơn)\s+"
    r"(\d+(?:[.,]\d+)*(?:\s*(?:triệu|tr)\s*\d{1,3}|"
    r"\s*(?:nghìn|ngàn|triệu|đồng|vnd|tr|k|đ))?)(?!\w|[.,]\d)",
    re.IGNORECASE,
)

NEGATED_DISH_RE = re.compile(
    r"không\s+(?:muốn\s+|thích\s+|cần\s+)?(?:ăn\s+)?(?:món\s+|đồ\s+)?(?:nước|khô)\b"
)

KHO_KEYWORDS = (
    "ăn khô", "món khô", "đồ khô", "gì khô",
    "bánh mì", "bánh xèo", "bánh cuốn", "bánh tráng",
    "cơm", "xôi", "mì trộn", "bún trộn", "bún thịt nướng",
    "nem lụi", "đồ nướng", "bún đậu", "gỏi cuốn", "bún mắm",
)
NUOC_KEYWORDS = (
    "ăn nước", "món nước", "đồ nước", "gì nước",
    "bún bò", "phở", "bánh canh", "hủ tiếu",
    "cháo", "súp", "lẩu", "bún chả cá", "bún riêu",
)

OUT_OF_SCOPE_RE = re.compile(
    r"(?:cách\s+nấu|công\s+thức|viết\s+(?:giùm|giúp|cho)?.*(?:thơ|email|thư|bài|code)|"
    r"đoạn\s+code|bài\s+thơ|thời\s+tiết|giải\s+.*phương\s+trình|"
    r"khách\s+sạn|homestay|vé\s+máy\s+bay|thuê\s+xe)",
    re.IGNORECASE,
)

DINING_INTENT_RE = re.compile(
    r"(?:muốn\s+ăn|thèm\b|ăn\s+khô|ăn\s+nước|món\s+khô|món\s+nước|ăn\s+gì|"
    r"ăn\s+(?:sáng|trưa|chiều|tối)|"
    r"(?:lập|lên)\s+(?:lịch(?:\s+trình)?|kế\s+hoạch)(?:\s+\S+){0,4}\s+ăn|"
    r"(?:lịch(?:\s+trình)?|kế\s+hoạch)\s+ăn|"
    r"gợi\s+ý\s+(?:một\s+món|vài\s+quán|quán|món)|quán\s+(?:ăn|nào)|vài\s+quán|"
    r"(?:đi\s+)?ăn\s+(?:bánh|cơm|phở|bún|mì|cháo|xôi|lẩu|nem|hủ\s+tiếu))",
    re.IGNORECASE,
)


GREETING_RE = re.compile(
    r"^(?:alo+|a\s*lô+|hi+|hello+|hey+|xin\s+chào|chào(?:\s+bạn|\s+ad|\s+shop)?)[!.,\s]*$",
    re.IGNORECASE,
)

THANKS_RE = re.compile(
    r"^(?:(?:ok+|oke+|oki+|okie+|okay|okela|dạ|da|vâng|vang|ừ|ừm|uh|uhm|rồi|roi|được(?:\s+rồi)?|duoc(?:\s+roi)?)[,.\s]+)?"
    r"(?:c[ảáa]m\s+[ơo]n|thanks?(?:\s+you)?|tks|ty)"
    r"(?:\s+(?:bạn|ban|b|ad|shop|nhiều|nhieu|lắm|lam|nhé|nhe|nha|nhá|ạ|a|nhen|ha|hen|ơi|oi)){0,4}"
    r"[!.,~\s]*$",
    re.IGNORECASE,
)

GOODBYE_RE = re.compile(
    r"^(?:(?:ok+|oke+|oki+|okie+|okay|dạ|da|vâng|vang)[,.\s]+)?"
    r"(?:chào\s+tạm\s+biệt|tạm\s+biệt|tam\s+biet|bye+(?:\s+bye+)?|pp|bb)"
    r"(?:\s+(?:bạn|ban|b|ad|shop|nhé|nhe|nha|nhá|ạ|a|nhen)){0,2}"
    r"[!.,~\s]*$",
    re.IGNORECASE,
)

ACK_RE = re.compile(
    r"^(?:ok+|oke+|oki+|okie+|okay|okela|uk+|uki+|ừm?|uhm?|dạ|da|vâng|vang|được|duoc|đc|dc|"
    r"được\s+rồi|duoc\s+roi|rồi|roi|hiểu\s+rồi|hieu\s+roi|biết\s+rồi|biet\s+roi|rõ\s+rồi|tuyệt(?:\s+vời)?|"
    r"ngon(?:\s+quá)?|hay(?:\s+quá)?|tốt(?:\s+quá)?|ổn(?:\s+áp)?|xịn|chuẩn(?:\s+rồi)?)"
    r"(?:\s+(?:bạn|ban|b|ad|shop|rồi|roi|vâng|vang|dạ|da|nhé|nhe|nha|nhá|ạ|a|nhen|nè|á|luôn|đó|đấy|quá|lắm|ha|hen)){0,3}"
    r"[!.,~\s]*$",
    re.IGNORECASE,
)

GIBBERISH_TOKEN_RE = re.compile(r"^[a-z]{5,}$", re.IGNORECASE)

ALTERNATIVE_PLACE_RE = re.compile(
    r"(?:(?:còn|có)\s+(?:quán|chỗ|món|gì)\s+(?:nào\s+)?(?:khác|nữa)|(?:quán|món)\s+(?:nào\s+)?(?:khác|nữa)|"
    r"(?:đổi|gợi\s+ý|thêm|cho\s+(?:mình|tôi))\s+(?:quán|món|chỗ)\s+(?:khác|nữa)|món\s+khác\s+đi)",
    re.IGNORECASE,
)

ADDRESS_QUERY_RE = re.compile(
    r"(?:địa\s+chỉ|ở\s+đâu|chỗ\s+nào|đường\s+nào|nằm\s+ở\s+đâu)",
    re.IGNORECASE,
)

DIRECTIONS_HOWTO_RE = re.compile(
    r"(?:làm\s+sao(?:\s+để)?\s+(?:tôi\s+|mình\s+)?(?:có\s+thể\s+)?(?:tới|đến|đi\s+tới|đi\s+đến)|"
    r"cách\s+(?:đi|tới|đến)\s+(?:các\s+)?quán|"
    r"(?:chỉ|dẫn)\s+đường(?:\s+(?:tới|đến|đi))?|"
    r"đường\s+(?:đi|tới|đến)\s+(?:các\s+)?quán)",
    re.IGNORECASE,
)

LIST_ALL_PLACES_RE = re.compile(
    r"(?:liệt\s+kê\s+(?:(?:cho\s+(?:mình|tôi)|thêm)\s+){0,2}(?:(?:tất\s+cả|hết|toàn\s+bộ|các|một\s+vài|vài|mấy|\d+|một|hai|ba|bốn|năm|sáu|bảy|tám|chín|mười)\s+)?(?:quán|món)|"
    r"(?:tất\s+cả|toàn\s+bộ)\s+(?:các\s+)?(?:quán|món)|"
    r"(?:xem|cho\s+(?:mình|tôi)(?:\s+xem)?|gợi\s+ý|tìm)\s+(?:thêm\s+)?(?:danh\s+sách|tất\s+cả|một\s+vài|vài|mấy|\d+|hai|ba|bốn|năm|sáu|bảy|tám|chín|mười)\s+(?:các\s+)?(?:quán|món)|"
    r"có\s+những\s+(?:quán|món)\s+nào)",
    re.IGNORECASE,
)

LIST_LIMIT_RE = re.compile(
    r"\b(\d+|một\s+vài|vài|mấy|một|hai|ba|bốn|năm|sáu|bảy|tám|chín|mười)\s+(?:quán|món)\b",
    re.IGNORECASE,
)


def extract_list_limit(text: str) -> int | None:
    match = LIST_LIMIT_RE.search(text)
    if not match:
        return None
    token = re.sub(r"\s+", " ", match.group(1).strip().lower())
    if token in ("vài", "một vài", "mấy"):
        return 5
    if token.isdigit():
        val = int(token)
        return val if val > 0 else None
    return VI_NUM_WORDS.get(token)

DISH_KEYWORDS = (
    "bánh tráng cuốn thịt heo",
    "bánh tráng cuốn cá nục",
    "bánh tráng dừa nướng",
    "bánh tráng bò khô",
    "bánh mì ốp la chảo",
    "bánh mì ốp la",
    "bánh tráng cuốn",
    "bánh tráng kẹp",
    "bánh cuộn bò khô",
    "bánh cuộn trứng",
    "bánh cuộn pate",
    "bánh cuộn ruốc",
    "bún chả thập cẩm",
    "bún đầu cá ngừ",
    "bún thịt nướng",
    "bún trứng cá",
    "bún chả cá",
    "bún cá ngừ",
    "bún riêu",
    "bún mắm",
    "bún cá",
    "bún bò",
    "bò nướng lá lốt",
    "cơm ba chỉ giòn da",
    "cơm dương châu",
    "dương châu",
    "cơm chiên trứng",
    "cơm sườn chiên giòn",
    "cơm sườn rim",
    "cơm gà đùi luộc",
    "cơm gà xé trộn",
    "cơm gà quay",
    "cơm hải sản",
    "cơm xá xíu",
    "cơm sườn",
    "cơm gà",
    "bánh canh nam phổ",
    "bánh canh cá",
    "bánh canh",
    "bánh bèo",
    "bánh cuốn",
    "bánh lọc",
    "bánh nậm",
    "bánh xèo",
    "bánh tiêu",
    "bánh mì",
    "nem lụi",
    "cao lầu",
    "mì quảng",
    "mít trộn",
    "phở trộn",
    "miến trộn",
    "mì trộn",
    "cacao dầm",
    "sữa chua dầm đá",
    "tàu hủ sầu riêng",
    "tàu hủ sữa",
    "tàu hủ",
    "sữa sầu riêng",
    "sữa đậu nành",
    "sữa đậu xanh",
    "sữa dừa",
    "rau má đậu xanh",
    "rau má",
    "kem dừa",
    "kem flan",
    "kem ly",
    "nước dừa",
    "rau câu",
    "chè thái",
    "chè khúc bạch",
    "chè đậu xanh",
    "chè đậu đỏ",
    "phở",
    "miến",
    "xôi",
    "chè",
    "flan",
    "kem",
    "cơm",
)


GENERAL_DISH_QUERY_RE = re.compile(
    r"\b(?:món\s+gì|món\s+nào|ăn\s+gì|có\s+gì\s+(?:ăn|mở)|món\s+khác|món\s+nào\s+khác)\b",
    re.IGNORECASE,
)

EXCLUDED_PHRASE_RE = re.compile(
    r"\b(?:ngoài|trừ|không\s+(?:muốn\s+|thích\s+)?(?:ăn\s+|đến\s+|ghé\s+)?)\s+[^\n,.!?]+",
    re.IGNORECASE,
)


def extract_dish_keyword_across_messages(user_contents: list[str]) -> str | None:
    resolved: str | None = None
    for text in user_contents:
        cleaned = EXCLUDED_PHRASE_RE.sub(" ", text).lower()
        matched_kw: str | None = None
        for keyword in DISH_KEYWORDS:
            if keyword in cleaned:
                matched_kw = keyword
                break
        if matched_kw is not None:
            resolved = matched_kw
        elif (
            GENERAL_DISH_QUERY_RE.search(text.lower())
            and detect_dish_type_from_text(cleaned) is None
        ):
            resolved = None
    return resolved


def has_multi_day_itinerary_cue(user_contents: list[str]) -> bool:
    for text in user_contents:
        if len(DAY_SECTION_RE.findall(text)) >= 2:
            return True
        duration_match = DURATION_DAYS_RE.search(text)
        if duration_match:
            val = parse_vn_int(duration_match.group(1))
            if val is not None and val >= 2:
                return True
    return False


def infer_fast_intent(
    messages: list["Message"],
) -> Literal["recommendation", "itinerary"] | None:
    user_contents = [m.content for m in messages if m.role == "user"]
    if has_multi_day_itinerary_cue(user_contents):
        return "itinerary"

    for text in reversed(user_contents):
        lowered = text.lower()
        if "lập lịch" in lowered or "lịch ăn" in lowered or "kế hoạch" in lowered:
            return "itinerary"
        if parse_itinerary_request(text).meals and (
            len(DAY_SECTION_RE.findall(text)) >= 1 or DURATION_DAYS_RE.search(text)
        ):
            return "itinerary"
        if (
            extract_dish_keyword_across_messages([text]) is not None
            or detect_dish_type_from_text(text) is not None
            or GENERAL_DISH_QUERY_RE.search(text) is not None
            or re.search(r"\b(gợi\s+ý|món\s+gì|món\s+nào|ăn\s+gì|quán\s+nào)\b", lowered)
        ):
            return "recommendation"
    return None


CURRENT_TIME_CUE_RE = re.compile(
    r"\b(?:hiện\s+tại|bây\s+giờ|lúc\s+này|ngay\s+bây\s+giờ|giờ\s+đang\s+mở)\b",
    re.IGNORECASE,
)


def extract_meal_time_vn(text: str) -> str | None:
    t = text.lower()
    best_match = None
    for pattern in TIME_PATTERNS:
        match = pattern.search(t)
        if match:
            best_match = match
            break

    if not best_match:
        if CURRENT_TIME_CUE_RE.search(t):
            return datetime.now().strftime("%H:%M")
        return None

    hour = int(best_match.group("h"))
    groups = best_match.groupdict()
    if groups.get("ruoi"):
        minute = 30
    elif groups.get("m") is not None:
        minute = int(groups["m"])
    else:
        minute = 0

    after = t[best_match.end() : best_match.end() + 18]
    before = t[max(0, best_match.start() - 20) : best_match.start()]

    def find_period(segment: str) -> str | None:
        for period in ("tối", "chiều", "trưa", "sáng", "đêm", "khuya"):
            if re.search(rf"\b{period}\b", segment):
                return period
        return None

    period = find_period(after) or find_period(before)

    if period in ("tối", "chiều"):
        if 1 <= hour <= 11:
            hour += 12
    elif period == "trưa":
        if 1 <= hour <= 3:
            hour += 12
    elif period == "đêm":
        if hour == 12:
            hour = 0
        elif 7 <= hour <= 11:
            hour += 12
    elif period == "sáng":
        if hour == 12:
            hour = 0

    if 0 <= hour <= 23 and 0 <= minute <= 59:
        return f"{hour:02d}:{minute:02d}"
    return None


def extract_party_size_vn(text: str) -> int | None:
    if PARTY_SOLO_RE.search(text):
        return 1

    match = PARTY_DIGIT_RE.search(text)
    if match:
        value = int(match.group(1))
        return value if value > 0 else None

    match = PARTY_WORD_RE.search(text)
    if match:
        return VI_NUM_WORDS.get(match.group(1).lower())

    return None


def extract_budget_vn(text: str) -> int | None:
    match = BUDGET_TR_SHORT_RE.search(text)
    if match:
        whole = int(match.group(1))
        fraction = match.group(2)
        return whole * 1_000_000 + int(fraction) * (10 ** (6 - len(fraction)))

    match = BUDGET_TR_RE.search(text)
    if match:
        return int(round(float(match.group(1).replace(",", ".")) * 1_000_000))

    match = BUDGET_K_RE.search(text)
    if match:
        return int(round(float(match.group(1).replace(",", ".")) * 1000))

    match = BUDGET_VND_RE.search(text)
    if match:
        return int(re.sub(r"[.,]", "", match.group(1)))

    match = BUDGET_VND_FORMATTED_RE.search(text)
    if match:
        value = int(re.sub(r"[.,]", "", match.group(1)))
        return value if value >= 1000 else None

    match = BUDGET_BARE_INT_RE.search(text)
    if match:
        return int(match.group(1))

    return None


def detect_dish_type_from_text(text: str) -> Literal["kho", "nuoc"] | None:
    cleaned = NEGATED_DISH_RE.sub(" ", text.lower())
    has_kho = any(keyword in cleaned for keyword in KHO_KEYWORDS)
    has_nuoc = any(keyword in cleaned for keyword in NUOC_KEYWORDS)

    if has_kho and not has_nuoc:
        return "kho"
    if has_nuoc and not has_kho:
        return "nuoc"
    return None


def extract_across_messages(
    user_contents: list[str],
    extractor: Callable[[str], T | None],
) -> T | None:
    resolved: T | None = None
    for text in user_contents:
        detected = extractor(text)
        if detected is not None:
            resolved = detected
    return resolved


def resolve_budget_across_messages(
    user_contents: list[str],
    llm_budget: int | None,
) -> int | None:
    latest_budget: int | None = None
    latest_turn = ""

    for text in user_contents:
        detected = extract_budget_vn(text)
        if detected is not None:
            latest_budget = detected
            latest_turn = text

    if latest_budget is not None:
        if TOTAL_BUDGET_RE.search(latest_turn) and llm_budget is not None:
            return llm_budget
        return latest_budget

    return llm_budget


def extract_dish_type_across_messages(
    user_contents: list[str],
    llm_dish_type: object,
) -> Literal["kho", "nuoc"] | None:
    resolved: Literal["kho", "nuoc"] | None = None
    for text in user_contents:
        detected = detect_dish_type_from_text(text)
        if detected is not None:
            resolved = detected
        elif (
            GENERAL_DISH_QUERY_RE.search(text)
            or extract_dish_keyword_across_messages([text]) is not None
        ):
            resolved = None
    if resolved is not None:
        return resolved
    if llm_dish_type in ("kho", "nuoc"):
        return llm_dish_type
    return None


def extract_bare_party_size(text: str) -> int | None:
    stripped = text.strip().lower()
    if re.fullmatch(r"\d{1,2}", stripped):
        val = int(stripped)
        return val if 1 <= val <= 50 else None
    if stripped in VI_NUM_WORDS:
        return VI_NUM_WORDS[stripped]
    leading = re.match(
        r"^(?P<num>\d{1,2}|một|hai|ba|bốn|tư|năm|sáu|bảy|tám|chín|mười)\s*(?:,|\bvà\b|\bvới\b)",
        stripped,
    )
    if leading and extract_budget_vn(stripped) is not None:
        token = leading.group("num")
        if token.isdigit():
            val = int(token)
            return val if 1 <= val <= 50 else None
        return VI_NUM_WORDS.get(token)
    return None


def extract_party_size_from_messages(messages: list["Message"]) -> int | None:
    resolved: int | None = None
    for idx, msg in enumerate(messages):
        if msg.role != "user":
            continue
        direct = extract_party_size_vn(msg.content)
        if direct is not None:
            resolved = direct
            continue
        if idx > 0 and messages[idx - 1].role == "assistant":
            prev_assistant = messages[idx - 1].content.lower()
            if "mấy người" in prev_assistant:
                bare = extract_bare_party_size(msg.content)
                if bare is not None:
                    resolved = bare
    return resolved


def is_bare_party_reply(messages: list["Message"]) -> bool:
    if len(messages) < 2 or messages[-1].role != "user":
        return False
    prev_assistant = messages[-2]
    if prev_assistant.role != "assistant":
        return False
    return (
        "mấy người" in prev_assistant.content.lower()
        and extract_bare_party_size(messages[-1].content) is not None
    )


def has_dining_slot_update(text: str) -> bool:
    return (
        extract_meal_time_vn(text) is not None
        or detect_dish_type_from_text(text) is not None
        or extract_party_size_vn(text) is not None
        or extract_budget_vn(text) is not None
    )


def is_single_turn_dining_slots(text: str) -> bool:
    return (
        detect_dish_type_from_text(text) is not None
        or extract_dish_keyword_across_messages([text]) is not None
        or bool(parse_itinerary_request(text).meals)
        or (
            extract_party_size_vn(text) is not None
            and extract_budget_vn(text) is not None
        )
    )


def has_prior_dining_context(messages: list["Message"]) -> bool:
    for message in messages[:-1]:
        if message.role == "user":
            if DINING_INTENT_RE.search(message.content) or has_dining_slot_update(
                message.content
            ):
                return True
    return False


def parse_json_payload(raw: str) -> dict:
    fence = re.fullmatch(
        r"```json[ \t]*\r?\n(.*?)\r?\n```",
        raw,
        flags=re.DOTALL,
    )
    payload = fence.group(1) if fence else raw

    try:
        data = json.loads(payload)
    except json.JSONDecodeError:
        start = payload.find("{")
        end = payload.rfind("}")
        if start == -1 or end == -1 or end <= start:
            raise HTTPException(
                status_code=502,
                detail=f"Qwen trả JSON trích xuất không hợp lệ: {raw[:200]!r}",
            )
        try:
            data = json.loads(payload[start : end + 1])
        except json.JSONDecodeError as exc:
            raise HTTPException(
                status_code=502,
                detail=f"Qwen trả JSON trích xuất không hợp lệ: {raw[:200]!r}",
            ) from exc

    if not isinstance(data, dict):
        raise HTTPException(
            status_code=502,
            detail=f"Qwen trả JSON trích xuất không phải đối tượng: {raw[:200]!r}",
        )
    return data


def parse_intent_payload(raw: str) -> Literal["recommendation", "itinerary"] | None:
    data = parse_json_payload(raw)
    if "intent" not in data:
        raise HTTPException(
            status_code=502,
            detail=f"Qwen trả JSON thiếu khóa intent: {raw[:200]!r}",
        )

    value = data["intent"]
    if value in ("recommendation", "itinerary", None):
        return value

    raise HTTPException(
        status_code=502,
        detail=f"Qwen trả giá trị intent không hợp lệ: {value!r}",
    )


def normalize_optional_int(value: object, min_value: int) -> int | None:
    if isinstance(value, int) and not isinstance(value, bool) and value >= min_value:
        return value
    return None


def normalize_budget_value(value: object) -> int | None:
    if isinstance(value, bool) or value is None:
        return None
    if isinstance(value, (int, float)):
        rounded = int(round(value))
        if rounded == 0 or rounded >= 1000:
            return rounded
        return None
    if isinstance(value, str):
        return extract_budget_vn(value)
    return None


def _load_model():
    """Nạp Qwen + adapter. Thiếu adapter / thư viện → dịch vụ vẫn chạy, /chat trả 503 MODEL_NOT_LOADED (xem README)."""
    if not (ADAPTER_DIR / "adapter_config.json").exists():
        return None, None, f"Không tìm thấy adapter tại {ADAPTER_DIR} (xem ml/inference/README.md)"
    try:
        print("Đang nạp Qwen và adapter trên CPU...", flush=True)
        tok = AutoTokenizer.from_pretrained(str(ADAPTER_DIR))
        quantization = BitsAndBytesConfig(
            load_in_4bit=True,
            bnb_4bit_quant_type="nf4",
            bnb_4bit_compute_dtype=torch.float32,
        )
        base = AutoModelForCausalLM.from_pretrained(
            MODEL_ID,
            quantization_config=quantization,
            dtype=torch.float32,
            device_map={"": "cpu"},
        )
        mdl = PeftModel.from_pretrained(base, str(ADAPTER_DIR), is_trainable=False)
        mdl.eval()
        return tok, mdl, None
    except Exception as exc:  # thiếu thư viện / RAM / tải model lỗi
        return None, None, f"Nạp mô hình thất bại: {type(exc).__name__}: {exc}"


tokenizer, model, MODEL_ERROR = _load_model()
if MODEL_ERROR:
    print(f"[ai] {MODEL_ERROR}", flush=True)

# Không bật CORS: chỉ backend (cùng máy) gọi dịch vụ này, trình duyệt không gọi trực tiếp.
app = FastAPI(title="Locavia Inference")


def require_model() -> None:
    if model is None:
        raise HTTPException(status_code=503, detail="MODEL_NOT_LOADED")

class Message(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1)


class InferRequest(BaseModel):
    messages: list[Message] = Field(min_length=1)
    user_location: UserLocation | None = None
    # Danh mục quán đang công khai, do backend dựng từ database (schema giống catalog.json cũ)
    catalog: dict | None = None


class DiningFields(BaseModel):
    model_config = ConfigDict(extra="forbid")

    party_size: StrictInt | None = Field(default=None, gt=0)
    budget_per_person_vnd: StrictInt | None = Field(default=None, ge=0)
    meal_time: str | None = Field(
        default=None,
        pattern=r"^(?:[01]\d|2[0-3]):[0-5]\d$",
    )
    dish_type: Literal["kho", "nuoc"] | None = None


class InferResponse(DiningFields):
    scope: Literal["IN_SCOPE", "OUT_OF_SCOPE"]
    intent: Literal["recommendation", "itinerary"] | None = None
    itinerary_request: ParsedItineraryParams | None = None


@torch.inference_mode()
def generate_text(
    system_prompt: str,
    messages: list[dict[str, str]],
    max_new_tokens: int,
) -> str:
    chat = [{"role": "system", "content": system_prompt}, *messages]

    prompt = tokenizer.apply_chat_template(
        chat,
        tokenize=False,
        add_generation_prompt=True,
    )
    inputs = tokenizer(
        prompt,
        return_tensors="pt",
        add_special_tokens=False,
    )

    pad_id = (
        tokenizer.pad_token_id
        if tokenizer.pad_token_id is not None
        else tokenizer.eos_token_id
    )
    output = model.generate(
        **inputs,
        max_new_tokens=max_new_tokens,
        do_sample=False,
        pad_token_id=pad_id,
    )
    new_tokens = output[0, inputs["input_ids"].shape[1]:]
    return tokenizer.decode(new_tokens, skip_special_tokens=True).strip()


@app.get("/health")
def health():
    if model is None:
        return {"status": "degraded", "model": "not_loaded", "reason": MODEL_ERROR}
    return {
        "status": "ok",
        "device": str(model.device),
        "adapter": model.active_adapter,
    }


@app.post(
    "/infer",
    response_model=InferResponse,
    response_model_exclude_unset=True,
)
def infer(request: InferRequest) -> InferResponse:
    require_model()
    messages = request.messages
    latest = messages[-1]

    if latest.role != "user" or not latest.content.strip():
        raise HTTPException(
            status_code=422,
            detail="Lượt cuối phải là tin nhắn có nội dung của người dùng.",
        )

    if OUT_OF_SCOPE_RE.search(latest.content):
        return InferResponse(
            scope="OUT_OF_SCOPE",
            intent=None,
            party_size=None,
            budget_per_person_vnd=None,
            meal_time=None,
            dish_type=None,
        )

    user_contents = [message.content for message in messages if message.role == "user"]
    try:
        updated_itinerary = apply_itinerary_time_update(user_contents)
    except AmbiguousItineraryMealError as exc:
        raise HTTPException(
            status_code=422,
            detail={
                "code": "AMBIGUOUS_ITINERARY_MEAL",
                "meal": exc.meal,
                "candidate_days": exc.candidate_days,
            },
        ) from exc
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc

    conversation_text = latest.content
    if len(messages) > 1:
        role_names = {"user": "Người dùng", "assistant": "Trợ lý"}
        recent_messages = messages[-6:]
        formatted_turns = []
        for message in recent_messages:
            text = message.content.strip()
            if message.role == "assistant" and len(text) > 220:
                text = text.splitlines()[0][:220]
            formatted_turns.append(f"{role_names[message.role]}: {text}")
        conversation_text = "\n".join(formatted_turns)

    fast_intent = infer_fast_intent(messages)
    has_total_budget_cue = any(TOTAL_BUDGET_RE.search(text) for text in user_contents)
    is_alternative_request = (
        has_prior_dining_context(messages)
        and ALTERNATIVE_PLACE_RE.search(latest.content) is not None
    )
    fast_in_scope = (
        DINING_INTENT_RE.search(latest.content) is not None
        or is_single_turn_dining_slots(latest.content)
        or is_alternative_request
        or is_bare_party_reply(messages)
        or GENERAL_DISH_QUERY_RE.search(latest.content) is not None
        or LIST_ALL_PLACES_RE.search(latest.content) is not None
        or (has_prior_dining_context(messages) and has_dining_slot_update(latest.content))
    )

    if (
        updated_itinerary is not None
        or (fast_in_scope and fast_intent is not None and not has_total_budget_cue)
    ):
        scope = "IN_SCOPE"
        intent = (
            "itinerary"
            if updated_itinerary is not None
            else (
                "recommendation"
                if (is_alternative_request or LIST_ALL_PLACES_RE.search(latest.content))
                else fast_intent
            )
        )
        parsed = {}
    else:
        scope_raw = generate_text(
            system_prompt=SCOPE_PROMPT,
            messages=[{"role": "user", "content": conversation_text}],
            max_new_tokens=12,
        )
        scope = scope_raw.strip().strip(".\"' ").upper()

        if scope == "OUT_OF_SCOPE" and fast_in_scope:
            scope = "IN_SCOPE"

        if scope == "OUT_OF_SCOPE":
            return InferResponse(
                scope="OUT_OF_SCOPE",
                intent=None,
                party_size=None,
                budget_per_person_vnd=None,
                meal_time=None,
                dish_type=None,
            )

        if scope != "IN_SCOPE":
            raise HTTPException(
                status_code=502,
                detail=f"Qwen trả nhãn phạm vi không hợp lệ: {scope_raw!r}",
            )

        intent_raw = generate_text(
            system_prompt=INTENT_SYSTEM_PROMPT,
            messages=[*INTENT_FEW_SHOT, {"role": "user", "content": conversation_text}],
            max_new_tokens=24,
        )
        intent = parse_intent_payload(intent_raw)

        raw = generate_text(
            system_prompt=FIELD_PROMPT,
            messages=[*FIELD_FEW_SHOT, {"role": "user", "content": conversation_text}],
            max_new_tokens=120,
        )

        parsed = parse_json_payload(raw)
    repeated_itinerary: ParsedItineraryParams | None = None

    if re.search(r"\bmỗi\s+ngày\b", latest.content, re.IGNORECASE):
        latest_plan = parse_itinerary_request(latest.content)

        if latest_plan.meals:
            repeated_itinerary = (
                latest_plan if latest_plan.num_days is not None else None
            )

            if repeated_itinerary is None:
                for previous_text in reversed(user_contents[:-1]):
                    if not DINING_INTENT_RE.search(previous_text):
                        continue

                    previous_days = parse_itinerary_request(previous_text).num_days
                    if previous_days is not None:
                        repeated_itinerary = parse_itinerary_request(
                            f"{previous_days} ngày. {latest.content}"
                        )
                        break

    resolved_itinerary = updated_itinerary or repeated_itinerary
    if resolved_itinerary is not None:
        intent = "itinerary"

    llm_party_size = normalize_optional_int(parsed.get("party_size"), min_value=1)
    llm_budget = normalize_budget_value(parsed.get("budget_per_person_vnd"))

    cleaned = {
        "party_size": (
            llm_party_size
            if llm_party_size is not None
            else extract_party_size_from_messages(messages)
        ),
        "budget_per_person_vnd": resolve_budget_across_messages(
            user_contents,
            llm_budget,
        ),
        "meal_time": extract_across_messages(user_contents, extract_meal_time_vn),
        "dish_type": extract_dish_type_across_messages(
            user_contents,
            None if intent == "itinerary" else parsed.get("dish_type"),
        ),
    }

    try:
        fields = DiningFields.model_validate(cleaned)
    except ValidationError as exc:
        raise HTTPException(
            status_code=502,
            detail="Dữ liệu trích xuất không hợp lệ.",
        ) from exc

    if intent == "itinerary":
        itinerary_request = (
            resolved_itinerary
            if resolved_itinerary is not None
            else resolve_itinerary_from_history(user_contents)
        )
        return InferResponse(
            scope="IN_SCOPE",
            intent="itinerary",
            itinerary_request=itinerary_request,
            **fields.model_dump(),
        )

    return InferResponse(scope="IN_SCOPE", intent=intent, **fields.model_dump())


MEAL_LABELS = {
    "sang": "Bữa sáng",
    "trua": "Bữa trưa",
    "chieu": "Bữa chiều",
    "toi": "Bữa tối",
}

DEFAULT_MEAL_CHECK_TIMES = {
    "sang": "07:30",
    "trua": "12:00",
    "chieu": "15:30",
    "toi": "19:00",
}

MISSING_ROUTING_NOTICE = (
    "Lưu ý: Hiện thiếu dữ liệu định tuyến nên chưa có thông tin thời gian di chuyển giữa các quán."
)


def resolve_itinerary_from_history(user_contents: list[str]) -> ParsedItineraryParams:
    latest_days: int | None = None
    for text in user_contents:
        parsed = parse_itinerary_request(text)
        if parsed.num_days is not None:
            latest_days = parsed.num_days

    for text in reversed(user_contents):
        parsed = parse_itinerary_request(text)
        if parsed.meals:
            if parsed.num_days is None and latest_days is not None:
                return parse_itinerary_request(f"{latest_days} ngày. {text}")
            return parsed

    return ParsedItineraryParams(
        num_days=latest_days,
        meals=[],
        needs_meal_clarification=True,
    )


def load_catalog() -> dict:
    catalog = _REQUEST_CATALOG.get()
    if not isinstance(catalog, dict) or not isinstance(catalog.get("locations"), list):
        raise HTTPException(status_code=400, detail="CATALOG_REQUIRED")
    return catalog


def is_strict_budget(request: InferRequest, budget: int) -> bool:
    for message in reversed(request.messages):
        if message.role != "user" or extract_budget_vn(message.content) is None:
            continue

        return any(
            extract_budget_vn(match.group(1)) == budget
            for match in STRICT_BUDGET_RE.finditer(message.content)
        )
    return False


def is_location_open_at(location: dict, check_time: str) -> bool:
    for window in location["opening_intervals"]:
        opens = window["opens_at"]
        closes = window["closes_at"]
        if window["closes_next_day"]:
            if check_time >= opens or check_time < closes:
                return True
        else:
            if opens <= check_time < closes:
                return True
    return False


def find_mentioned_restaurants(
    messages: list["Message"],
    catalog: dict,
) -> list[str]:
    assistant_text = "\n".join(
        m.content.lower() for m in messages[:-1] if m.role == "assistant"
    )
    return [
        loc["restaurant_id"]
        for loc in catalog["locations"]
        if loc["restaurant"].lower() in assistant_text
    ]


def list_places_from_catalog(
    request: InferRequest,
    result: InferResponse | None = None,
) -> tuple[str, list[dict]]:
    catalog = load_catalog()
    latest_text = request.messages[-1].content
    limit = extract_list_limit(latest_text)
    exclude_prev = bool(re.search(r"\bthêm\b", latest_text, re.IGNORECASE))
    excluded_ids = (
        set(find_mentioned_restaurants(request.messages, catalog))
        if exclude_prev
        else set()
    )
    list_by_dish = bool(re.search(r"\bmón\b", latest_text, re.IGNORECASE)) and not bool(
        re.search(r"\bquán\b", latest_text, re.IGNORECASE)
    )

    user_contents = [m.content for m in request.messages if m.role == "user"]
    dish_keyword = extract_dish_keyword_across_messages(user_contents)
    budget = result.budget_per_person_vnd if result is not None else None
    meal_time = result.meal_time if result is not None else None
    dish_type = result.dish_type if result is not None else None
    strict_budget = is_strict_budget(request, budget) if budget is not None else False

    has_filter = any(
        x is not None for x in (dish_keyword, budget, meal_time, dish_type)
    )

    if not has_filter:
        if list_by_dish:
            places = [
                {
                    "restaurant_id": loc["restaurant_id"],
                    "restaurant": loc["restaurant"],
                    "address": loc["address"],
                    "latitude": loc["latitude"],
                    "longitude": loc["longitude"],
                    "dish": item["dish"],
                    "price": item["price"],
                    "hours": loc["hours"],
                }
                for loc in catalog["locations"]
                if loc["restaurant_id"] not in excluded_ids
                for item in loc["items"]
            ]
            if limit is not None:
                places = places[:limit]
            lines = [f"Danh sách {len(places)} món trong Locavia:"]
            for idx, p in enumerate(places, start=1):
                lines.append(
                    f"{idx}. {p['restaurant']} — {p['dish']}, giá {p['price']}, mở {p['hours']}, địa chỉ {p['address']}."
                )
            return "\n".join(lines), places

        places = [
            {
                "restaurant_id": loc["restaurant_id"],
                "restaurant": loc["restaurant"],
                "address": loc["address"],
                "latitude": loc["latitude"],
                "longitude": loc["longitude"],
                "hours": loc["hours"],
            }
            for loc in catalog["locations"]
            if loc["restaurant_id"] not in excluded_ids
        ]
        if limit is not None:
            places = places[:limit]
        lines = [f"Danh sách {len(places)} quán trong Locavia:"]
        for idx, p in enumerate(places, start=1):
            lines.append(
                f"{idx}. {p['restaurant']} — mở {p['hours']}, địa chỉ {p['address']}."
            )
        return "\n".join(lines), places

    matched_places: list[dict] = []
    lines_items: list[str] = []
    for loc in catalog["locations"]:
        if loc["restaurant_id"] in excluded_ids:
            continue
        if meal_time is not None and not is_location_open_at(loc, meal_time):
            continue

        loc_items = []
        for item in loc["items"]:
            if dish_type is not None and item["type"] != dish_type:
                continue
            if budget is not None:
                hp = item["price_max_vnd"]
                if hp > budget or (strict_budget and hp == budget):
                    continue
            if dish_keyword is not None and dish_keyword not in item["dish"].lower():
                continue
            loc_items.append(item)

        if not loc_items:
            continue

        chosen_items = (
            loc_items
            if list_by_dish
            else [
                min(
                    loc_items,
                    key=lambda it: (
                        1 if it["type"] == "trang_mieng" else 0,
                        it["price_max_vnd"],
                    ),
                )
            ]
        )
        for chosen_item in chosen_items:
            matched_places.append(
                {
                    "restaurant_id": loc["restaurant_id"],
                    "restaurant": loc["restaurant"],
                    "address": loc["address"],
                    "latitude": loc["latitude"],
                    "longitude": loc["longitude"],
                    "dish": chosen_item["dish"],
                    "price": chosen_item["price"],
                    "hours": loc["hours"],
                }
            )
            lines_items.append(
                f"{len(matched_places)}. {loc['restaurant']} — {chosen_item['dish']}, "
                f"giá {chosen_item['price']}, mở {loc['hours']}, địa chỉ {loc['address']}."
            )
            if limit is not None and len(matched_places) >= limit:
                break
        if limit is not None and len(matched_places) >= limit:
            break

    if not matched_places:
        empty_msg = (
            "Trong danh mục hiện không còn quán hoặc món phù hợp khác."
            if exclude_prev
            else "Trong danh mục hiện chưa có quán phù hợp với yêu cầu."
        )
        return empty_msg, []

    noun = "món" if list_by_dish else "quán"
    if limit is not None and len(matched_places) < limit:
        header = (
            f"Hiện có {len(matched_places)}/{limit} {noun} phù hợp "
            f"(danh mục chỉ còn {len(matched_places)} {noun} đạt điều kiện):"
        )
    else:
        header = f"Danh sách {len(matched_places)} {noun} phù hợp:"
    return "\n".join([header, *lines_items]), matched_places


def lookup_restaurant_address(messages: list["Message"]) -> tuple[str, dict] | None:
    latest_lower = messages[-1].content.lower()
    catalog = load_catalog()

    def build_place(loc: dict) -> dict:
        return {
            "restaurant_id": loc["restaurant_id"],
            "restaurant": loc["restaurant"],
            "address": loc["address"],
            "latitude": loc["latitude"],
            "longitude": loc["longitude"],
            "hours": loc["hours"],
        }

    for loc in catalog["locations"]:
        if loc["restaurant"].lower() in latest_lower:
            reply = f"{loc['restaurant']} nằm tại địa chỉ {loc['address']}, mở {loc['hours']}."
            return reply, build_place(loc)

    for msg in reversed(messages[:-1]):
        if msg.role != "assistant":
            continue
        msg_lower = msg.content.lower()
        for loc in catalog["locations"]:
            if loc["restaurant"].lower() in msg_lower:
                reply = f"{loc['restaurant']} nằm tại địa chỉ {loc['address']}, mở {loc['hours']}."
                return reply, build_place(loc)
    return None


def recommend_from_catalog(
    request: InferRequest,
    result: InferResponse,
    exclude_already_suggested: bool = False,
    max_places: int = 3,
) -> tuple[str | None, list[dict]]:
    budget = result.budget_per_person_vnd
    if budget is None:
        return None, []

    strict_budget = is_strict_budget(request, budget)
    catalog = load_catalog()
    excluded_ids = (
        set(find_mentioned_restaurants(request.messages, catalog))
        if exclude_already_suggested
        else set()
    )

    matches = []
    meal_time = result.meal_time
    for location in catalog["locations"]:
        if location["restaurant_id"] in excluded_ids:
            continue
        if meal_time is not None and not is_location_open_at(location, meal_time):
            continue

        for item in location["items"]:
            if result.dish_type is not None and item["type"] != result.dish_type:
                continue

            highest_price = item["price_max_vnd"]
            if highest_price > budget or (strict_budget and highest_price == budget):
                continue

            matches.append((location, item))

    user_contents = [m.content for m in request.messages if m.role == "user"]
    dish_keyword = extract_dish_keyword_across_messages(user_contents)
    if dish_keyword is not None:
        matches = [
            pair for pair in matches if dish_keyword in pair[1]["dish"].lower()
        ]

    if not matches:
        return None, []

    # Gom món khớp theo từng quán (mỗi quán xuất hiện tối đa 1 lần, giữ đủ các món khớp)
    grouped: dict[str, tuple[dict, list[dict]]] = {}
    for location, item in matches:
        rid = location["restaurant_id"]
        if rid not in grouped:
            grouped[rid] = (location, [])
        grouped[rid][1].append(item)

    ranked_restaurants: list[tuple[dict, list[dict]]] = []
    for location, items in grouped.values():
        items.sort(
            key=lambda it: (
                1 if it["type"] == "trang_mieng" else 0,
                it["price_max_vnd"],
                it["item_id"],
            )
        )
        ranked_restaurants.append((location, items))

    ranked_restaurants.sort(
        key=lambda pair: (
            1 if pair[1][0]["type"] == "trang_mieng" else 0,
            pair[1][0]["price_max_vnd"],
            pair[0]["restaurant_id"],
        )
    )
    selected = ranked_restaurants[:max_places]

    def fmt_vnd(amount: int) -> str:
        return f"{amount:,}".replace(",", ".") + "đ"

    lines = [f"Gợi ý {len(selected)} quán phù hợp:"]
    places: list[dict] = []
    for idx, (location, items) in enumerate(selected, start=1):
        # Nếu người dùng hỏi 1 món chung (vd "cơm sườn") và quán có nhiều biến thể khớp → liệt kê tất cả món khớp của quán
        shown_items = items if (dish_keyword is not None and len(items) > 1) else items[:1]
        if len(shown_items) > 1:
            dishes_desc = ", ".join(f"{it['dish']} ({it['price']})" for it in shown_items)
            lo = min(it["price_min_vnd"] for it in shown_items)
            hi = max(it["price_max_vnd"] for it in shown_items)
            chip_price = fmt_vnd(lo) if lo == hi else f"{fmt_vnd(lo)}–{fmt_vnd(hi)}"
            chip_dish = ", ".join(it["dish"] for it in shown_items)
            lines.append(
                f"{idx}. {location['restaurant']} — {dishes_desc}, "
                f"mở {location['hours']}, địa chỉ {location['address']}."
            )
        else:
            it = shown_items[0]
            chip_price = it["price"]
            chip_dish = it["dish"]
            lines.append(
                f"{idx}. {location['restaurant']} — {it['dish']}, "
                f"giá {it['price']}, mở {location['hours']}, "
                f"địa chỉ {location['address']}."
            )

        places.append(
            {
                "restaurant_id": location["restaurant_id"],
                "restaurant": location["restaurant"],
                "address": location["address"],
                "latitude": location["latitude"],
                "longitude": location["longitude"],
                "dish": chip_dish,
                "price": chip_price,
                "hours": location["hours"],
            }
        )

    return "\n".join(lines), places


PER_MEAL_BUDGET_RE = re.compile(r"\bmỗi\s+bữa\b", re.IGNORECASE)


def build_itinerary_from_catalog(
    request: InferRequest,
    result: InferResponse,
) -> tuple[str | None, list[dict]]:
    budget = result.budget_per_person_vnd
    itinerary = result.itinerary_request
    if budget is None or itinerary is None or not itinerary.meals:
        return None, []

    strict_budget = is_strict_budget(request, budget)
    per_meal_mode = any(
        m.role == "user" and PER_MEAL_BUDGET_RE.search(m.content)
        for m in request.messages
    )
    catalog = load_catalog()

    # Gom toàn bộ ứng viên hợp lệ cho từng bữa trước khi phân bổ ngân sách
    step_candidates: list[list[tuple[dict, dict]]] = []
    for stop in itinerary.meals:
        check_time = stop.time or DEFAULT_MEAL_CHECK_TIMES[stop.meal]
        cands = []
        for location in catalog["locations"]:
            if not is_location_open_at(location, check_time):
                continue
            for item in location["items"]:
                if result.dish_type is not None and item["type"] != result.dish_type:
                    continue
                highest_price = item["price_max_vnd"]
                if highest_price > budget or (strict_budget and highest_price == budget):
                    continue
                cands.append((location, item))
        step_candidates.append(cands)

    # Mức giá tối thiểu cần giữ lại cho từng bữa (khi chia tổng ngân sách cả lịch)
    min_cost_per_step = [
        min((item["price_max_vnd"] for _, item in cands), default=0)
        for cands in step_candidates
    ]

    used_restaurants: set[str] = set()
    planned_stops: list[dict] = []
    matched_count = 0
    spent_min = 0
    spent_max = 0
    total_steps = len(itinerary.meals)

    for idx, stop in enumerate(itinerary.meals):
        cands = step_candidates[idx]
        if not per_meal_mode:
            reserve_after = sum(min_cost_per_step[idx + 1 :])
            max_allowed = budget - spent_max - reserve_after
            affordable = [
                (loc, item)
                for loc, item in cands
                if (
                    item["price_max_vnd"] < max_allowed
                    if strict_budget
                    else item["price_max_vnd"] <= max_allowed
                )
            ]
        else:
            affordable = cands

        if not affordable:
            planned_stops.append(
                {
                    "day": stop.day,
                    "meal": stop.meal,
                    "time": stop.time,
                    "place": None,
                }
            )
            continue

        remaining_steps = total_steps - idx
        target_price = (
            budget
            if per_meal_mode
            else max(0, (budget - spent_max) // remaining_steps)
        )
        is_main_meal = stop.meal in ("sang", "trua", "toi")

        location, item = min(
            affordable,
            key=lambda pair: (
                1 if pair[0]["restaurant_id"] in used_restaurants else 0,
                1 if (is_main_meal and pair[1]["type"] == "trang_mieng") else 0,
                abs(pair[1]["price_max_vnd"] - target_price),
                pair[1]["price_max_vnd"],
                pair[0]["restaurant_id"],
                pair[1]["item_id"],
            ),
        )
        used_restaurants.add(location["restaurant_id"])
        matched_count += 1
        spent_min += item["price_min_vnd"]
        spent_max += item["price_max_vnd"]
        planned_stops.append(
            {
                "day": stop.day,
                "meal": stop.meal,
                "time": stop.time,
                "place": {
                    "restaurant_id": location["restaurant_id"],
                    "restaurant": location["restaurant"],
                    "address": location["address"],
                    "latitude": location["latitude"],
                    "longitude": location["longitude"],
                    "dish": item["dish"],
                    "price": item["price"],
                    "hours": location["hours"],
                },
            }
        )

    if matched_count == 0:
        return None, planned_stops

    def format_vnd(amount: int) -> str:
        return f"{amount:,}".replace(",", ".") + "đ"

    lines = ["Lịch ăn uống tại Đà Nẵng:"]
    days_order: list[int] = []
    stops_by_day: dict[int, list[dict]] = {}
    for stop in planned_stops:
        day_num = stop["day"]
        if day_num not in stops_by_day:
            days_order.append(day_num)
            stops_by_day[day_num] = []
        stops_by_day[day_num].append(stop)

    for day_num in days_order:
        lines.append("")
        lines.append(f"Ngày {day_num}:")
        for stop in stops_by_day[day_num]:
            meal_label = MEAL_LABELS[stop["meal"]]
            time_prefix = f"{stop['time']} | " if stop["time"] else ""
            place = stop["place"]
            if place is None:
                lines.append(
                    f"- {time_prefix}{meal_label}: Chưa có món phù hợp trong ngân sách còn lại."
                )
            else:
                lines.append(
                    f"- {time_prefix}{meal_label}: {place['restaurant']} — {place['dish']}, "
                    f"giá {place['price']}, mở {place['hours']}, "
                    f"địa chỉ {place['address']}."
                )

    cost_text = (
        format_vnd(spent_max)
        if spent_min == spent_max
        else f"{format_vnd(spent_min)}–{format_vnd(spent_max)}"
    )
    lines.append("")
    lines.append(f"Tổng chi phí dự kiến: {cost_text}/người.")
    lines.append(MISSING_ROUTING_NOTICE)
    return "\n".join(lines), planned_stops

def is_likely_gibberish(text: str) -> bool:
    stripped = text.strip()
    if not stripped:
        return True
    if (
        GREETING_RE.match(stripped)
        or THANKS_RE.match(stripped)
        or GOODBYE_RE.match(stripped)
        or ACK_RE.match(stripped)
        or DINING_INTENT_RE.search(stripped)
        or is_single_turn_dining_slots(stripped)
        or has_dining_slot_update(stripped)
    ):
        return False
    tokens = stripped.split()
    if len(tokens) == 1 and GIBBERISH_TOKEN_RE.match(tokens[0]):
        return True
    return False


@app.post("/chat")
def chat(request: InferRequest) -> dict:
    require_model()
    _REQUEST_CATALOG.set(request.catalog)
    catalog_places = places_from_catalog(load_catalog())
    latest_text = request.messages[-1].content.strip()
    if GREETING_RE.match(latest_text):
        reply_text = (
            "Alo! Mình là trợ lý ăn uống Locavia tại Đà Nẵng. Bạn muốn tìm món gì, đi mấy người và ngân sách khoảng bao nhiêu?"
            if re.match(r"^(?:alo+|a\s*lô+)[!.,\s]*$", latest_text, re.IGNORECASE)
            else "Chào bạn! Mình là trợ lý ăn uống Locavia tại Đà Nẵng. Bạn muốn tìm món gì, đi mấy người và ngân sách khoảng bao nhiêu?"
        )
        return {
            "status": "needs_clarification",
            "reply": reply_text,
        }

    if THANKS_RE.match(latest_text):
        return {
            "status": "needs_clarification",
            "reply": "Không có gì ạ! Khi nào cần tìm món ăn hay lập lịch ăn uống ở Đà Nẵng cứ nhắn mình nhé.",
        }

    if GOODBYE_RE.match(latest_text):
        return {
            "status": "needs_clarification",
            "reply": "Tạm biệt bạn! Chúc bạn có bữa ăn ngon miệng tại Đà Nẵng.",
        }

    if ACK_RE.match(latest_text):
        return {
            "status": "needs_clarification",
            "reply": "Dạ vâng! Nếu bạn muốn tìm thêm quán khác hoặc lập lịch ăn uống cứ nhắn mình nhé.",
        }

    if is_likely_gibberish(latest_text):
        return {
            "status": "out_of_scope",
            "reply": f"Tôi không hiểu {latest_text} là gì.",
        }

    nearby_response = handle_nearby_chat(
        request.messages, request.user_location, places_override=catalog_places
    )
    if nearby_response is not None:
        return nearby_response

    if ADDRESS_QUERY_RE.search(latest_text):
        found = lookup_restaurant_address(request.messages)
        if found is not None:
            address_reply, place = found
            return {
                "status": "recommended",
                "reply": address_reply,
                "place": place,
            }

    if DIRECTIONS_HOWTO_RE.search(latest_text):
        catalog = load_catalog()
        latest_lower = latest_text.lower()
        specific_loc = next(
            (loc for loc in catalog["locations"] if loc["restaurant"].lower() in latest_lower),
            None,
        )
        if specific_loc is not None:
            place = {
                "restaurant_id": specific_loc["restaurant_id"],
                "restaurant": specific_loc["restaurant"],
                "address": specific_loc["address"],
                "latitude": specific_loc["latitude"],
                "longitude": specific_loc["longitude"],
                "dish": specific_loc["items"][0]["dish"] if specific_loc.get("items") else None,
                "price": specific_loc["items"][0]["price"] if specific_loc.get("items") else None,
                "hours": specific_loc["hours"],
            }
            return {
                "status": "recommended",
                "reply": (
                    f"Để tới {specific_loc['restaurant']} ({specific_loc['address']}), "
                    "bạn bấm vào thẻ quán bên dưới rồi chọn **Chỉ đường** để xem lộ trình và dẫn đường từng bước nhé!"
                ),
                "place": place,
            }
        return {
            "status": "needs_clarification",
            "reply": (
                "Để tới quán, bạn chỉ cần bấm trực tiếp vào thẻ quán trong danh sách ở trên — "
                "bản đồ Locavia sẽ tự phóng tới vị trí quán và mở thẻ thông tin. "
                "Sau đó bạn bấm nút **Chỉ đường** (hoặc **Bắt đầu đi** để dẫn đường từng bước bằng GPS ngay trên web) nhé!"
            ),
        }

    if LIST_ALL_PLACES_RE.search(latest_text):
        has_context = has_prior_dining_context(request.messages)
        if not has_context:
            reply_text, places = list_places_from_catalog(request, None)
            return {
                "status": "recommended" if places else "no_match",
                "reply": reply_text,
                "places": places,
            }

    try:
        result = infer(request)
    except HTTPException as exc:
        detail = exc.detail
        if isinstance(detail, dict) and detail.get("code") == "AMBIGUOUS_ITINERARY_MEAL":
            days = [f"ngày {day}" for day in detail["candidate_days"]]
            choices = ", ".join(days[:-1]) + " hay " + days[-1]
            return {
                "status": "needs_clarification",
                "reply": f"Bạn muốn đổi bữa này vào {choices}?",
            }
        raise

    info = result.model_dump(exclude_unset=True)

    if result.scope == "OUT_OF_SCOPE":
        return {
            "status": "out_of_scope",
            "reply": f"Tôi không hiểu {latest_text} là gì.",
        }

    if result.intent is None:
        reply = "Bạn muốn mình gợi ý món ăn hay lập lịch ăn uống?"
    elif (
        result.intent == "itinerary"
        and result.itinerary_request is not None
        and result.itinerary_request.needs_meal_clarification
    ):
        reply = "Bạn muốn mình gợi ý cho những bữa nào?"
    elif result.party_size is None and result.budget_per_person_vnd is None:
        reply = "Bạn đi mấy người và ngân sách mỗi người khoảng bao nhiêu?"
    elif result.party_size is None:
        reply = "Bạn đi mấy người?"
    elif result.budget_per_person_vnd is None:
        reply = "Ngân sách mỗi người khoảng bao nhiêu?"
    else:
        if result.intent == "recommendation":
            if LIST_ALL_PLACES_RE.search(latest_text):
                reply_text, places = list_places_from_catalog(request, result)
                return {
                    "status": "recommended" if places else "no_match",
                    "reply": reply_text,
                    "places": places,
                    "info": info,
                }
            exclude_prev = ALTERNATIVE_PLACE_RE.search(latest_text) is not None
            recommendation, places = recommend_from_catalog(
                request,
                result,
                exclude_already_suggested=exclude_prev,
            )
            dish_kw = extract_dish_keyword_across_messages(
                [m.content for m in request.messages if m.role == "user"]
            )
            if exclude_prev:
                empty_msg = "Trong danh mục hiện không còn quán phù hợp khác."
            elif dish_kw and result.meal_time:
                empty_msg = f"Trong danh mục hiện chưa có quán {dish_kw} phù hợp mở lúc {result.meal_time}."
            elif dish_kw:
                empty_msg = f"Trong danh mục hiện chưa có quán {dish_kw} phù hợp."
            else:
                empty_msg = "Trong danh mục hiện chưa có món phù hợp."
            return {
                "status": "recommended" if recommendation else "no_match",
                "reply": recommendation or empty_msg,
                "place": places[0] if len(places) == 1 else None,
                "places": places,
                "info": info,
            }
        if result.intent == "itinerary":
            reply_text, itinerary_stops = build_itinerary_from_catalog(request, result)
            return {
                "status": "planned" if reply_text else "no_match",
                "reply": reply_text or "Trong danh mục hiện chưa có món phù hợp cho lịch ăn này.",
                "itinerary": itinerary_stops,
                "info": info,
            }
        return {"status": "parsed", "reply": None, "info": info}

    return {"status": "needs_clarification", "reply": reply, "info": info}


if __name__ == "__main__":
    # Chỉ nghe trên máy này: backend gọi qua INFERENCE_URL
    uvicorn.run(app, host="127.0.0.1", port=int(os.environ.get("AI_PORT", "8000")))