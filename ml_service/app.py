from flask import Flask, request, jsonify
import cv2
import numpy as np
import torch  # Assuming PyTorch model
from torchvision import transforms
import os
from ultralytics import YOLO

app = Flask(__name__)

# Load your model (replace with your actual model loading)
MODEL_PATH = 'models/final_posture_object.pt'  # User should place model here
model = None

def load_model():
    global model
    if os.path.exists(MODEL_PATH):
        try:
            model = YOLO(MODEL_PATH)
            print("YOLO Model loaded and ready")
        except Exception as e:
            model = None
            print(f"Model load failed: {e}")
    else:
        print("Model not found. Please place your model file in models/your_model.pth")


def parse_model_output(outputs):
    detections = []

    if isinstance(outputs, dict):
        if 'boxes' in outputs and 'scores' in outputs:
            boxes = outputs['boxes']
            scores = outputs['scores']
            labels = outputs.get('labels', [None] * len(scores))
            for i in range(len(scores)):
                box = boxes[i].tolist() if hasattr(boxes[i], 'tolist') else list(boxes[i])
                score = float(scores[i].item() if hasattr(scores[i], 'item') else scores[i])
                label = labels[i].item() if hasattr(labels[i], 'item') else labels[i]
                if label is None:
                    label = 'object'
                detections.append({
                    'label': str(label),
                    'confidence': score,
                    'bbox': {
                        'x': int(box[0]),
                        'y': int(box[1]),
                        'width': int(box[2] - box[0]),
                        'height': int(box[3] - box[1]),
                    }
                })
            return detections

    if isinstance(outputs, (list, tuple)) and len(outputs) > 0:
        return parse_model_output(outputs[0])

    if hasattr(outputs, 'boxes') and hasattr(outputs, 'scores'):
        boxes = outputs.boxes       
        scores = outputs.scores
        labels = getattr(outputs, 'labels', [None] * len(scores))
        for i in range(len(scores)):
            box = boxes[i].tolist() if hasattr(boxes[i], 'tolist') else list(boxes[i])
            score = float(scores[i].item() if hasattr(scores[i], 'item') else scores[i])
            label = labels[i].item() if hasattr(labels[i], 'item') else labels[i]
            if label is None:
                label = 'object'
            detections.append({
                'label': str(label),
                'confidence': score,
                'bbox': {
                    'x': int(box[0]),
                    'y': int(box[1]),
                    'width': int(box[2] - box[0]),
                    'height': int(box[3] - box[1]),
                }
            })
        return detections

    if hasattr(outputs, 'tolist'):
        arr = np.array(outputs.tolist()) if hasattr(outputs, 'tolist') else np.array(outputs)
        if arr.ndim == 2 and arr.shape[1] >= 5:
            for row in arr:
                detections.append({
                    'label': 'object',
                    'confidence': float(row[4]),
                    'bbox': {
                        'x': int(row[0]),
                        'y': int(row[1]),
                        'width': int(row[2] - row[0]),
                        'height': int(row[3] - row[1]),
                    }
                })
            return detections

    return []


load_model()

@app.route('/process', methods=['POST'])
def process_image():
    if 'image' not in request.files:
        return jsonify({'error': 'No image provided'}), 400

    file = request.files['image']
    img_data = file.read()
    img = cv2.imdecode(np.frombuffer(img_data, np.uint8), cv2.IMREAD_COLOR)

    if img is None:
        return jsonify({'error': 'Unable to decode image'}), 400

    if model is None:
        print('ML Service: no model loaded, using fallback detection')
        detections = [{
            'label': 'mock_malpractice',
            'confidence': 0.85,
            'bbox': {'x': 100, 'y': 100, 'width': 200, 'height': 150}
        }]
        return jsonify(detections)

    try:
        print('ML Service: running YOLO model inference')
        results = model.predict(img, conf=0.5)  # Run inference with confidence threshold

        detections = []
        for result in results:
            boxes = result.boxes
            if boxes is not None:
                for box in boxes:
                    # Get bounding box coordinates
                    x1, y1, x2, y2 = box.xyxy[0].cpu().numpy()
                    confidence = box.conf[0].cpu().numpy()
                    class_id = int(box.cls[0].cpu().numpy())

                    # Get class name if available
                    class_name = result.names[class_id] if hasattr(result, 'names') and result.names else f'class_{class_id}'

                    detections.append({
                        'label': class_name,
                        'confidence': float(confidence),
                        'bbox': {
                            'x': int(x1),
                            'y': int(y1),
                            'width': int(x2 - x1),
                            'height': int(y2 - y1)
                        }
                    })

        print(f'ML Service: detected {len(detections)} objects')
        return jsonify(detections)

    except Exception as e:
        print(f'ML Service: inference failed: {e}, using fallback')
        detections = [{
            'label': 'mock_malpractice',
            'confidence': 0.85,
            'bbox': {'x': 100, 'y': 100, 'width': 200, 'height': 150}
        }]
        return jsonify(detections)

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=8000, debug=True)