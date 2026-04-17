# Test Data Setup Guide

## Image Processing Pipeline

The system automatically processes images from the `test_data` folder when:
1. A channel is **ACTIVE** (between start_time and end_time)
2. A faculty member clicks **Activate** or **Monitor**
3. The system sends a monitoring request every **25 seconds**

## Folder Structure

Create folders matching room numbers where images will be read sequentially:

```
test_data/
├── L101/
│   ├── image1.jpg
│   ├── image2.jpg
│   └── image3.jpg
├── L102/
│   ├── image1.jpg
│   └── image2.jpg
└── L103/
    └── image1.jpg
```

## Adding Test Images

1. Place **JPG or PNG images** in the corresponding room folders
2. Images will be processed in the order they appear (alphabetically)
3. After processing, images are **renamed with timestamp** to rotate them to the end of the queue
4. This creates a continuous loop effect

### Example:
```
Before: L101/ [img1.jpg, img2.jpg, img3.jpg]
After processing img1.jpg: L101/ [img2.jpg, img3.jpg, 1712225400000_img1.jpg]
```

## Debugging Checklist

### ✅ Image Processing
- [ ] Images exist in test_data/{room_number}/
- [ ] Images are JPG or PNG format
- [ ] Faculty is assigned to the room
- [ ] Channel is ACTIVE (check start_time/end_time)
- [ ] Monitor polling is running (every 25 seconds)

### ✅ Backend Logs
Check Node.js backend terminal for:
```
[MONITORING] Trigger for room: {roomId}
[Process] Rotated image: ...
```

### ✅ ML Service
Check Python terminal for:
```
Running on http://127.0.0.1:8000
```

If ML service is down, the system will create **mock events** automatically.

### ✅ Frontend Display
- Evidence cards appear in **Monitor** tab
- Each card shows: Timestamp, Room, Image with bounding box
- Completed channels show dimmed evidence (read-only)

## Channel Status Rules

| Time | Status |
|------|--------|
| Before start_time | **inactive** (Activate button visible) |
| Between start_time and end_time | **active** (Monitor button visible) |
| After end_time | **completed** (Read-only, no actions allowed) |

Status updates every **1 minute** via scheduler.
Channel status is fetched fresh every **30 seconds** on frontend.
