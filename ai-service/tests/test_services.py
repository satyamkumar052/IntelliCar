import unittest
import json
from pathlib import Path
from unittest.mock import patch
from io import BytesIO

from fastapi import HTTPException
from PIL import Image
from pydantic import ValidationError

from routers.recommend import RecommendRequest, get_recommendations
from services.ocr_service import parse_text, ocr_service
from services.nlp_chatbot import chatbot_service
from services.recommendation_engine import engine


class ServiceTests(unittest.TestCase):
    def test_browser_catalog_matches_trained_catalog(self):
        web = Path(__file__).resolve().parents[2] / "frontend" / "src"
        if not web.exists():
            self.skipTest("Standalone AI service")
        catalog = json.loads((web / "carCatalog.json").read_text(encoding="utf-8"))
        self.assertEqual(catalog, engine.metadata.to_dict("records"))

    def test_real_catalog_and_ordering(self):
        request = RecommendRequest(purpose="Family", budget_range="Medium", fuel_type="Petrol", seatingCapacity=5)
        results = get_recommendations(request)["recommendations"]
        self.assertEqual(len(results), 5)
        self.assertEqual(results[0]["confidence_score"], 100)
        self.assertIn(results[0]["brand"], {"Tata", "Honda", "Hyundai", "MG"})
        scores = [result["confidence_score"] for result in results]
        self.assertEqual(scores, sorted(scores, reverse=True))
        self.assertEqual(len(set(r["car_name"] for r in results)), len(results))

    def test_imperfect_matches_report_actual_car_details(self):
        req = RecommendRequest(purpose="City", budget_range="Low", fuel_type="Electric", seatingCapacity=9)
        result = get_recommendations(req)["recommendations"][0]
        self.assertLess(result["confidence_score"], 100)
        self.assertNotEqual(result["seating"], 9)
        self.assertIn(result["fuel_type"], result["reasoning"])

    def test_bad_request(self):
        with self.assertRaises(ValidationError):
            RecommendRequest(purpose="City", budget_range="Low", fuel_type="Petrol", seatingCapacity=0)

    def test_ocr_normalizes_only_labelled_dates(self):
        text = "Registration no. x\nInsurance\nIssue Date: 12/03/2026\nValid till 31-01-2027"
        self.assertEqual(parse_text(text)["expiryDate"], "2027-01-31")
        self.assertEqual(parse_text(text)["docType"], "Insurance")
        self.assertEqual(parse_text(text)["issueDate"], "2026-03-12")
        self.assertIsNone(parse_text("Printed 10-01-2027")["expiryDate"])
        self.assertIsNone(parse_text("Expiry Date: 31/02/2027")["expiryDate"])

    def test_image_decode_and_scan(self):
        content = BytesIO()
        Image.new("RGB", (40, 40)).save(content, format="PNG")
        with patch("pytesseract.image_to_string", return_value="Expiry date 1/2/2030"):
            self.assertEqual(ocr_service.extract_details(content.getvalue())["expiryDate"], "2030-02-01")
        with self.assertRaises(HTTPException):
            ocr_service.extract_details(b"not an image")

    def test_chat_guidance(self):
        self.assertIn("Remind me", chatbot_service.process_message("renew insurance"))
        self.assertIn("Locator", chatbot_service.process_message("service center"))
