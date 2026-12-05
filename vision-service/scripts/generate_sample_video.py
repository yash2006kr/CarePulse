"""Generate a synthetic hospital waiting-room CCTV test clip (.mp4) with moving human silhouettes.

Usage:
    python scripts/generate_sample_video.py
"""
import os
import cv2
import numpy as np


def draw_person(frame: np.ndarray, cx: int, cy: int, scale: float = 1.0, shirt=(140, 90, 50)):
    # Head
    cv2.circle(frame, (cx, cy - int(46 * scale)), int(10 * scale), (190, 175, 165), -1)
    # Torso
    cv2.rectangle(
        frame,
        (cx - int(15 * scale), cy - int(34 * scale)),
        (cx + int(15 * scale), cy + int(8 * scale)),
        shirt,
        -1,
    )
    # Legs
    cv2.rectangle(
        frame,
        (cx - int(12 * scale), cy + int(8 * scale)),
        (cx - int(2 * scale), cy + int(42 * scale)),
        (55, 60, 70),
        -1,
    )
    cv2.rectangle(
        frame,
        (cx + int(2 * scale), cy + int(8 * scale)),
        (cx + int(12 * scale), cy + int(42 * scale)),
        (55, 60, 70),
        -1,
    )


def generate_sample_video(output_path: str, frames: int = 90):
    w, h = 640, 360
    fourcc = cv2.VideoWriter_fourcc(*"mp4v")
    writer = cv2.VideoWriter(output_path, fourcc, 15.0, (w, h))

    actors = [
        {"x": 140, "y": 210, "vx": 2, "shirt": (160, 100, 40)},
        {"x": 260, "y": 230, "vx": 1, "shirt": (40, 130, 110)},
        {"x": 380, "y": 215, "vx": -1, "shirt": (70, 90, 170)},
        {"x": 490, "y": 240, "vx": -2, "shirt": (110, 70, 140)},
        {"x": 200, "y": 250, "vx": 1, "shirt": (80, 140, 60)},
    ]

    for i in range(frames):
        bg = np.full((h, w, 3), 235, dtype=np.uint8)
        # Floor tiles & hospital counter background
        cv2.rectangle(bg, (0, 130), (w, h), (215, 222, 228), -1)
        cv2.rectangle(bg, (40, 65), (600, 130), (195, 205, 215), -1)
        cv2.putText(
            bg,
            "DEMO HOSPITAL CORRIDOR / PHARMACY QUEUE",
            (60, 105),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.55,
            (40, 55, 70),
            1,
        )

        # Introduce increasing crowd in second half
        active_actors = actors[:3] if i < 35 else actors
        for a in active_actors:
            px = int((a["x"] + i * a["vx"]) % (w - 100) + 50)
            draw_person(bg, px, a["y"], scale=1.05, shirt=a["shirt"])

        writer.write(bg)

    writer.release()


if __name__ == "__main__":
    out_dir = os.path.join(os.path.dirname(__file__), "..", "samples")
    os.makedirs(out_dir, exist_ok=True)
    out_file = os.path.abspath(os.path.join(out_dir, "hospital_queue_demo.mp4"))
    generate_sample_video(out_file)
    print("Generated sample video:", out_file)
