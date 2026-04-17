const Room = require('../models/Room');
const Channel = require('../models/Channel');
const MalpracticeEvent = require('../models/MalpracticeEvent');
const Notification = require('../models/Notification');
const User = require('../models/User');

// Helper: Get current status of a channel based on current time
const getChannelStatus = (channel) => {
  try {
    const now = new Date();
    console.log(`[STATUS] Checking channel: ${channel.exam_name}, date: ${channel.date}, start: ${channel.start_time}, end: ${channel.end_time}`);

    // Ensure date is a Date object
    let examDate;
    if (channel.date instanceof Date) {
      examDate = channel.date;
    } else if (typeof channel.date === 'string') {
      examDate = new Date(channel.date);
    } else {
      console.log(`[STATUS] Invalid date format for channel ${channel._id}`);
      return 'inactive'; // Default to inactive if date is invalid
    }

    // Check if date is valid
    if (isNaN(examDate.getTime())) {
      console.log(`[STATUS] Invalid date for channel ${channel._id}`);
      return 'inactive';
    }

    // Format date as YYYY-MM-DD
    const dateStr = examDate.toISOString().split('T')[0];

    // Validate time formats
    if (!channel.start_time || !channel.end_time) {
      console.log(`[STATUS] Missing time for channel ${channel._id}`);
      return 'inactive';
    }

    const startDateTime = new Date(`${dateStr}T${channel.start_time}:00`);
    const endDateTime = new Date(`${dateStr}T${channel.end_time}:00`);

    // Check if times are valid
    if (isNaN(startDateTime.getTime()) || isNaN(endDateTime.getTime())) {
      console.log(`[STATUS] Invalid time format for channel ${channel._id}`);
      return 'inactive';
    }

    console.log(`[STATUS] Now: ${now.toISOString()}, Start: ${startDateTime.toISOString()}, End: ${endDateTime.toISOString()}`);

    if (now >= endDateTime) {
      console.log(`[STATUS] Channel ${channel.exam_name} is COMPLETED`);
      return 'completed';
    } else if (now >= startDateTime) {
      console.log(`[STATUS] Channel ${channel.exam_name} is ACTIVE`);
      return 'active';
    } else {
      console.log(`[STATUS] Channel ${channel.exam_name} is INACTIVE`);
      return 'inactive';
    }
  } catch (error) {
    console.error(`[STATUS] Error calculating status for channel ${channel._id}:`, error);
    return 'inactive'; // Default to inactive on error
  }
};

const getFacultyChannels = async (req, res) => {
  try {
    const rooms = await Room.find({ faculty_id: req.user.id }).populate('channel_id');
    const result = rooms.map(r => {
      const realStatus = getChannelStatus(r.channel_id);
      return {
        room: { ...r.toObject(), status: realStatus },
        channel: { ...r.channel_id.toObject(), status: realStatus }
      };
    });
    res.json(result);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

const activateRoom = async (req, res) => {
  try {
    const room = await Room.findById(req.params.id);
    if (!room) return res.status(404).json({ message: 'Room not found' });
    if (room.faculty_id.toString() !== req.user.id) return res.status(403).json({ message: 'Not authorized' });
    room.status = 'active';
    room.activatedAt = new Date();
    await room.save();
    await Channel.findByIdAndUpdate(room.channel_id, { status: 'active' });
    res.json(room);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

const getRoomEvents = async (req, res) => {
  try {
    const events = await MalpracticeEvent.find({ room_id: req.params.id }).sort({ createdAt: -1 });
    res.json(events);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

const dismissEvent = async (req, res) => {
  try {
    const event = await MalpracticeEvent.findByIdAndUpdate(
      req.params.id,
      { status: 'dismissed', reviewed_by_faculty: true },
      { new: true }
    );
    res.json(event);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

const informAdmin = async (req, res) => {
  try {
    const event = await MalpracticeEvent.findByIdAndUpdate(
      req.params.id,
      { status: 'confirmed', informed_admin: true, reviewed_by_faculty: true },
      { new: true }
    ).populate('room_id', 'room_number').populate('faculty_id', 'name');

    const admins = await User.find({ role: 'admin' }, '_id');
    const notifications = admins.map(admin => ({
      user_id: admin._id,
      message: `Malpractice confirmed in Room ${event.room_id?.room_number} by ${event.faculty_id?.name}`,
      type: 'alert',
    }));
    await Notification.insertMany(notifications);
    res.json(event);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

const deactivateRoom = async (req, res) => {
  try {
    const room = await Room.findById(req.params.id);
    if (!room) return res.status(404).json({ message: 'Room not found' });
    if (room.faculty_id.toString() !== req.user.id) return res.status(403).json({ message: 'Not authorized' });
    room.status = 'inactive';
    await room.save();
    res.json(room);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

module.exports = { getFacultyChannels, activateRoom, deactivateRoom, getRoomEvents, dismissEvent, informAdmin };
