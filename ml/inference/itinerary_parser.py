import re
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, StrictInt


MealName = Literal["sang", "trua", "chieu", "toi"]

VI_DAY_NUMS = {
    "một": 1,
    "nhất": 1,
    "đầu": 1,
    "đầu tiên": 1,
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

MEAL_NORMALIZE: dict[str, MealName] = {
    "sáng": "sang",
    "trưa": "trua",
    "chiều": "chieu",
    "tối": "toi",
}

DAY_SECTION_RE = re.compile(
    r"\bngày\s+(?:thứ\s+)?"
    r"(10|[1-9]|đầu\s+tiên|đầu|nhất|một|hai|ba|bốn|tư|năm|sáu|bảy|tám|chín|mười)\b",
    re.IGNORECASE,
)

DURATION_DAYS_RE = re.compile(
    r"\b(\d{1,2}|một|hai|ba|bốn|tư|năm|sáu|bảy|tám|chín|mười)\s+ngày\b",
    re.IGNORECASE,
)

TIME_WITH_PERIOD_RE = re.compile(
    r"\b(?P<h>\d{1,2})"
    r"(?:"
    r"\s*:\s*(?P<m_colon>\d{2})"
    r"|h(?:(?P<m_h>\d{1,2})(?!\s*(?:người|bạn|khách|k\b|km\b|nghìn|ngàn|triệu|đồng))|\s*(?P<ruoi_h>rưỡi))?"
    r"|\s*giờ(?:\s*(?P<m_gio>\d{1,2})(?!\s*(?:người|bạn|khách|k\b|km\b|nghìn|ngàn|triệu|đồng))|\s*(?P<ruoi_gio>rưỡi))?"
    r"|\s*(?P<ruoi_only>rưỡi)"
    r")"
    r"(?:\s*(?P<period>sáng|trưa|chiều|tối(?!\s+đa\b)|đêm|khuya))?\b",
    re.IGNORECASE,
)

MEAL_RE = re.compile(
    r"\b(?:(?:ăn|bữa|buổi)\s+)?(?P<meal>sáng|trưa|chiều|tối(?!\s+đa\b))\b",
    re.IGNORECASE,
)


class ParsedMealItem(BaseModel):
    model_config = ConfigDict(extra="forbid")

    day: StrictInt = Field(gt=0)
    meal: MealName
    time: str | None = Field(
        default=None,
        pattern=r"^(?:[01]\d|2[0-3]):[0-5]\d$",
    )


class ParsedItineraryParams(BaseModel):
    model_config = ConfigDict(extra="forbid")

    num_days: StrictInt | None = Field(default=None, gt=0)
    meals: list[ParsedMealItem]
    needs_meal_clarification: bool


class AmbiguousItineraryMealError(ValueError):
    def __init__(self, meal: MealName, candidate_days: list[int]) -> None:
        super().__init__("Cần xác định ngày của bữa muốn đổi.")
        self.meal = meal
        self.candidate_days = candidate_days


def parse_vn_int(token: str) -> int | None:
    normalized = re.sub(r"\s+", " ", token.strip().lower())
    if normalized.isdigit():
        value = int(normalized)
        return value if value > 0 else None
    return VI_DAY_NUMS.get(normalized)


def match_to_hhmm(match: re.Match[str]) -> str | None:
    hour = int(match.group("h"))
    groups = match.groupdict()

    if groups.get("m_colon") is not None:
        minute = int(groups["m_colon"])
    elif groups.get("m_h") is not None:
        minute = int(groups["m_h"])
    elif groups.get("m_gio") is not None:
        minute = int(groups["m_gio"])
    elif groups.get("ruoi_h") or groups.get("ruoi_gio") or groups.get("ruoi_only"):
        minute = 30
    else:
        minute = 0

    period = groups.get("period")
    if period:
        period = period.lower()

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
        elif period == "sáng" and hour == 12:
            hour = 0

    if 0 <= hour <= 23 and 0 <= minute <= 59:
        return f"{hour:02d}:{minute:02d}"

    return None


def extract_meals_from_segment(
    segment: str,
) -> list[tuple[MealName, str | None]]:
    time_spans: list[tuple[int, int, str]] = []
    for match in TIME_WITH_PERIOD_RE.finditer(segment):
        hhmm = match_to_hhmm(match)
        if hhmm is not None:
            time_spans.append((match.start(), match.end(), hhmm))

    def overlaps_time(start: int, end: int) -> bool:
        return any(
            start < time_end and end > time_start
            for time_start, time_end, _ in time_spans
        )

    # "Tối" trong "7 giờ tối" là một phần của cụm giờ.
    meal_spans: list[tuple[int, int, MealName]] = []
    for match in MEAL_RE.finditer(segment):
        if overlaps_time(match.start("meal"), match.end("meal")):
            continue

        meal_name = MEAL_NORMALIZE[match.group("meal").lower()]
        meal_spans.append((match.start(), match.end(), meal_name))

    results: list[tuple[MealName, str | None]] = []

    for index, (meal_start, meal_end, meal_name) in enumerate(meal_spans):
        next_start = (
            meal_spans[index + 1][0]
            if index + 1 < len(meal_spans)
            else len(segment)
        )
        assigned_time = None

        # Ưu tiên giờ đứng sau bữa, ví dụ "ăn trưa lúc 12:00".
        for time_start, time_end, hhmm in time_spans:
            if meal_end <= time_start and time_end <= next_start:
                between = segment[meal_end:time_start]
                if "," not in between and ";" not in between:
                    assigned_time = hhmm
                    break

        # Hỗ trợ cách nói đặt giờ trước bữa, ví dụ "12:00 ăn trưa".
        if assigned_time is None:
            previous_end = meal_spans[index - 1][1] if index > 0 else 0
            for time_start, time_end, hhmm in reversed(time_spans):
                if previous_end <= time_start and time_end <= meal_start:
                    between = segment[time_end:meal_start]
                    if "," not in between and ";" not in between and "và" not in between.lower():
                        assigned_time = hhmm
                        break

        results.append((meal_name, assigned_time))

    return results


def parse_itinerary_request(text: str) -> ParsedItineraryParams:
    duration_match = DURATION_DAYS_RE.search(text)
    declared_days = parse_vn_int(duration_match.group(1)) if duration_match else None

    section_matches = list(DAY_SECTION_RE.finditer(text))
    items: list[ParsedMealItem] = []

    if section_matches:
        max_section_day = 0

        for index, match in enumerate(section_matches):
            day = parse_vn_int(match.group(1))
            if day is None:
                continue

            max_section_day = max(max_section_day, day)
            segment_end = (
                section_matches[index + 1].start()
                if index + 1 < len(section_matches)
                else len(text)
            )
            segment = text[match.end():segment_end]

            for meal, meal_time in extract_meals_from_segment(segment):
                items.append(ParsedMealItem(day=day, meal=meal, time=meal_time))

        num_days = max(declared_days or 0, max_section_day) or None
    else:
        num_days = declared_days
        single_day_meals = extract_meals_from_segment(text)

        for day in range(1, (num_days or 1) + 1):
            for meal, meal_time in single_day_meals:
                items.append(ParsedMealItem(day=day, meal=meal, time=meal_time))

    return ParsedItineraryParams(
        num_days=num_days,
        meals=items,
        needs_meal_clarification=not items,
    )


def is_itinerary_time_update(text: str) -> bool:
    text = text.strip()
    return (
        re.search(r"\bđổi\b", text, re.IGNORECASE) is not None
        and TIME_WITH_PERIOD_RE.search(text) is not None
        and (
            DAY_SECTION_RE.match(text) is not None
            or (
                re.search(r"\bngày\b", text, re.IGNORECASE) is None
                and MEAL_RE.search(text) is not None
            )
        )
    )


def apply_itinerary_time_update(
    user_contents: list[str],
) -> ParsedItineraryParams | None:
    if not user_contents or not is_itinerary_time_update(user_contents[-1]):
        return None

    latest_has_day = DAY_SECTION_RE.match(user_contents[-1].strip()) is not None

    # Khôi phục lịch gốc trước khi áp dụng các lượt đổi giờ.
    for base_index in range(len(user_contents) - 2, -1, -1):
        base_text = user_contents[base_index]
        if is_itinerary_time_update(base_text):
            continue

        base_plan = parse_itinerary_request(base_text)
        if not base_plan.meals:
            continue

        repeats_daily = re.search(r"\bmỗi\s+ngày\b", base_text, re.IGNORECASE)
        if base_plan.num_days is None and repeats_daily:
            for previous_text in reversed(user_contents[:base_index]):
                duration = DURATION_DAYS_RE.search(previous_text)
                if duration is None:
                    continue

                num_days = parse_vn_int(duration.group(1))
                if num_days is not None:
                    base_plan = parse_itinerary_request(f"{num_days} ngày. {base_text}")
                    break
            else:
                raise ValueError("Chưa xác định được số ngày của lịch ăn.")

        if not latest_has_day and base_plan.num_days is None:
            continue

        break
    else:
        if not latest_has_day:
            return None
        raise ValueError("Cần có lịch ăn trước khi đổi giờ một bữa.")

    meals = list(base_plan.meals)

    # Áp dụng từng lần đổi theo thứ tự xuất hiện trong hội thoại.
    for turn_index in range(base_index + 1, len(user_contents)):
        text = user_contents[turn_index]
        if not is_itinerary_time_update(text):
            continue

        update = parse_itinerary_request(text)
        if len(update.meals) != 1 or update.meals[0].time is None:
            raise ValueError("Cần nêu rõ ngày, bữa và giờ mới muốn đổi.")

        target = update.meals[0]
        has_day = DAY_SECTION_RE.match(text.strip()) is not None
        matching_indexes = [
            index
            for index, meal in enumerate(meals)
            if meal.meal == target.meal and (not has_day or meal.day == target.day)
        ]

        if not has_day:
            candidate_days = sorted({meals[index].day for index in matching_indexes})
            if len(candidate_days) > 1:
                if turn_index == len(user_contents) - 1:
                    raise AmbiguousItineraryMealError(target.meal, candidate_days)
                # Một yêu cầu mơ hồ ở lượt trước chưa được áp dụng.
                continue

        if len(matching_indexes) != 1:
            raise ValueError("Không xác định được bữa cần đổi trong lịch hiện tại.")

        index = matching_indexes[0]
        meals[index] = meals[index].model_copy(update={"time": target.time})

    return base_plan.model_copy(update={"meals": meals})
