const { Notification } = require('../database/db');
const ErrorHandler = require('../utils/ErrorHandler');

const getNotifications = async (req, res, next) => {
  try {
    const notifications = await Notification.find({ userId: req.userId })
      .sort({ createdAt: -1 })
      .lean();
    return res.json({ notifications });
  } catch (err) {
    return next(err);
  }
};

const markAsRead = async (req, res, next) => {
  try {
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, userId: req.userId },
      { $set: { read: true } },
      { new: true }
    );
    if (!notification) {
      return next(new ErrorHandler(404, 'Notification not found'));
    }
    return res.json({ message: 'Notification marked as read' });
  } catch (err) {
    return next(err);
  }
};

module.exports = { getNotifications, markAsRead };
