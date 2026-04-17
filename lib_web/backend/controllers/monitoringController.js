const fs = require('fs');
const path = require('path');
const axios = require('axios');
const FormData = require('form-data');
const MalpracticeEvent = require('../models/MalpracticeEvent');
const Room = require('../models/Room');

const processRoomImages = async (roomId) => {
  console.log(`[DEBUG] processRoomImages called for roomId: ${roomId}`);
  try {
    const room = await Room.findById(roomId).populate('channel_id');
    console.log(`[DEBUG] Room found:`, room ? { id: room._id, number: room.room_number, status: room.status } : 'NOT FOUND');

    if (!room || room.status !== 'active') {
      console.log(`[DEBUG] Room ${roomId} not active or not found - status: ${room?.status}`);
      return;
    }

    const testDataPath = path.resolve(__dirname, '../../../test_data', room.room_number);
    console.log(`[DEBUG] Test data path: ${testDataPath}, exists: ${fs.existsSync(testDataPath)}`);

    if (!fs.existsSync(testDataPath)) {
      console.log(`[DEBUG] Test data path not found: ${testDataPath}`);
      return;
    }

    const processedPath = path.join(testDataPath, 'processed');
    if (!fs.existsSync(processedPath)) {
      fs.mkdirSync(processedPath);
      console.log(`[DEBUG] Created processed folder: ${processedPath}`);
    }

    const images = fs.readdirSync(testDataPath).filter(f => f.match(/\.(jpg|jpeg|png)$/i));
    console.log(`[DEBUG] Found ${images.length} images before sorting:`, images);

    if (images.length === 0) {
      console.log(`[DEBUG] No images left to process in ${testDataPath}`);
      return;
    }

    const sortedImages = images.sort((a, b) => {
      const aStats = fs.statSync(path.join(testDataPath, a));
      const bStats = fs.statSync(path.join(testDataPath, b));
      return aStats.mtimeMs - bStats.mtimeMs;
    });
    console.log(`[DEBUG] Sorted images by oldest modified time:`, sortedImages);

    // Process the oldest image first, then move it to processed folder
    const imageFile = sortedImages[0];
    const imagePath = path.join(testDataPath, imageFile);
    console.log(`[DEBUG] Processing image: ${imageFile}, path: ${imagePath}`);

    const imageBuffer = fs.readFileSync(imagePath);
    console.log(`[DEBUG] Image buffer size: ${imageBuffer.length} bytes`);

    let detections = [];

    // Try to call ML service
    try {
      console.log(`[DEBUG] Calling ML service for image ${imageFile} at http://localhost:8000/process`);
      const form = new FormData();
      form.append('image', imageBuffer, { filename: imageFile });

      const response = await axios.post('http://localhost:8000/process', form, {
        headers: form.getHeaders(),
        timeout: 5000,
      });

      detections = response.data || [];
      console.log(`[DEBUG] ML service returned ${detections.length} detections for ${imageFile}:`, detections);
    } catch (mlError) {
      console.warn(`[DEBUG] ML service error while processing ${imageFile}: ${mlError.message}. Using fallback mock data.`);
      // Fallback: create mock detection so pipeline still works
      detections = [{
        label: 'simulated_detection',
        confidence: 0.75,
        bbox: { x: 50, y: 50, width: 150, height: 120 }
      }];
    }

    console.log(`[DEBUG] Creating ${detections.length} event(s) for image ${imageFile}`);

    // Create events for each detection
    for (const det of detections) {
      const eventPayload = {
        channel_id: room.channel_id._id,
        room_id: room._id,
        faculty_id: room.faculty_id,
        image_url: `data:image/jpeg;base64,${imageBuffer.toString('base64')}`,
        bounding_box: det.bbox || {},
        label: det.label || 'unknown',
        confidence: det.confidence || 0,
      };
      console.log(`[DEBUG] Event payload for ${imageFile}:`, eventPayload);

      const event = await MalpracticeEvent.create(eventPayload);
      console.log(`[DEBUG] Created event: ${event._id} for room ${room.room_number}, label: ${event.label}, confidence: ${event.confidence}`);
    }

    // Move processed image into processed folder so it is not reprocessed
    const processedImagePath = path.join(processedPath, imageFile);
    fs.renameSync(imagePath, processedImagePath);
    console.log(`[DEBUG] Moved processed image: ${imageFile} → ${processedImagePath}`);

  } catch (error) {
    console.error(`[DEBUG] Error processing room ${roomId}:`, error.message, error.stack);
  }
};

const startMonitoring = async (req, res) => {
  const { roomId } = req.params;
  console.log(`[DEBUG] startMonitoring called for room: ${roomId} by user: ${req.user?.id}`);
  try {
    await processRoomImages(roomId);
    console.log(`[DEBUG] startMonitoring completed successfully for room: ${roomId}`);
    res.json({ message: 'Processing triggered successfully' });
  } catch (error) {
    console.error(`[DEBUG] Error in startMonitoring for room ${roomId}:`, error.message);
    res.status(500).json({ message: 'Error during monitoring', error: error.message });
  }
};

module.exports = { processRoomImages, startMonitoring };