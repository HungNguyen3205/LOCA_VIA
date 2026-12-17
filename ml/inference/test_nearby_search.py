import json
import unittest
from pathlib import Path
from types import SimpleNamespace

from nearby_search import (
    DISTANCE_ASK_PROMPT,
    LOCATION_REQUIRED_PROMPT,
    MAX_NEARBY_RESULTS,
    UserLocation,
    extract_radius_km,
    handle_nearby_chat as _handle_nearby_chat,
    places_from_catalog,
)

# Dữ liệu MẪU chỉ dùng cho test (định dạng giống danh mục backend gửi sang) – không phải dữ liệu quán thật đã xác minh
FIXTURE = Path(__file__).resolve().parent / "test_fixtures" / "catalog.sample.json"
PLACES = places_from_catalog(json.loads(FIXTURE.read_text(encoding="utf-8")))


def handle_nearby_chat(messages, user_location):
    return _handle_nearby_chat(messages, user_location, places_override=PLACES)


def msg(role: str, content: str):
    return SimpleNamespace(role=role, content=content)


class NearbySearchTests(unittest.TestCase):
    def setUp(self):
        # Trung tâm Hải Châu, Đà Nẵng
        self.user_loc = UserLocation(lat=16.0678, lng=108.2208)

    def test_extract_radius_km_variants(self):
        self.assertAlmostEqual(extract_radius_km("5 km"), 5.0)
        self.assertAlmostEqual(extract_radius_km("2,5km"), 2.5)
        self.assertAlmostEqual(extract_radius_km("500 m"), 0.5)
        self.assertAlmostEqual(extract_radius_km("800m"), 0.8)
        self.assertIsNone(extract_radius_km("5", allow_bare_number=False))
        self.assertAlmostEqual(extract_radius_km("5", allow_bare_number=True), 5.0)

    def test_two_turn_nearby_flow(self):
        turn1 = handle_nearby_chat([msg("user", "Kiếm quán ăn quanh tôi")], self.user_loc)
        self.assertIsNotNone(turn1)
        self.assertEqual(turn1["status"], "needs_clarification")
        self.assertEqual(turn1["reply"], DISTANCE_ASK_PROMPT)

        turn2 = handle_nearby_chat(
            [
                msg("user", "Kiếm quán ăn quanh tôi"),
                msg("assistant", DISTANCE_ASK_PROMPT),
                msg("user", "5 km"),
            ],
            self.user_loc,
        )
        self.assertIsNotNone(turn2)
        self.assertEqual(turn2["status"], "recommended")
        places = turn2["places"]
        self.assertGreater(len(places), 0)
        self.assertLessEqual(len(places), MAX_NEARBY_RESULTS)
        distances = [p["distance_km"] for p in places]
        self.assertEqual(distances, sorted(distances))
        self.assertTrue(all(d <= 5.0 for d in distances))

    def test_bare_number_after_distance_prompt(self):
        turn2 = handle_nearby_chat(
            [
                msg("user", "Quán ăn gần đây"),
                msg("assistant", DISTANCE_ASK_PROMPT),
                msg("user", "3"),
            ],
            self.user_loc,
        )
        self.assertIsNotNone(turn2)
        self.assertEqual(turn2["status"], "recommended")
        self.assertTrue(all(p["distance_km"] <= 3.0 for p in turn2["places"]))

    def test_max_20_results_cap(self):
        # 21 quán mẫu trong bán kính 15 km -> phải cắt tối đa 20 quán
        self.assertGreater(len(PLACES), MAX_NEARBY_RESULTS)
        res = handle_nearby_chat([msg("user", "Tìm quán ăn quanh tôi 15 km")], self.user_loc)
        self.assertIsNotNone(res)
        self.assertEqual(res["status"], "recommended")
        self.assertEqual(len(res["places"]), MAX_NEARBY_RESULTS)
        self.assertIn("tối đa 20 quán", res["reply"])

    def test_missing_gps_prompts_user(self):
        res = handle_nearby_chat([msg("user", "Kiếm quán ăn quanh tôi 5 km")], None)
        self.assertIsNotNone(res)
        self.assertEqual(res["status"], "needs_clarification")
        self.assertTrue(res["needs_location"])
        self.assertEqual(res["reply"], LOCATION_REQUIRED_PROMPT)

    def test_dish_filter_with_nearby(self):
        res = handle_nearby_chat(
            [msg("user", "Tìm quán bún chả cá quanh tôi 5 km")],
            self.user_loc,
        )
        self.assertIsNotNone(res)
        self.assertEqual(res["status"], "recommended")
        self.assertGreater(len(res["places"]), 0)
        for p in res["places"]:
            combined = f"{p['restaurant']} {p.get('dish') or ''}".lower()
            self.assertIn("bún chả cá", combined)

    def test_breakfast_nearby_filters_hours_and_excludes_desserts(self):
        res = handle_nearby_chat(
            [
                msg("user", "Hãy kiếm quán ăn sáng gần tôi"),
                msg("assistant", DISTANCE_ASK_PROMPT),
                msg("user", "5km"),
            ],
            self.user_loc,
        )
        self.assertIsNotNone(res)
        self.assertEqual(res["status"], "recommended")
        names = [p["restaurant"] for p in res["places"]]
        self.assertIn("Bún chả cá Dì Sen", names)
        self.assertIn("Xôi cá Dì Kết", names)
        self.assertNotIn("Flan Cô Điếc", names)
        self.assertNotIn("Kem dừa Mã Lai", names)
        self.assertNotIn("Bún chả cá Tam Giác", names)
        self.assertNotIn("Chè Liên (Hoàng Diệu)", names)
        self.assertIn("Mở ", res["reply"])

    def test_no_places_when_catalog_missing(self):
        res = _handle_nearby_chat([msg("user", "Tìm quán ăn quanh tôi 5 km")], self.user_loc)
        self.assertIsNotNone(res)
        self.assertEqual(res.get("places", []), [])

    def test_non_nearby_query_returns_none(self):
        res = handle_nearby_chat(
            [msg("user", "Tôi muốn ăn bún chả cá, 2 người 50k")],
            self.user_loc,
        )
        self.assertIsNone(res)


if __name__ == "__main__":
    unittest.main()
