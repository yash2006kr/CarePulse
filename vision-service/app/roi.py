import cv2
import numpy as np


def default_full_roi() -> list[dict[str, float]]:
    return [
        {"x": 0.05, "y": 0.08},
        {"x": 0.95, "y": 0.08},
        {"x": 0.95, "y": 0.95},
        {"x": 0.05, "y": 0.95},
    ]


def normalize_polygon(points: list[dict] | None) -> list[tuple[float, float]]:
    if not points or len(points) < 3:
        points = default_full_roi()
    cleaned: list[tuple[float, float]] = []
    for p in points:
        x = float(max(0.0, min(1.0, p.get("x", 0.0))))
        y = float(max(0.0, min(1.0, p.get("y", 0.0))))
        cleaned.append((x, y))
    return cleaned


def to_pixel_polygon(norm_poly: list[tuple[float, float]], width: int, height: int) -> np.ndarray:
    pts = [[int(round(x * width)), int(round(y * height))] for x, y in norm_poly]
    return np.array(pts, dtype=np.int32)


def is_point_in_roi(px: float, py: float, pixel_polygon: np.ndarray) -> bool:
    if len(pixel_polygon) < 3:
        return True
    return cv2.pointPolygonTest(pixel_polygon, (float(px), float(py)), False) >= 0


def draw_roi_overlay(frame: np.ndarray, pixel_polygon: np.ndarray) -> None:
    if len(pixel_polygon) < 3:
        return
    overlay = frame.copy()
    cv2.fillPoly(overlay, [pixel_polygon], (148, 136, 13))  # subtle teal fill (BGR)
    cv2.addWeighted(overlay, 0.10, frame, 0.90, 0, frame)
    cv2.polylines(frame, [pixel_polygon], isClosed=True, color=(136, 148, 13), thickness=2)
