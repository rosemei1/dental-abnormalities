import os
import io
import base64
import uuid
import datetime
from flask import Flask, request, jsonify, send_from_directory, url_for
from flask_cors import CORS
from flask_sqlalchemy import SQLAlchemy
from flask_migrate import Migrate
from dotenv import load_dotenv

# Ensure these imports are correct based on your project structure
from model_inference import MaskRCNNDetector
from detectron2 import model_zoo

app = Flask(__name__, static_folder='static') # Explicitly define static_folder
CORS(app)

load_dotenv()

# --- Database Configuration for PostgreSQL ---
DB_USER = os.environ.get('DB_USER')
DB_PASSWORD = os.environ.get('DB_PASSWORD')
DB_HOST = os.environ.get('DB_HOST')
DB_PORT = os.environ.get('DB_PORT')
DB_NAME = os.environ.get('DB_NAME')

app.config['SQLALCHEMY_DATABASE_URI'] = \
    f"postgresql://{DB_USER}:{DB_PASSWORD}@{DB_HOST}:{DB_PORT}/{DB_NAME}"
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
db = SQLAlchemy(app)
migrate = Migrate(app, db)


# --- Model Loading ---
MODEL_PATH = "model/model_resnet.pth"
CONFIG_FILE_FOR_DETECTOR = model_zoo.get_config_file("COCO-InstanceSegmentation/mask_rcnn_R_50_FPN_3x.yaml")

CLASS_NAMES = ['lesi periapikal', 'karies', 'impaksi', 'resorpsi']
NUM_CLASSES = len(CLASS_NAMES)

detector = None
try:
    detector = MaskRCNNDetector(MODEL_PATH, CONFIG_FILE_FOR_DETECTOR, NUM_CLASSES, CLASS_NAMES)
    print("Mask R-CNN model loaded successfully!")
except Exception as e:
    print(f"Error loading model: {e}")


# --- Database Model (Schema Definition) ---
class Radiograph(db.Model):
    __tablename__ = 'radiographs'

    id = db.Column(db.Integer, primary_key=True)
    task_id = db.Column(db.String(36), unique=True, nullable=False, index=True)
    patient_name = db.Column(db.String(255), nullable=False)
    birth_date = db.Column(db.Date, nullable=True)
    status_detection = db.Column(db.String(50), nullable=False, default='in progress')
    original_file = db.Column(db.String(512), nullable=True)
    predicted_file = db.Column(db.String(512), nullable=True)

    has_impaksi = db.Column(db.Boolean, default=False, nullable=False)
    has_karies = db.Column(db.Boolean, default=False, nullable=False)
    has_lesi_periapikal = db.Column(db.Boolean, default=False, nullable=False)
    has_resorpsi = db.Column(db.Boolean, default=False, nullable=False)  # 👈 NEW FIELD

    created_at = db.Column(db.DateTime(timezone=True), default=datetime.datetime.now(datetime.timezone.utc), nullable=False)
    updated_at = db.Column(db.DateTime(timezone=True), default=datetime.datetime.now(datetime.timezone.utc),
                           onupdate=datetime.datetime.now(datetime.timezone.utc), nullable=False)

    def to_dict(self):
        return {
            "id": self.id,
            "task_id": self.task_id,
            "patient_name": self.patient_name,
            "birth_date": self.birth_date.isoformat() if self.birth_date else None,
            "status_detection": self.status_detection,
            "original_file": f"/static/{self.original_file}" if self.original_file else None,
            "predicted_file": f"/static/{self.predicted_file}" if self.predicted_file else None,
            "image": None,
            "detected_conditions": {
                "has_impaksi": self.has_impaksi,
                "has_karies": self.has_karies,
                "has_lesi_periapikal": self.has_lesi_periapikal,
                "has_resorpsi": self.has_resorpsi,  # 👈 NEW FIELD
            },
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }

# --- End Database Model ---

# --- API Endpoints ---

@app.route('/')
def health_check():
    return "Flask server is running!"


