import json
import os
import tempfile
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

from .processor import vision_manager

app = FastAPI(title="CarePulse Crowd Vision Service", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health():
    return {
        "ok": True,
        "service": "CarePulse OpenCV Crowd Detection",
        "modelBackend": vision_manager.detector.backend,
        "privacy": "Person class only; temporary tracking IDs; no facial recognition or biometric storage.",
    }


@app.post("/processing/start-video")
async def start_video(
    file: UploadFile = File(...),
    camera_id: str = Form(...),
    camera_name: str = Form("Hospital Camera"),
    zone_id: str = Form(...),
    zone_name: str = Form("Hospital Zone"),
    roi_json: str = Form("[]"),
    frame_stride: int = Form(4),
    show_boxes: bool = Form(True),
    show_labels: bool = Form(True),
):
    ext = os.path.splitext(file.filename or "upload.mp4")[1].lower()
    if ext not in (".mp4", ".avi", ".mov", ".mkv", ".webm"):
        raise HTTPException(400, "Unsupported video format. Upload .mp4, .avi, .mov, .mkv, or .webm.")

    try:
        roi_points = json.loads(roi_json) if roi_json else []
    except json.JSONDecodeError:
        raise HTTPException(400, "Invalid roi_json payload.")

    fd, temp_path = tempfile.mkstemp(prefix="carepulse_cv_", suffix=ext)
    try:
        with os.fdopen(fd, "wb") as out:
            content = await file.read()
            if not content:
                raise HTTPException(400, "Uploaded video file is empty.")
            out.write(content)
    except HTTPException:
        if os.path.exists(temp_path):
            os.remove(temp_path)
        raise

    try:
        return vision_manager.start_capture_session(
            camera_id=camera_id,
            camera_name=camera_name,
            zone_id=zone_id,
            zone_name=zone_name,
            source_type="demo_video",
            video_path=temp_path,
            roi_points=roi_points,
            frame_stride=frame_stride,
            show_boxes=show_boxes,
            show_labels=show_labels,
        )
    except ValueError as err:
        raise HTTPException(400, str(err))


class WebcamStartRequest(BaseModel):
    camera_id: str
    camera_name: str = "Local Webcam"
    zone_id: str
    zone_name: str = "Hospital Zone"
    webcam_index: int = 0
    roi_points: list[dict] = []
    frame_stride: int = 3
    show_boxes: bool = True
    show_labels: bool = True


@app.post("/processing/start-webcam")
def start_webcam(req: WebcamStartRequest):
    try:
        return vision_manager.start_capture_session(
            camera_id=req.camera_id,
            camera_name=req.camera_name,
            zone_id=req.zone_id,
            zone_name=req.zone_name,
            source_type="webcam",
            webcam_index=req.webcam_index,
            roi_points=req.roi_points,
            frame_stride=req.frame_stride,
            show_boxes=req.show_boxes,
            show_labels=req.show_labels,
        )
    except ValueError as err:
        raise HTTPException(400, str(err))


@app.post("/processing/analyze-frame")
async def analyze_frame(
    frame: UploadFile = File(...),
    camera_id: str = Form(...),
    camera_name: str = Form("Browser Webcam"),
    zone_id: str = Form(...),
    zone_name: str = Form("Hospital Zone"),
    roi_json: str = Form("[]"),
    show_boxes: bool = Form(True),
    show_labels: bool = Form(True),
):
    try:
        roi_points = json.loads(roi_json) if roi_json else []
    except json.JSONDecodeError:
        raise HTTPException(400, "Invalid roi_json payload.")

    image_bytes = await frame.read()
    try:
        return vision_manager.analyze_single_frame(
            camera_id=camera_id,
            camera_name=camera_name,
            zone_id=zone_id,
            zone_name=zone_name,
            image_bytes=image_bytes,
            roi_points=roi_points,
            show_boxes=show_boxes,
            show_labels=show_labels,
        )
    except ValueError as err:
        raise HTTPException(400, str(err))


class StopRequest(BaseModel):
    camera_id: str


@app.post("/processing/stop")
def stop_processing(req: StopRequest):
    return vision_manager.stop_session(req.camera_id)


class OverlayUpdateRequest(BaseModel):
    camera_id: str
    show_boxes: bool | None = None
    show_labels: bool | None = None
    roi_points: list[dict] | None = None


@app.post("/processing/options")
def update_options(req: OverlayUpdateRequest):
    ok = vision_manager.update_overlay_options(
        req.camera_id,
        show_boxes=req.show_boxes,
        show_labels=req.show_labels,
        roi_points=req.roi_points,
    )
    return {"ok": ok}


@app.get("/processing/status")
def processing_status(camera_id: str | None = None):
    return vision_manager.get_status(camera_id)


@app.get("/processing/stream/{camera_id}")
def stream_mjpeg(camera_id: str):
    return StreamingResponse(
        vision_manager.mjpeg_generator(camera_id),
        media_type="multipart/x-mixed-replace; boundary=frame",
    )
