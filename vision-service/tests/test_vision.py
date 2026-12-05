import os
import sys
import tempfile
import cv2
import numpy as np
from fastapi.testclient import TestClient

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.main import app
from app.roi import is_point_in_roi, normalize_polygon, to_pixel_polygon
from app.tracker import CentroidTracker
from scripts.generate_sample_video import generate_sample_video


def test_centroid_tracker_prevents_double_counting():
    tracker = CentroidTracker(max_disappeared=3, max_distance=60.0)
    # Frame 1: two people
    res1 = tracker.update([(100, 100, 150, 220, 0.9), (300, 100, 350, 220, 0.85)])
    assert len(res1) == 2
    ids1 = {r["track_id"] for r in res1}

    # Frame 2: same two people moved slightly -> must preserve same track IDs (no duplicate count)
    res2 = tracker.update([(108, 102, 158, 222, 0.91), (306, 101, 356, 221, 0.88)])
    assert len(res2) == 2
    ids2 = {r["track_id"] for r in res2}
    assert ids1 == ids2


def test_roi_polygon_filters_outside_people():
    poly = normalize_polygon(
        [
            {"x": 0.0, "y": 0.0},
            {"x": 0.5, "y": 0.0},
            {"x": 0.5, "y": 1.0},
            {"x": 0.0, "y": 1.0},
        ]
    )
    px_poly = to_pixel_polygon(poly, 640, 360)
    assert is_point_in_roi(160, 200, px_poly) is True
    assert is_point_in_roi(520, 200, px_poly) is False


def test_fastapi_health_and_video_upload_processing():
    client = TestClient(app)
    health = client.get("/health")
    assert health.status_code == 200
    assert health.json()["ok"] is True

    # Generate temporary synthetic test video
    with tempfile.NamedTemporaryFile(suffix=".mp4", delete=False) as tmp:
        video_path = tmp.name

    try:
        generate_sample_video(video_path, frames=30)
        with open(video_path, "rb") as fh:
            res = client.post(
                "/processing/start-video",
                data={
                    "camera_id": "cam-test-1",
                    "camera_name": "Test Camera",
                    "zone_id": "zone-pharmacy",
                    "zone_name": "Pharmacy Queue",
                    "roi_json": "[]",
                    "frame_stride": "2",
                    "show_boxes": "true",
                    "show_labels": "true",
                },
                files={"file": ("test_queue.mp4", fh, "video/mp4")},
            )
        assert res.status_code == 200
        assert res.json()["status"] == "processing"

        # Wait briefly for a frame to be processed
        import time
        time.sleep(1.2)
        status = client.get("/processing/status", params={"camera_id": "cam-test-1"})
        assert status.status_code == 200
        assert status.json()["framesProcessed"] >= 1

        # Analyze a single synthetic frame directly
        img = np.full((360, 640, 3), 230, dtype=np.uint8)
        ok, buf = cv2.imencode(".jpg", img)
        assert ok
        frame_res = client.post(
            "/processing/analyze-frame",
            data={
                "camera_id": "cam-test-frame",
                "camera_name": "Webcam Frame",
                "zone_id": "zone-opd",
                "zone_name": "OPD Waiting",
            },
            files={"frame": ("frame.jpg", buf.tobytes(), "image/jpeg")},
        )
        assert frame_res.status_code == 200
        assert "peopleCount" in frame_res.json()

        # Stop cleanly
        stop = client.post("/processing/stop", json={"camera_id": "cam-test-1"})
        assert stop.status_code == 200
        assert stop.json()["status"] == "stopped"
    finally:
        if os.path.exists(video_path):
            os.remove(video_path)
