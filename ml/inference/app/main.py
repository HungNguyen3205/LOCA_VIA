"""Phục vụ mô hình đã train trong ml/ (chỉ dùng khi tự host AI)."""
from fastapi import FastAPI
from pydantic import BaseModel

app = FastAPI(title="locavia-inference")


class ParseRequest(BaseModel):
    message: str


@app.get("/health")
def health() -> dict:
    return {"service": "inference-service", "status": "ok"}


@app.post("/parse")
def parse(req: ParseRequest) -> dict:
    # TODO: load model từ /models (ml/artifacts) và suy luận
    return {"intent": "unknown"}
