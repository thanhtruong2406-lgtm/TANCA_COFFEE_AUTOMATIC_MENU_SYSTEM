"""Dịch vụ ML nội bộ: chỉ phân loại câu hỏi, không đọc database hoặc thực thi lệnh."""
from __future__ import annotations
from functools import lru_cache
from pathlib import Path

import joblib
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

HERE = Path(__file__).resolve().parent
MODEL_PATH = HERE / "models" / "intent_model.joblib"
app = FastAPI(title="TANCA Intent ML", docs_url=None, redoc_url=None)

class PredictRequest(BaseModel):
    message: str = Field(min_length=1, max_length=500)

@lru_cache(maxsize=1)
def load_model():
    if not MODEL_PATH.is_file():
        raise FileNotFoundError("Chưa có model: hãy chạy python ml/train.py")
    # Chỉ load file do chính nhóm huấn luyện và lưu; joblib không dành cho file không tin cậy.
    return joblib.load(MODEL_PATH)

@app.get("/health")
def health():
    try:
        load_model()
    except (FileNotFoundError, OSError):
        raise HTTPException(status_code=503, detail="Model chưa được huấn luyện")
    return {"ok": True, "model": "tanca-intent-v1"}

@app.post("/predict")
def predict(payload: PredictRequest):
    try:
        model = load_model()
    except (FileNotFoundError, OSError):
        raise HTTPException(status_code=503, detail="Model chưa được huấn luyện")

    message = payload.message.strip()
    if not message:
        raise HTTPException(status_code=422, detail="Câu hỏi trống")

    scores = model.predict_proba([message])[0]
    classes = model.named_steps["classifier"].classes_
    best_idx = int(scores.argmax())

    return {
        "intent": str(classes[best_idx]),
        "confidence": round(float(scores[best_idx]), 4),
        "model_version": "tanca-intent-v1",
    }
