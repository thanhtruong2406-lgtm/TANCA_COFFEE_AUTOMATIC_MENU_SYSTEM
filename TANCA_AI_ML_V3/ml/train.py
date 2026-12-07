"""Huấn luyện ML nhận diện ý định khách hàng; không huấn luyện quyền truy cập."""
from __future__ import annotations

import csv
import json
from pathlib import Path

import joblib
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix, f1_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline

HERE = Path(__file__).resolve().parent
DATA = HERE / "data" / "intents.json"
MODEL_DIR = HERE / "models"
MODEL_PATH = MODEL_DIR / "intent_model.joblib"
REPORT_PATH = MODEL_DIR / "training_report.json"

def main():
    rows = json.loads(DATA.read_text(encoding="utf-8"))
    texts = [str(row["text"]).strip() for row in rows]
    labels = [str(row["intent"]).strip() for row in rows]
    if len(set(labels)) < 2 or not all(texts):
        raise ValueError("Dữ liệu huấn luyện không hợp lệ.")

    # Mỗi nhãn đều có ví dụ ở tập kiểm thử.
    train_x, test_x, train_y, test_y = train_test_split(
        texts, labels, test_size=0.25, random_state=42, stratify=labels
    )

    pipeline = Pipeline([
        ("tfidf", TfidfVectorizer(
            analyzer="char", ngram_range=(2, 5), min_df=1, sublinear_tf=True
        )),
        ("classifier", LogisticRegression(
            max_iter=2500, class_weight="balanced", random_state=42, C=10.0
        )),
    ])
    pipeline.fit(train_x, train_y)
    predicted = pipeline.predict(test_x)

    report = {
        "dataset_size": len(rows),
        "train_size": len(train_x),
        "test_size": len(test_x),
        "random_state": 42,
        "accuracy": float(accuracy_score(test_y, predicted)),
        "macro_f1": float(f1_score(test_y, predicted, average="macro", zero_division=0)),
        "weighted_f1": float(f1_score(test_y, predicted, average="weighted", zero_division=0)),
        "per_class": classification_report(
            test_y, predicted, output_dict=True, zero_division=0
        ),
        "notice": (
            "Đây là tập ví dụ demo nhỏ. Điểm trên tập giữ lại không đại diện "
            "cho hiệu quả với khách thật. Cần bổ sung dữ liệu thật được phép sử dụng "
            "và tập kiểm thử độc lập trước khi triển khai."
        ),
    }

    MODEL_DIR.mkdir(exist_ok=True, parents=True)
    joblib.dump(pipeline, MODEL_PATH)
    REPORT_PATH.write_text(
        json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8"
    )

    class_names = sorted(set(labels))
    matrix = confusion_matrix(test_y, predicted, labels=class_names)
    with (MODEL_DIR / "confusion_matrix.csv").open(
        "w", encoding="utf-8-sig", newline=""
    ) as file:
        writer = csv.writer(file)
        writer.writerow(["actual/predicted", *class_names])
        for label, row in zip(class_names, matrix):
            writer.writerow([label, *map(int, row)])

    print(f"Đã lưu model: {MODEL_PATH}")
    print(f"Số mẫu: {len(rows)} | Train: {len(train_x)} | Test: {len(test_x)}")
    print(f"Accuracy: {report['accuracy']:.3f} | Macro F1: {report['macro_f1']:.3f}")
    print(f"Báo cáo: {REPORT_PATH}")
    print("LƯU Ý: kết quả chỉ là baseline, chưa kiểm thử bằng dữ liệu khách thực tế.")

if __name__ == "__main__":
    main()
