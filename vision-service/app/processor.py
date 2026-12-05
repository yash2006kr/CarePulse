import asyncio
import base64
import os
import threading
import time
from dataclasses import dataclass, field
import cv2
import httpx
import numpy as np

from .detector import PersonDetector
from .roi import draw_roi_overlay, is_point_in_roi, normalize_polygon, to_pixel_polygon
from .tracker import CentroidTracker


def resize_for_inference(frame: np.ndarray, max_width: int = 640) -> np.ndarray:
    h, w = frame.shape[:2]
    if w <= max_width or w == 0:
        return frame
    scale = max_width / float(w)
    return cv2.resize(frame, (max_width, max(1, int(round(h * scale)))))


def annotate_frame(
    frame: np.ndarray,
    tracked: list[dict],
    pixel_poly: np.ndarray,
    *,
    camera_name: str,
    zone_name: str,
    in_roi_count: int,
    show_boxes: bool = True,
    show_labels: bool = True,
) -> np.ndarray:
    canvas = frame.copy()
    draw_roi_overlay(canvas, pixel_poly)

    for obj in tracked:
        x1, y1, x2, y2 = obj["box"]
        inside = obj["inside_roi"]
        color = (136, 148, 13) if inside else (148, 163, 184)  # teal inside ROI, slate outside

        if show_boxes:
            cv2.rectangle(canvas, (x1, y1), (x2, y2), color, 2)
        if show_labels:
            tag = f"#{obj['track_id']} {int(obj['confidence'] * 100)}%"
            if not inside:
                tag += " (out)"
            (tw, th), _ = cv2.getTextSize(tag, cv2.FONT_HERSHEY_SIMPLEX, 0.48, 1)
            cv2.rectangle(canvas, (x1, max(0, y1 - th - 8)), (x1 + tw + 8, y1), color, -1)
            cv2.putText(
                canvas,
                tag,
                (x1 + 4, max(12, y1 - 5)),
                cv2.FONT_HERSHEY_SIMPLEX,
                0.48,
                (255, 255, 255),
                1,
                cv2.LINE_AA,
            )

    # Subtle status HUD bar at top-left (no biometric details)
    hud = f"{camera_name} | {zone_name} | In Zone: {in_roi_count}"
    (hw, hh), _ = cv2.getTextSize(hud, cv2.FONT_HERSHEY_SIMPLEX, 0.52, 1)
    cv2.rectangle(canvas, (8, 8), (18 + hw, 20 + hh), (15, 23, 42), -1)
    cv2.putText(
        canvas,
        hud,
        (13, 15 + hh),
        cv2.FONT_HERSHEY_SIMPLEX,
        0.52,
        (248, 250, 252),
        1,
        cv2.LINE_AA,
    )
    return canvas


@dataclass
class SessionState:
    camera_id: str
    camera_name: str
    zone_id: str
    zone_name: str
    source_type: str  # 'demo_video' | 'webcam'
    roi_points: list[tuple[float, float]]
    frame_stride: int = 4
    show_boxes: bool = True
    show_labels: bool = True
    running: bool = True
    status: str = "starting"
    error: str | None = None
    people_count: int = 0
    total_detected: int = 0
    frames_processed: int = 0
    last_updated_at: float = field(default_factory=time.time)
    temp_file_path: str | None = None
    latest_jpeg: bytes | None = None
    tracker: CentroidTracker = field(default_factory=CentroidTracker)
    stop_event: threading.Event = field(default_factory=threading.Event)
    thread: threading.Thread | None = None


