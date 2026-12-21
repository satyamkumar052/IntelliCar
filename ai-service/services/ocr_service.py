from datetime import datetime
from io import BytesIO
import re

from fastapi import HTTPException
from PIL import Image
import pytesseract


def parse_text(text):
    def date_after(label):
        match = re.search(
            rf"\b(?:{label})\b[\s:.-]*(\d{{1,2}}[/-]\d{{1,2}}[/-]\d{{4}})\b",
            text, re.IGNORECASE,
        )
        if match:
            try:
                return datetime.strptime(match[1].replace("-", "/"), "%d/%m/%Y").date().isoformat()
            except ValueError:
                pass
        return None

    labels = {
        "Insurance": r"insurance|policy",
        "PUC": r"pollution|puc",
        "License": r"licen[cs]e|driving",
        "RoadTax": r"road tax",
        "RC": r"registration|rc",
    }
    kind = next((name for name, label in labels.items()
                 if re.search(rf"\b(?:{label})\b", text, re.IGNORECASE)), "Other")
    return {
        "docType": kind,
        "issueDate": date_after("issue date|date of issue|issued on|valid from"),
        "expiryDate": date_after("expiry(?: date)?|date of expiry|expires(?: on)?|valid (?:until|upto|up to|to|till)"),
        "rawText": text[:500],
    }


class OCRService:
    def extract_details(self, image_bytes):
        try:
            with Image.open(BytesIO(image_bytes), formats=["PNG", "JPEG"]) as image:
                if image.width * image.height > 20_000_000:
                    raise HTTPException(413, "Image dimensions too large.")
                return parse_text(pytesseract.image_to_string(image, timeout=8))
        except (pytesseract.TesseractNotFoundError, RuntimeError):
            raise HTTPException(503, "Text extraction unavailable.")
        except (OSError, ValueError, Image.DecompressionBombError):
            raise HTTPException(422, "Unreadable image.")


ocr_service = OCRService()
