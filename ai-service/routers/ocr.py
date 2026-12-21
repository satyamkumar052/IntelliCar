from fastapi import APIRouter, UploadFile, HTTPException
from services.ocr_service import ocr_service

router = APIRouter()


@router.post("/ocr")
def extract_document_info(file: UploadFile):
    contents = file.file.read(5_000_001)
    if len(contents) > 5_000_000:
        raise HTTPException(413, "Image exceeds 5 MB.")
    return ocr_service.extract_details(contents)