@app.route('/api/radiographs/predict', methods=['POST'])
def predict_image_json():
    if detector is None:
        return jsonify({"error": "Model not loaded. Please check server logs."}), 500

    file_obj = request.files.get('image')
    patient_name = request.form.get('patient_name')
    birth_date_str = request.form.get('birth_date')
    birth_date = None
    if birth_date_str:
        birth_date = datetime.datetime.strptime(birth_date_str, "%Y-%m-%d").date()

    if not file_obj or file_obj.filename == '' or not patient_name:
        return jsonify({"error": "No image file or patient name provided"}), 400

    image_bytes = file_obj.read()
    current_task_id = str(uuid.uuid4())

    try:
        # Define paths for saving original and predicted files within the 'static' folder
        # The filename stored in DB will be relative to 'static'
        original_filename_db = f"original/{current_task_id}_original_{file_obj.filename}"
        predicted_overlay_filename_db = f"predicted_overlay/{current_task_id}_predicted_overlay.png"

        original_file_disk_path = os.path.join(app.static_folder, original_filename_db)
        predicted_overlay_disk_path = os.path.join(app.static_folder, predicted_overlay_filename_db)

        os.makedirs(os.path.dirname(original_file_disk_path), exist_ok=True)
        os.makedirs(os.path.dirname(predicted_overlay_disk_path), exist_ok=True)

        # Save original file to disk
        with open(original_file_disk_path, "wb") as f:
            f.write(image_bytes)
        print(f"Original file saved to: {original_file_disk_path}")

        # --- Measure segmentation time ---
        import time
        start_time = time.perf_counter()
        visualized_image_bytes, detections_data = detector.predict(image_bytes)
        end_time = time.perf_counter()
        segmentation_time = end_time - start_time
        print(f"[INFO] Segmentation took {segmentation_time:.4f} seconds")
        # ---------------------------------

        # Save predicted overlay file to disk
        with open(predicted_overlay_disk_path, "wb") as f:
            f.write(visualized_image_bytes)

        detected_conditions_flags = {
            "has_impaksi": False,
            "has_karies": False,
            "has_lesi_periapikal": False,
            "has_resorpsi": False,  # 👈 NEW FIELD
        }

        for det in detections_data:
            class_name = det['class_name'].lower()
            if class_name == "impaksi":
                detected_conditions_flags["has_impaksi"] = True
            elif class_name == "karies":
                detected_conditions_flags["has_karies"] = True
            elif class_name == "lesi periapikal":
                detected_conditions_flags["has_lesi_periapikal"] = True
            elif class_name == "resorpsi":  # 👈 NEW CLASS
                detected_conditions_flags["has_resorpsi"] = True

        new_radiograph = Radiograph(
            task_id=current_task_id,
            patient_name=patient_name,
            birth_date=birth_date,
            status_detection="success",
            original_file=original_filename_db,
            predicted_file=predicted_overlay_filename_db,
            has_impaksi=detected_conditions_flags["has_impaksi"],
            has_karies=detected_conditions_flags["has_karies"],
            has_lesi_periapikal=detected_conditions_flags["has_lesi_periapikal"],
            has_resorpsi=detected_conditions_flags["has_resorpsi"],
        )

        db.session.add(new_radiograph)
        db.session.commit()

        response_data = new_radiograph.to_dict()
        response_data["image"] = base64.b64encode(visualized_image_bytes).decode('utf-8')
        response_data["message"] = "Prediction successful and data saved."

        return jsonify(response_data)
    except Exception as e:
        db.session.rollback()
        print(f"Error during prediction or DB save: {e}")
        return jsonify({"error": f"Error during prediction or DB save: {e}"}), 500


@app.route('/api/radiographs', methods=['GET'])
def get_radiographs():
    page = request.args.get('page', 1, type=int)
    limit = request.args.get('limit', 10, type=int)

    pagination = Radiograph.query.order_by(Radiograph.created_at.desc()).paginate(page=page, per_page=limit,
                                                                                  error_out=False)

    items = []
    for item in pagination.items:
        item_dict = item.to_dict()
        item_dict['image'] = None # 'image' (base64 overlay) is set to None for list view efficiency
        items.append(item_dict)

    return jsonify({
        "data": items,
        "pagination": {
            "total": pagination.total,
            "page": pagination.page,
            "limit": pagination.per_page,
            "total_pages": pagination.pages
        }
    })


@app.route('/api/radiographs/<int:radiograph_id>', methods=['DELETE'])
def delete_radiograph_by_id(radiograph_id):
    radiograph = db.session.get(Radiograph, radiograph_id)
    if not radiograph:
        return jsonify({"message": f"Radiograph with ID {radiograph_id} not found"}), 404

    try:
        # Delete actual files from disk by constructing the full path from app.static_folder
        if radiograph.original_file:
            original_path = os.path.join(app.static_folder, radiograph.original_file)
            if os.path.exists(original_path):
                os.remove(original_path)
        if radiograph.predicted_file:
            predicted_path = os.path.join(app.static_folder, radiograph.predicted_file)
            if os.path.exists(predicted_path):
                os.remove(predicted_path)

        db.session.delete(radiograph)
        db.session.commit()
        return jsonify({"message": f"Radiograph with ID {radiograph_id} deleted successfully"})
    except Exception as e:
        db.session.rollback()
        return jsonify({"message": f"Failed to delete radiograph: {e}"}), 500


@app.route('/api/radiographs/bulk-delete', methods=['DELETE'])
def bulk_delete_radiographs():
    data = request.json
    ids = data.get('ids', [])

    if not ids:
        return jsonify({"message": "No IDs provided for bulk deletion"}), 400

    deleted_count = 0
    non_existent_ids = []

    try:
        radiographs_to_delete = Radiograph.query.filter(Radiograph.id.in_(ids)).all()

        for radiograph in radiographs_to_delete:
            # Delete actual files from disk
            if radiograph.original_file:
                original_path = os.path.join(app.static_folder, radiograph.original_file)
                if os.path.exists(original_path):
                    os.remove(original_path)
            if radiograph.predicted_file:
                predicted_path = os.path.join(app.static_folder, radiograph.predicted_file)
                if os.path.exists(predicted_path):
                    os.remove(predicted_path)

            db.session.delete(radiograph)
            deleted_count += 1

        existing_ids = {r.id for r in radiographs_to_delete}
        non_existent_ids = [id_ for id_ in ids if id_ not in existing_ids]

        db.session.commit()
        return jsonify({
            "message": f"Successfully deleted {deleted_count} radiographs.",
            "deleted_count": deleted_count,
            "non_existent_ids": non_existent_ids if non_existent_ids else None
        })
    except Exception as e:
        db.session.rollback()
        return jsonify({"message": f"Failed to perform bulk delete: {e}"}), 500
if __name__ == '__main__':
    # Make sure the 'static' directory and its subdirectories exist
    # These directories will be relative to your 'myproject' root
    os.makedirs(os.path.join(app.static_folder, 'original'), exist_ok=True)
    os.makedirs(os.path.join(app.static_folder, 'predicted_overlay'), exist_ok=True)
    app.run(debug=True, host='0.0.0.0', port=8001)