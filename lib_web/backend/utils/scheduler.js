const cron = require('node-cron');
const Channel = require('../models/Channel');
const Room = require('../models/Room');

const updateChannelStatuses = async () => {
  try {
    const now = new Date();
    const channels = await Channel.find({ status: { $ne: 'completed' } });

    if (channels.length === 0) {
      console.log('[SCHEDULER] No active channels to process');
      return;
    }

    for (const ch of channels) {
      const startDateTime = new Date(`${ch.date.toISOString().split('T')[0]}T${ch.start_time}:00`);
      const endDateTime = new Date(`${ch.date.toISOString().split('T')[0]}T${ch.end_time}:00`);

      console.log(`[SCHEDULER] Channel: ${ch.exam_name} | Status: ${ch.status} | Now: ${now.toISOString()} | Start: ${startDateTime.toISOString()} | End: ${endDateTime.toISOString()}`);

      if (now >= startDateTime && ch.status === 'inactive') {
        await Channel.findByIdAndUpdate(ch._id, { status: 'active' });
        await Room.updateMany({ channel_id: ch._id }, { status: 'active' });
        console.log(`[SCHEDULER] ✅ Channel ${ch.exam_name} activated`);
      } else if (now >= endDateTime && ch.status === 'active') {
        await Channel.findByIdAndUpdate(ch._id, { status: 'completed' });
        await Room.updateMany({ channel_id: ch._id }, { status: 'inactive' });
        console.log(`[SCHEDULER] ✅ Channel ${ch.exam_name} completed`);
      }
    }
  } catch (error) {
    console.error('[SCHEDULER] Error updating channel statuses:', error);
  }
};

// Run every minute
cron.schedule('* * * * *', updateChannelStatuses);

module.exports = { updateChannelStatuses };