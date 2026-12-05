import threading
import cv2
import numpy as np

# Pretrained COCO person detector using torchvision SSDLite320 MobileNetV3-Large (BSD-3-Clause)
# with OpenCV HOGDescriptor (Apache-2.0) fallback. Strictly class 'person' only — no biometrics.
COCO_PERSON_CLASS_ID = 1


def _nms_boxes(boxes: list[tuple[int, int, int, int, float]], iou_thresh: float = 0.45):
    if not boxes:
        return []
    rects = [[x1, y1, x2 - x1, y2 - y1] for (x1, y1, x2, y2, _) in boxes]
    scores = [float(c) for (_, _, _, _, c) in boxes]
    indices = cv2.dnn.NMSBoxes(rects, scores, score_threshold=0.0, nms_threshold=iou_thresh)
    if len(indices) == 0:
        return []
    flat = indices.flatten() if hasattr(indices, "flatten") else [int(i) for i in indices]
    return [boxes[int(i)] for i in flat]


class PersonDetector:
    def __init__(self, confidence_threshold: float = 0.30):
        self.confidence_threshold = confidence_threshold
        self.backend = "uninitialized"
        self._lock = threading.Lock()
        self._torch = None
        self._model = None
        self._hog = None
        self._load_model()

    def _load_model(self):
        try:
            import torch
            from torchvision.models.detection import (
                SSDLite320_MobileNet_V3_Large_Weights,
                ssdlite320_mobilenet_v3_large,
            )

            self._torch = torch
            self._model = ssdlite320_mobilenet_v3_large(
                weights=SSDLite320_MobileNet_V3_Large_Weights.DEFAULT
            )
            self._model.eval()
            self.backend = "torchvision-ssdlite320-mobilenetv3 (BSD-3-Clause)"
            return
        except Exception:
            pass

        # Fallback to OpenCV default HOG pedestrian detector (Apache-2.0, zero external weights)
        hog_cls = getattr(cv2, "HOGDescriptor", None) or getattr(
            getattr(cv2, "objdetect", None), "HOGDescriptor", None
        )
        default_people = getattr(cv2, "HOGDescriptor_getDefaultPeopleDetector", None)
        if hog_cls is not None and default_people is not None:
            hog = hog_cls()
            hog.setSVMDetector(default_people())
            self._hog = hog
            self.backend = "opencv-hog-people-detector (Apache-2.0)"
        else:
            self._hog = None
            self.backend = "opencv-motion-fallback (Apache-2.0)"

    def detect_people(self, frame_bgr: np.ndarray) -> list[tuple[int, int, int, int, float]]:
        """Detect only 'person' bounding boxes in BGR image: [(x1, y1, x2, y2, conf)]."""
        h, w = frame_bgr.shape[:2]
        if h == 0 or w == 0:
            return []

        if self._model is not None and self._torch is not None:
            rgb = cv2.cvtColor(frame_bgr, cv2.COLOR_BGR2RGB)
            tensor = self._torch.from_numpy(rgb).permute(2, 0, 1).float() / 255.0
            with self._lock:
                with self._torch.no_grad():
                    preds = self._model([tensor])[0]

            boxes_t = preds["boxes"].cpu().numpy()
            labels_t = preds["labels"].cpu().numpy()
            scores_t = preds["scores"].cpu().numpy()

            results: list[tuple[int, int, int, int, float]] = []
            for box, label, score in zip(boxes_t, labels_t, scores_t):
                if int(label) != COCO_PERSON_CLASS_ID:
                    continue
                if float(score) < self.confidence_threshold:
                    continue
                x1, y1, x2, y2 = [int(round(v)) for v in box]
                x1 = max(0, min(w - 1, x1))
                y1 = max(0, min(h - 1, y1))
                x2 = max(0, min(w - 1, x2))
                y2 = max(0, min(h - 1, y2))
                if (x2 - x1) < 12 or (y2 - y1) < 20:
                    continue
                results.append((x1, y1, x2, y2, float(score)))
            return _nms_boxes(results)

        # HOG fallback
        if self._hog is None:
            return []
        rects, weights = self._hog.detectMultiScale(
            frame_bgr, winStride=(8, 8), padding=(8, 8), scale=1.05
        )
        results = []
        for (x, y, bw, bh), weight in zip(rects, weights):
            conf = float(min(0.99, max(0.35, float(weight))))
            results.append((int(x), int(y), int(x + bw), int(y + bh), conf))
        return _nms_boxes(results)