class CrowdVisionManager:
    def __init__(self):
        self.detector = PersonDetector()
        self.sessions: dict[str, SessionState] = {}
        self._lock = threading.Lock()
        self.webhook_url = os.environ.get(
            "CAREPULSE_BACKEND_WEBHOOK",
            "http://127.0.0.1:5000/api/crowd/internal/detection-update",
        )

    def _notify_backend(self, session: SessionState):
        payload = {
            "cameraId": session.camera_id,
            "zoneId": session.zone_id,
            "peopleCount": session.people_count,
            "totalDetected": session.total_detected,
            "sourceType": session.source_type,
            "simulated": False,
            "framesProcessed": session.frames_processed,
            "status": session.status,
            "error": session.error,
        }
        try:
            with httpx.Client(timeout=2.0) as client:
                client.post(self.webhook_url, json=payload)
        except Exception:
            # Vision service stays independent even if Express is momentarily unavailable
            pass

    def process_frame_ndarray(
        self,
        frame_bgr: np.ndarray,
        tracker: CentroidTracker,
        roi_norm: list[tuple[float, float]],
        *,
        camera_name: str,
        zone_name: str,
        show_boxes: bool = True,
        show_labels: bool = True,
    ) -> tuple[int, int, np.ndarray, list[dict]]:
        resized = resize_for_inference(frame_bgr, max_width=640)
        h, w = resized.shape[:2]
        pixel_poly = to_pixel_polygon(roi_norm, w, h)

        detections = self.detector.detect_people(resized)
        tracked = tracker.update(detections)

        in_roi_count = 0
        for obj in tracked:
            ax, ay = obj["anchor"]
            cx, cy = obj["centroid"]
            inside = is_point_in_roi(ax, ay, pixel_poly) or is_point_in_roi(cx, cy, pixel_poly)
            obj["inside_roi"] = inside
            if inside:
                in_roi_count += 1

        annotated = annotate_frame(
            resized,
            tracked,
            pixel_poly,
            camera_name=camera_name,
            zone_name=zone_name,
            in_roi_count=in_roi_count,
            show_boxes=show_boxes,
            show_labels=show_labels,
        )
        return in_roi_count, len(tracked), annotated, tracked

    def analyze_single_frame(
        self,
        *,
        camera_id: str,
        camera_name: str,
        zone_id: str,
        zone_name: str,
        image_bytes: bytes,
        roi_points: list[dict] | None = None,
        show_boxes: bool = True,
        show_labels: bool = True,
    ) -> dict:
        arr = np.frombuffer(image_bytes, dtype=np.uint8)
        frame = cv2.imdecode(arr, cv2.IMREAD_COLOR)
        if frame is None:
            raise ValueError("Invalid image frame supplied.")

        with self._lock:
            session = self.sessions.get(camera_id)
            if session is None:
                session = SessionState(
                    camera_id=camera_id,
                    camera_name=camera_name,
                    zone_id=zone_id,
                    zone_name=zone_name,
                    source_type="webcam",
                    roi_points=normalize_polygon(roi_points),
                    show_boxes=show_boxes,
                    show_labels=show_labels,
                )
                self.sessions[camera_id] = session
            else:
                session.camera_name = camera_name
                session.zone_id = zone_id
                session.zone_name = zone_name
                if roi_points:
                    session.roi_points = normalize_polygon(roi_points)
                session.show_boxes = show_boxes
                session.show_labels = show_labels

        in_roi, total_det, annotated, tracked = self.process_frame_ndarray(
            frame,
            session.tracker,
            session.roi_points,
            camera_name=camera_name,
            zone_name=zone_name,
            show_boxes=show_boxes,
            show_labels=show_labels,
        )

        ok, jpg = cv2.imencode(".jpg", annotated, [int(cv2.IMWRITE_JPEG_QUALITY), 80])
        session.people_count = in_roi
        session.total_detected = total_det
        session.frames_processed += 1
        session.status = "processing"
        session.running = True
        session.last_updated_at = time.time()
        if ok:
            session.latest_jpeg = jpg.tobytes()

        self._notify_backend(session)

        return {
            "cameraId": camera_id,
            "zoneId": zone_id,
            "peopleCount": in_roi,
            "totalDetected": total_det,
            "framesProcessed": session.frames_processed,
            "modelBackend": self.detector.backend,
            "tracked": tracked,
            "annotatedImageBase64": (
                "data:image/jpeg;base64," + base64.b64encode(session.latest_jpeg).decode("ascii")
                if session.latest_jpeg
                else None
            ),
        }

    def start_capture_session(
        self,
        *,
        camera_id: str,
        camera_name: str,
        zone_id: str,
        zone_name: str,
        source_type: str,
        video_path: str | None = None,
        webcam_index: int = 0,
        roi_points: list[dict] | None = None,
        frame_stride: int = 4,
        show_boxes: bool = True,
        show_labels: bool = True,
    ) -> dict:
        with self._lock:
            existing = self.sessions.get(camera_id)
            if existing and existing.running and existing.thread and existing.thread.is_alive():
                raise ValueError(f"Processing session already active for camera {camera_id}.")

            session = SessionState(
                camera_id=camera_id,
                camera_name=camera_name,
                zone_id=zone_id,
                zone_name=zone_name,
                source_type=source_type,
                roi_points=normalize_polygon(roi_points),
                frame_stride=max(1, frame_stride),
                show_boxes=show_boxes,
                show_labels=show_labels,
                temp_file_path=video_path,
                status="processing",
            )
            self.sessions[camera_id] = session

        # Validate capture opens before returning 200 so bad files / missing webcam fail fast
        target = video_path if source_type == "demo_video" else webcam_index
        cap = cv2.VideoCapture(target)
        if not cap.isOpened():
            cap.release()
            self._cleanup_temp(video_path)
            with self._lock:
                session.running = False
                session.status = "error"
                session.error = (
                    "Unable to open uploaded video file."
                    if source_type == "demo_video"
                    else f"Local webcam device {webcam_index} is unavailable or busy."
                )
            raise ValueError(session.error)

        thread = threading.Thread(
            target=self._run_capture_loop,
            args=(session, cap),
            daemon=True,
        )
        session.thread = thread
        thread.start()

        return {
            "ok": True,
            "cameraId": camera_id,
            "zoneId": zone_id,
            "sourceType": source_type,
            "status": "processing",
            "modelBackend": self.detector.backend,
        }

    def _cleanup_temp(self, path: str | None):
        if path and os.path.exists(path):
            try:
                os.remove(path)
            except OSError:
                pass

    def _run_capture_loop(self, session: SessionState, cap: cv2.VideoCapture):
        frame_idx = 0
        last_notify = 0.0
        try:
            fps = cap.get(cv2.CAP_PROP_FPS) or 24.0
            if fps <= 1 or fps > 60:
                fps = 24.0
            sleep_per_sampled = max(0.05, min(0.35, session.frame_stride / fps))

            while not session.stop_event.is_set():
                ret, frame = cap.read()
                if not ret:
                    if session.source_type == "demo_video":
                        # Loop recorded demo video cleanly until administrator clicks Stop
                        cap.set(cv2.CAP_PROP_POS_FRAMES, 0)
                        ret, frame = cap.read()
                        if not ret:
                            session.status = "error"
                            session.error = "Video stream ended unexpectedly."
                            break
                    else:
                        session.status = "error"
                        session.error = "Webcam disconnected during processing."
                        break

                frame_idx += 1
                if frame_idx % session.frame_stride != 0 and session.frames_processed > 0:
                    continue

                in_roi, total_det, annotated, _tracked = self.process_frame_ndarray(
                    frame,
                    session.tracker,
                    session.roi_points,
                    camera_name=session.camera_name,
                    zone_name=session.zone_name,
                    show_boxes=session.show_boxes,
                    show_labels=session.show_labels,
                )

                ok, jpg = cv2.imencode(".jpg", annotated, [int(cv2.IMWRITE_JPEG_QUALITY), 78])
                session.people_count = in_roi
                session.total_detected = total_det
                session.frames_processed += 1
                session.last_updated_at = time.time()
                if ok:
                    session.latest_jpeg = jpg.tobytes()

                now = time.time()
                if now - last_notify >= 1.0:
                    self._notify_backend(session)
                    last_notify = now

                time.sleep(sleep_per_sampled)
        except Exception as err:
            session.status = "error"
            session.error = str(err)
        finally:
            cap.release()
            session.running = False
            if session.status == "processing":
                session.status = "stopped"
            self._notify_backend(session)
            self._cleanup_temp(session.temp_file_path)

    def stop_session(self, camera_id: str) -> dict:
        with self._lock:
            session = self.sessions.get(camera_id)
        if not session:
            return {"ok": True, "cameraId": camera_id, "status": "stopped"}

        session.stop_event.set()
        if session.thread and session.thread.is_alive():
            session.thread.join(timeout=2.0)
        session.running = False
        session.status = "stopped"
        self._cleanup_temp(session.temp_file_path)
        self._notify_backend(session)
        return {"ok": True, "cameraId": camera_id, "status": "stopped"}

    def update_overlay_options(
        self,
        camera_id: str,
        *,
        show_boxes: bool | None = None,
        show_labels: bool | None = None,
        roi_points: list[dict] | None = None,
    ) -> bool:
        session = self.sessions.get(camera_id)
        if not session:
            return False
        if show_boxes is not None:
            session.show_boxes = show_boxes
        if show_labels is not None:
            session.show_labels = show_labels
        if roi_points is not None:
            session.roi_points = normalize_polygon(roi_points)
        return True

    def get_status(self, camera_id: str | None = None) -> dict:
        if camera_id:
            s = self.sessions.get(camera_id)
            if not s:
                return {"cameraId": camera_id, "running": False, "status": "idle"}
            return {
                "cameraId": s.camera_id,
                "zoneId": s.zone_id,
                "sourceType": s.source_type,
                "running": s.running,
                "status": s.status,
                "error": s.error,
                "peopleCount": s.people_count,
                "totalDetected": s.total_detected,
                "framesProcessed": s.frames_processed,
                "lastUpdatedAt": s.last_updated_at,
                "modelBackend": self.detector.backend,
            }

        return {
            "modelBackend": self.detector.backend,
            "sessions": {
                cid: {
                    "cameraId": s.camera_id,
                    "zoneId": s.zone_id,
                    "sourceType": s.source_type,
                    "running": s.running,
                    "status": s.status,
                    "error": s.error,
                    "peopleCount": s.people_count,
                    "totalDetected": s.total_detected,
                    "framesProcessed": s.frames_processed,
                }
                for cid, s in self.sessions.items()
            },
        }

    async def mjpeg_generator(self, camera_id: str):
        while True:
            session = self.sessions.get(camera_id)
            if session and session.latest_jpeg:
                yield (
                    b"--frame\r\n"
                    b"Content-Type: image/jpeg\r\n\r\n" + session.latest_jpeg + b"\r\n"
                )
            if not session or (not session.running and session.status in ("stopped", "error")):
                break
            await asyncio.sleep(0.18)


vision_manager = CrowdVisionManager()
