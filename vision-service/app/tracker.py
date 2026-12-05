from collections import OrderedDict
import math


class CentroidTracker:
    """Temporary frame-to-frame centroid tracker to avoid double-counting people across frames.

    Uses ephemeral integer IDs only; no biometrics or identity persistence.
    """

    def __init__(self, max_disappeared: int = 8, max_distance: float = 90.0):
        self.next_object_id = 1
        self.objects: OrderedDict[int, tuple[float, float]] = OrderedDict()
        self.boxes: dict[int, tuple[int, int, int, int, float]] = {}
        self.disappeared: dict[int, int] = {}
        self.max_disappeared = max_disappeared
        self.max_distance = max_distance

    def reset(self):
        self.next_object_id = 1
        self.objects.clear()
        self.boxes.clear()
        self.disappeared.clear()

    def register(self, centroid: tuple[float, float], box: tuple[int, int, int, int, float]):
        oid = self.next_object_id
        self.objects[oid] = centroid
        self.boxes[oid] = box
        self.disappeared[oid] = 0
        self.next_object_id += 1
        return oid

    def deregister(self, object_id: int):
        self.objects.pop(object_id, None)
        self.boxes.pop(object_id, None)
        self.disappeared.pop(object_id, None)

    def update(self, detections: list[tuple[int, int, int, int, float]]) -> list[dict]:
        """Update tracked objects with current frame detections [(x1, y1, x2, y2, conf)].

        Returns active tracked objects: [{track_id, box, centroid, confidence}].
        """
        if len(detections) == 0:
            for oid in list(self.disappeared.keys()):
                self.disappeared[oid] += 1
                if self.disappeared[oid] > self.max_disappeared:
                    self.deregister(oid)
            return []

        input_centroids = [
            ((x1 + x2) / 2.0, (y1 + y2) / 2.0) for (x1, y1, x2, y2, _conf) in detections
        ]

        if len(self.objects) == 0:
            for c, box in zip(input_centroids, detections):
                self.register(c, box)
        else:
            object_ids = list(self.objects.keys())
            object_centroids = list(self.objects.values())

            # Compute pairwise distances
            pairs: list[tuple[float, int, int]] = []
            for row, oc in enumerate(object_centroids):
                for col, ic in enumerate(input_centroids):
                    dist = math.hypot(oc[0] - ic[0], oc[1] - ic[1])
                    pairs.append((dist, row, col))
            pairs.sort(key=lambda item: item[0])

            used_rows = set()
            used_cols = set()
            for dist, row, col in pairs:
                if row in used_rows or col in used_cols:
                    continue
                if dist > self.max_distance:
                    continue
                oid = object_ids[row]
                self.objects[oid] = input_centroids[col]
                self.boxes[oid] = detections[col]
                self.disappeared[oid] = 0
                used_rows.add(row)
                used_cols.add(col)

            unused_rows = set(range(len(object_centroids))) - used_rows
            unused_cols = set(range(len(input_centroids))) - used_cols

            for row in unused_rows:
                oid = object_ids[row]
                self.disappeared[oid] += 1
                if self.disappeared[oid] > self.max_disappeared:
                    self.deregister(oid)

            for col in unused_cols:
                self.register(input_centroids[col], detections[col])

        active = []
        for oid, box in self.boxes.items():
            # Only return detections actively matched in this frame (disappeared == 0)
            if self.disappeared.get(oid, 0) == 0:
                x1, y1, x2, y2, conf = box
                cx, cy = self.objects[oid]
                active.append(
                    {
                        "track_id": oid,
                        "box": [int(x1), int(y1), int(x2), int(y2)],
                        "centroid": [float(cx), float(cy)],
                        "anchor": [float((x1 + x2) / 2.0), float(y2)],  # feet/bottom-center for ROI
                        "confidence": round(float(conf), 2),
                    }
                )
        return active
