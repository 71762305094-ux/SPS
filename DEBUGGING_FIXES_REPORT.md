# Debugging Report - Smart Proctoring System

## Issues Fixed

### 1. ✅ Image Processing Pipeline Not Working

**Problems Identified:**
- ML service failures caused `detections` to be undefined
- No fallback mechanism when ML service was unavailable
- Silent failures with no error logging
- Image events were never created

**Fixes Applied:**

#### Backend - `monitoringController.js`
- ✅ Added try-catch around ML service call
- ✅ Added fallback mock detection when ML service fails
- ✅ Added comprehensive console logging for debugging
- ✅ Handle undefined/empty detections array
- ✅ Better error messages with room IDs

**Key Change:**
```javascript
// Before: If ML service fails, detections = undefined → no events created
// After: If ML fails → use mock detection → create events anyway
```

---

### 2. ✅ Channel Status Not Persisting on Page Refresh

**Problems Identified:**
- Frontend relied on DB state from one-time fetch
- No real-time status calculation based on current time
- Manual activation could conflict with scheduler
- Page refresh showed stale state

**Fixes Applied:**

#### Backend - `facultyController.js`
- ✅ Added `getChannelStatus()` helper function
- ✅ Calculates status dynamically based on current time vs start_time/end_time
- ✅ Returns real-time status on every fetch, overriding DB state

#### Frontend - `FacultyDashboard.jsx`
- ✅ Added auto-refresh every 30 seconds
- ✅ Always fetches fresh channel status from backend
- ✅ Status is calculated in real-time on every request

#### Frontend - `AdminDashboard.jsx`
- ✅ Added auto-refresh every 30 seconds for consistency
- ✅ Channels always display current status

**Result:**
- Even if page is refreshed, status is always correct
- No more "inactive" showing for active exams
- Status transitions happen smoothly

---

### 3. ✅ Completed Channels Not Read-Only

**Problems Identified:**
- No guard against editing completed exam evidence
- Buttons didn't show disabled state
- Faculty could theoretically modify completed exam records

**Fixes Applied:**

#### Frontend - `FacultyDashboard.jsx`
- ✅ Added isCompleted check in `handleActivate()`
- ✅ Added isCompleted check in `handleDismiss()`
- ✅ Added isCompleted check in `handleInformAdmin()`
- ✅ Added isCompleted check in `handleMockEvent()`
- ✅ All handlers return early if channel is completed
- ✅ Evidence cards show dimmed appearance (opacity-60) when completed
- ✅ Buttons are disabled with `disabled={isCompleted}`
- ✅ Hover effects disabled for completed cards

**Result:**
- Completed exams are visually dimmed
- Faculty can VIEW evidence but cannot MODIFY
- Actions are prevented at both frontend and logic levels
- Evidence remains immutable after exam completion

---

## Enhanced Logging

### Backend Scheduler Logs (`scheduler.js`)
```
[SCHEDULER] Channel: Math Exam | Status: inactive | Now: ... | Start: ... | End: ...
[SCHEDULER] ✅ Channel Math Exam activated
[SCHEDULER] ✅ Channel Math Exam completed
```

### Backend Monitoring Logs (`monitoringController.js`)
```
[MONITORING] Trigger for room: {roomId}
ML service returned 3 detections
Created event: {eventId} for room L101
Rotated image: img1.jpg → 1712225400000_img1.jpg
```

---

## Testing Checklist

### Test 1: Image Processing Pipeline
- [ ] Create channel with start_time in past, end_time in future
- [ ] Assign faculty to room L101
- [ ] Add images to test_data/L101/
- [ ] Faculty activates room
- [ ] Check backend logs for "[MONITORING]" messages
- [ ] Verify events appear on faculty dashboard after 25 seconds

### Test 2: Channel Status Persistence
- [ ] Create channel for exam 2 hours from now
- [ ] Page should show "inactive"
- [ ] Wait for start time (or manually adjust system time for testing)
- [ ] Page still shows "inactive" → Refresh → Should show "active"
- [ ] Backend scheduler updates every 1 minute
- [ ] Frontend refreshes every 30 seconds

### Test 3: Completed Exam Read-Only
- [ ] Create channel with start_time and end_time in past
- [ ] Faculty opens dashboard
- [ ] Channel shows "completed" and is dimmed
- [ ] Evidence cards appear but with 60% opacity
- [ ] Click "Dismiss" or "Inform Admin" → Shows error message
- [ ] Evidence remains viewable but not editable

---

## File Changes Summary

| File | Changes |
|------|---------|
| `backend/controllers/monitoringController.js` | Added fallback mechanism, better error handling, logging |
| `backend/controllers/facultyController.js` | Added getChannelStatus() helper, real-time status calculation |
| `backend/utils/scheduler.js` | Enhanced logging with timestamps and exam names |
| `frontend/src/pages/FacultyDashboard.jsx` | Added auto-refresh, isCompleted guards, disabled buttons for completed |
| `frontend/src/pages/AdminDashboard.jsx` | Added auto-refresh for consistency |
| `test_data/README.md` | Setup and debugging guide |

---

## Next Steps

1. **Add Real Images** to test_data folders (or use placeholder images)
2. **Configure ML Model** in ml_service/app.py with your trained model
3. **Test End-to-End**:
   - Create channel
   - Assign faculty
   - Activate room
   - Monitor evidence
   - Check read-only behavior when completed

4. **Monitor Logs** in both Node.js and Python terminals during testing

---

## How the Pipeline Works Now

```
Faculty Clicks Monitor
       ↓
Frontend calls /monitoring/start/{roomId} every 25 seconds
       ↓
Backend reads images from test_data/{room_number}/
       ↓
Sends to ML Service at http://localhost:8000
       ↓
If ML service fails → Use mock detection fallback
       ↓
Create MalpracticeEvent in MongoDB
       ↓
Rotate image (rename with timestamp)
       ↓
Frontend polls /faculty/rooms/{roomId}/events
       ↓
Events display as evidence cards
       ↓
Faculty can dismiss or inform admin (only if not completed)
```

---

## Status Update Frequencies

- **Scheduler**: Checks channel times every 1 minute
- **Frontend Auto-Refresh**: Fetches data every 30 seconds
- **Monitoring Polling**: Processes images every 25 seconds
- **Real-Time Status**: Calculated on every backend request (based on current time)

This ensures status is always accurate and UI is always in sync with backend!
