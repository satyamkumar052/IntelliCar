from fastapi import FastAPI, Response
from routers import chatbot, ocr, recommend

app = FastAPI(title="IntelliCar AI Microservice", version="1.0.0")
app.include_router(recommend.router, prefix="/api", tags=["Recommendations"])
app.include_router(ocr.router, prefix="/api", tags=["OCR"])
app.include_router(chatbot.router, prefix="/api", tags=["Chatbot"])


@app.get("/", include_in_schema=False)
def root():
    return {"message": "IntelliCar AI Service. See /docs for API documentation."}


@app.get("/api/health")
def health_check(response: Response):
    ready = recommend.engine.model is not None
    if not ready:
        response.status_code = 503
    return {"status": "healthy" if ready else "model unavailable", "service": "IntelliCar AI"}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="127.0.0.1", port=8000)
