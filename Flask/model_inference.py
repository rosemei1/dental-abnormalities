import cv2
import numpy as np
import torch
from detectron2.config import get_cfg
from detectron2.engine import DefaultPredictor
from detectron2.data import MetadataCatalog
from detectron2.utils.visualizer import Visualizer, ColorMode
from detectron2 import model_zoo

class MaskRCNNDetector:
    def __init__(self, model_path, config_file, num_classes, class_names): # num_classes and class_names are passed from app.py now
        self.cfg = get_cfg()
        self.cfg.merge_from_file(config_file)

        # Class names are now passed to the constructor from app.py
        self._class_names = class_names
        self.cfg.MODEL.ROI_HEADS.NUM_CLASSES = num_classes # Set num_classes based on what's passed in

        self.cfg.MODEL.WEIGHTS = model_path
        self.cfg.MODEL.ROI_HEADS.SCORE_THRESH_TEST = 0.7

        self.cfg.MODEL.DEVICE = "cuda" if torch.cuda.is_available() else "cpu"
        print(f"Using device: {self.cfg.MODEL.DEVICE}")

        self.predictor = DefaultPredictor(self.cfg)

        MetadataCatalog.get("inference_dataset").thing_classes = self._class_names
        self.metadata = MetadataCatalog.get("inference_dataset")


    # def preprocess_image_for_inference(self, image_np):
    #     gray = cv2.cvtColor(image_np, cv2.COLOR_BGR2GRAY)
    #     clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8,8))
    #     clahe_image = clahe.apply(gray)
    #
    #     gamma = 1.2
    #     gamma_corrected = np.array(255 * (clahe_image / 255) ** gamma, dtype='uint8')
    #
    #     processed_image = cv2.cvtColor(gamma_corrected, cv2.COLOR_GRAY2BGR)
    #
    #     return processed_image

    def predict(self, image_bytes):
        # Decode image from bytes
        np_arr = np.frombuffer(image_bytes, np.uint8)
        image = cv2.imdecode(np_arr, cv2.IMREAD_COLOR)

        # --- Run inference directly on original image ---

        #processed_image = self.preprocess_image_for_inference(image)
        outputs = self.predictor(image)
        instances = outputs["instances"].to("cpu")

        # --- Fixed colors per class (HEX → RGB) ---
        class_colors_hex = {
            "impaksi": "#FF5733",  # orange-red
            "karies": "#33C1FF",  # sky blue
            "lesi periapikal": "#8D33FF", # purple
            "resorpsi":  "#33FF57"
        }
        class_colors_rgb = {
            name: tuple(int(color[i:i + 2], 16) for i in (1, 3, 5))
            for name, color in class_colors_hex.items()
        }
        # ------------------------------------------

        # Copy original for drawing overlay
        overlay = image.copy()

        for i in range(len(instances)):
            mask = instances.pred_masks[i].numpy().astype(np.uint8)
            class_id = instances.pred_classes[i].item()
            class_name = self._class_names[class_id]
            color = class_colors_rgb[class_name]

            # Fill mask region with class color (semi-transparent)
            overlay[mask == 1] = (
                    0.5 * overlay[mask == 1] + 0.5 * np.array(color)
            ).astype(np.uint8)

            # Draw bounding boxes
            box = instances.pred_boxes.tensor[i].tolist()
            x1, y1, x2, y2 = map(int, box)
            cv2.rectangle(overlay, (x1, y1), (x2, y2), color, 2)

            # Draw label text
            label = f"{class_name} ({instances.scores[i]:.2f})"
            cv2.putText(
                overlay,
                label,
                (x1, max(y1 - 10, 0)),
                cv2.FONT_HERSHEY_SIMPLEX,
                0.6,
                color,
                2,
                cv2.LINE_AA
            )

        # Encode visualization as PNG
        _, buffer = cv2.imencode('.png', overlay)
        visualized_image_bytes = buffer.tobytes()

        # Build detection list for API response
        detections_list = []
        for i in range(len(instances)):
            box = instances.pred_boxes.tensor[i].tolist()
            score = instances.scores[i].item()
            predicted_class_id = instances.pred_classes[i].item()
            predicted_class_name = self._class_names[predicted_class_id]

            detections_list.append({
                "box": [round(coord, 2) for coord in box],
                "score": round(score, 4),
                "class_id": predicted_class_id,
                "class_name": predicted_class_name
            })

        return visualized_image_bytes, detections_list

    def get_class_names(self):
        return self._class_names