const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const {
  SuperAdmin,
  User,
  Admin,
  Course,
  Report,
  CourseVideo,
  Notification,
} = require('../database/db');
const { generateTokens, getCookieOptions, getClearCookieOptions } = require('../utils/token');
const { escapeRegex, exactInsensitiveRegex } = require('../utils/helpers');
const { deleteCourseWithAssets } = require('../utils/courseCleanup');
const { createAuthHandlers } = require('../services/authService');
const { deleteAsset } = require('../utils/cloudinary');
const sendMail = require('../utils/mailer');
const ErrorHandler = require('../utils/ErrorHandler');

const { forgotPassword, resetPassword, changePassword, updatePreferences } =
  createAuthHandlers(SuperAdmin, 'SuperAdmin');

let statsCache = { data: null, timestamp: 0 };
const CACHE_TTL_MS = 5 * 60 * 1000;

function invalidateStatsCache() {
  statsCache = { data: null, timestamp: 0 };
}

const login = async (req, res, next) => {
  const identifier = req.body.username?.trim();
  const password = req.body.password;

  if (!identifier || !password) {
    return next(new ErrorHandler(400, 'Username/email and password are required'));
  }

  try {
    const idPattern = exactInsensitiveRegex(identifier);
    const superAdmin = await SuperAdmin.findOne({
      $or: [{ username: idPattern }, { email: idPattern }],
    }).select('+password +refreshToken');

    if (!superAdmin) {
      return next(new ErrorHandler(401, 'Invalid credentials'));
    }

    const isMatch = await bcrypt.compare(password, superAdmin.password);
    if (!isMatch) {
      return next(new ErrorHandler(401, 'Invalid credentials'));
    }

    const { accessToken, refreshToken } = generateTokens(superAdmin, 'SuperAdmin');
    superAdmin.refreshToken = refreshToken;
    await superAdmin.save();

    res.cookie('refreshToken', refreshToken, getCookieOptions());
    return res.status(200).json({ message: 'Logged in successfully', accessToken });
  } catch (err) {
    return next(err);
  }
};

const refresh = async (req, res, next) => {
  const { refreshToken } = req.cookies;
  if (!refreshToken) {
    return next(new ErrorHandler(401, 'Your session has expired. Please sign in again.', { code: 'SESSION_EXPIRED' }));
  }

  try {
    const decoded = jwt.verify(refreshToken, process.env.REFRESH_TOKEN_SECRET);
    if (decoded.role && decoded.role !== 'SuperAdmin') {
      res.clearCookie('refreshToken', getClearCookieOptions());
      return next(new ErrorHandler(401, 'Your session has expired. Please sign in again.', { code: 'SESSION_EXPIRED' }));
    }

    const superAdmin = await SuperAdmin.findById(decoded.id).select('+refreshToken');
    if (!superAdmin || superAdmin.refreshToken !== refreshToken) {
      res.clearCookie('refreshToken', getClearCookieOptions());
      return next(new ErrorHandler(401, 'Your session has expired. Please sign in again.', { code: 'SESSION_EXPIRED' }));
    }

    const { accessToken, refreshToken: newRefreshToken } = generateTokens(superAdmin, 'SuperAdmin');
    superAdmin.refreshToken = newRefreshToken;
    await superAdmin.save();

    res.cookie('refreshToken', newRefreshToken, getCookieOptions());
    return res.json({ accessToken, role: 'superadmin' });
  } catch {
    res.clearCookie('refreshToken', getClearCookieOptions());
    return next(new ErrorHandler(401, 'Your session has expired. Please sign in again.', { code: 'SESSION_EXPIRED' }));
  }
};

const logout = async (req, res, next) => {
  const { refreshToken } = req.cookies;
  try {
    if (refreshToken) {
      await SuperAdmin.updateOne({ refreshToken }, { $set: { refreshToken: null } });
    }
    res.clearCookie('refreshToken', getClearCookieOptions());
    return res.status(200).json({ message: 'SuperAdmin logged out successfully' });
  } catch (err) {
    return next(err);
  }
};

const getMe = async (req, res, next) => {
  try {
    const superAdmin = await SuperAdmin.findById(req.userId);
    if (!superAdmin) {
      return next(new ErrorHandler(404, 'SuperAdmin not found'));
    }
    return res.status(200).json({
      user: {
        username: superAdmin.username,
        email: superAdmin.email,
        role: 'SuperAdmin',
        emailNotif: superAdmin.emailNotif,
        pushNotif: superAdmin.pushNotif,
        hasPassword: true,
        isGoogleLinked: false,
      },
    });
  } catch (err) {
    return next(err);
  }
};

const getStats = async (req, res, next) => {
  const forceRefresh = req.query.refresh === 'true';

  try {
    const now = Date.now();
    if (!forceRefresh && statsCache.data && now - statsCache.timestamp < CACHE_TTL_MS) {
      return res.status(200).json({ success: true, cached: true, stats: statsCache.data });
    }

    const [users, creators, courses, newReports, inProgressReports] = await Promise.all([
      User.countDocuments(),
      Admin.countDocuments(),
      Course.countDocuments(),
      Report.countDocuments({ status: 'Open' }),
      Report.countDocuments({ status: 'In Progress' }),
    ]);

    const stats = { users, creators, courses, newReports, inProgressReports };
    statsCache = { data: stats, timestamp: now };

    return res.status(200).json({ success: true, cached: false, stats });
  } catch (err) {
    return next(err);
  }
};

const getUsers = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 15));
    const search = req.query.search?.trim();

    let filter = {};
    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');
      filter = { $or: [{ username: regex }, { email: regex }] };
    }

    const [users, total] = await Promise.all([
      User.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      User.countDocuments(filter),
    ]);

    return res.status(200).json({
      users,
      total,
      page,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    });
  } catch (err) {
    return next(err);
  }
};

const getCreators = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 15));
    const search = req.query.search?.trim();

    let filter = {};
    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');
      filter = { $or: [{ username: regex }, { email: regex }] };
    }

    const [creatorsRaw, total] = await Promise.all([
      Admin.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      Admin.countDocuments(filter),
    ]);

    const creatorIds = creatorsRaw.map((c) => c._id);
    const courseCounts = creatorIds.length
      ? await Course.aggregate([
          { $match: { creator: { $in: creatorIds } } },
          { $group: { _id: '$creator', count: { $sum: 1 } } },
        ])
      : [];
    const countMap = new Map(courseCounts.map((row) => [row._id.toString(), row.count]));

    const creators = creatorsRaw.map((creator) => ({
      ...creator,
      coursesCount: countMap.get(creator._id.toString()) || 0,
    }));

    return res.status(200).json({
      creators,
      total,
      page,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    });
  } catch (err) {
    return next(err);
  }
};

const deleteUser = async (req, res, next) => {
  try {
    const user = await User.findByIdAndDelete(req.params.id);
    if (!user) {
      return next(new ErrorHandler(404, 'User not found'));
    }
    await Notification.deleteMany({ userId: user._id, userModel: 'User' });
    invalidateStatsCache();
    return res.status(200).json({ message: 'User deleted successfully' });
  } catch (err) {
    return next(err);
  }
};

const deleteCreator = async (req, res, next) => {
  try {
    const creator = await Admin.findById(req.params.id);
    if (!creator) {
      return next(new ErrorHandler(404, 'Creator not found'));
    }

    const courses = await Course.find({ creator: creator._id }).lean();
    for (const course of courses) {
      await deleteCourseWithAssets(course);
    }

    await Notification.deleteMany({ userId: creator._id, userModel: 'Admin' });
    await Admin.findByIdAndDelete(creator._id);
    invalidateStatsCache();
    return res.status(200).json({ message: 'Creator and their courses deleted successfully' });
  } catch (err) {
    return next(err);
  }
};

const elevateToSuperAdmin = async (req, res, next) => {
  const { userId, role = 'user' } = req.body;
  if (!userId) {
    return next(new ErrorHandler(400, 'userId is required'));
  }

  const Model = role === 'creator' || role === 'admin' ? Admin : User;
  const label = role === 'creator' || role === 'admin' ? 'Creator' : 'User';

  try {
    const account = await Model.findById(userId).select('+password');
    if (!account) {
      return next(new ErrorHandler(404, `${label} not found`));
    }

    const existing = await SuperAdmin.findOne({ email: exactInsensitiveRegex(account.email) });
    if (existing) {
      return next(new ErrorHandler(409, 'A SuperAdmin with this email already exists'));
    }

    if (!account.password) {
      return next(new ErrorHandler(400, 'Cannot elevate a Google-only account without a password'));
    }

    await SuperAdmin.create({
      username: account.username,
      email: account.email.trim().toLowerCase(),
      password: account.password,
    });

    return res.status(201).json({
      message: `${label} "${account.username}" has been elevated to SuperAdmin`,
    });
  } catch (err) {
    return next(err);
  }
};

const getReports = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 15));
    const status = req.query.status?.trim();

    const filter = {};
    if (status && ['Open', 'In Progress', 'Resolved'].includes(status)) {
      filter.status = status;
    }

    const [reports, total] = await Promise.all([
      Report.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('reporterId', 'username email')
        .populate('videoId', 'title hidden')
        .populate('courseId', 'title')
        .lean(),
      Report.countDocuments(filter),
    ]);

    return res.status(200).json({
      reports,
      total,
      page,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    });
  } catch (err) {
    return next(err);
  }
};

const updateReportStatus = async (req, res, next) => {
  const { status } = req.body;
  if (!['Open', 'In Progress', 'Resolved'].includes(status)) {
    return next(new ErrorHandler(400, 'Invalid status value'));
  }

  try {
    const report = await Report.findByIdAndUpdate(
      req.params.id,
      { $set: { status } },
      { new: true }
    );
    if (!report) {
      return next(new ErrorHandler(404, 'Report not found'));
    }
    invalidateStatsCache();
    return res.status(200).json({ message: 'Report status updated successfully', report });
  } catch (err) {
    return next(err);
  }
};

const getUserDetail = async (req, res, next) => {
  try {
    const { userId } = req.params;
    const user = await User.findById(userId)
      .populate('enrolledCourses', 'title image price published')
      .lean();
    if (!user) {
      return next(new ErrorHandler(404, 'User not found'));
    }

    const reports = await Report.find({ reporterId: userId, reporterModel: 'User' })
      .populate('videoId', 'title')
      .populate('courseId', 'title')
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({ user, reports });
  } catch (err) {
    return next(err);
  }
};

const getCreatorDetail = async (req, res, next) => {
  try {
    const { creatorId } = req.params;
    const creator = await Admin.findById(creatorId).lean();
    if (!creator) {
      return next(new ErrorHandler(404, 'Creator not found'));
    }

    const courses = await Course.find({ creator: creatorId }).sort({ createdAt: -1 }).lean();
    const courseIds = courses.map((c) => c._id);

    const [userEnrollAgg, adminEnrollAgg, reportsAgainst, reportsFiled] = await Promise.all([
      courseIds.length
        ? User.aggregate([
            { $match: { enrolledCourses: { $in: courseIds } } },
            { $unwind: '$enrolledCourses' },
            { $match: { enrolledCourses: { $in: courseIds } } },
            { $group: { _id: '$enrolledCourses', count: { $sum: 1 } } },
          ])
        : [],
      courseIds.length
        ? Admin.aggregate([
            { $match: { enrolledCourses: { $in: courseIds } } },
            { $unwind: '$enrolledCourses' },
            { $match: { enrolledCourses: { $in: courseIds } } },
            { $group: { _id: '$enrolledCourses', count: { $sum: 1 } } },
          ])
        : [],
      courseIds.length
        ? Report.find({ courseId: { $in: courseIds } })
            .populate('videoId', 'title')
            .populate('courseId', 'title')
            .sort({ createdAt: -1 })
            .lean()
        : [],
      Report.find({ reporterId: creatorId, reporterModel: 'Admin' })
        .populate('videoId', 'title')
        .populate('courseId', 'title')
        .sort({ createdAt: -1 })
        .lean(),
    ]);

    const enrollMap = new Map();
    for (const row of [...userEnrollAgg, ...adminEnrollAgg]) {
      const key = row._id.toString();
      enrollMap.set(key, (enrollMap.get(key) || 0) + row.count);
    }

    const coursesWithStats = courses.map((course) => ({
      ...course,
      enrollments: enrollMap.get(course._id.toString()) || 0,
    }));

    return res.status(200).json({
      creator,
      courses: coursesWithStats,
      reports: reportsAgainst,
      reportsFiled,
    });
  } catch (err) {
    return next(err);
  }
};

const getCourses = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 15));
    const search = req.query.search?.trim();

    const filter = search ? { title: { $regex: escapeRegex(search), $options: 'i' } } : {};

    const [courses, total] = await Promise.all([
      Course.find(filter)
        .populate('creator', 'username email')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Course.countDocuments(filter),
    ]);

    return res.status(200).json({
      courses,
      total,
      page,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    });
  } catch (err) {
    return next(err);
  }
};

const toggleBlockUser = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.userId);
    if (!user) return next(new ErrorHandler(404, 'User not found'));

    user.blocked = !user.blocked;
    if (user.blocked) user.refreshToken = null;
    await user.save();

    return res.status(200).json({
      message: `User ${user.blocked ? 'suspended' : 'unblocked'} successfully`,
      blocked: user.blocked,
    });
  } catch (err) {
    return next(err);
  }
};

const toggleBlockCreator = async (req, res, next) => {
  try {
    const creator = await Admin.findById(req.params.creatorId);
    if (!creator) return next(new ErrorHandler(404, 'Creator not found'));

    creator.blocked = !creator.blocked;
    if (creator.blocked) creator.refreshToken = null;
    await creator.save();

    return res.status(200).json({
      message: `Creator ${creator.blocked ? 'suspended' : 'unblocked'} successfully`,
      blocked: creator.blocked,
    });
  } catch (err) {
    return next(err);
  }
};

const grantCourseAccess = async (req, res, next) => {
  try {
    const { courseId } = req.body;
    if (!courseId) return next(new ErrorHandler(400, 'Course ID is required'));

    const course = await Course.findById(courseId);
    if (!course) return next(new ErrorHandler(404, 'Course not found'));

    const user = await User.findByIdAndUpdate(
      req.params.userId,
      { $addToSet: { enrolledCourses: courseId } },
      { new: true }
    );
    if (!user) return next(new ErrorHandler(404, 'User not found'));

    return res.status(200).json({ message: 'Course access granted successfully' });
  } catch (err) {
    return next(err);
  }
};

const revokeCourseAccess = async (req, res, next) => {
  try {
    const user = await User.findByIdAndUpdate(
      req.params.userId,
      { $pull: { enrolledCourses: req.params.courseId } },
      { new: true }
    );
    if (!user) return next(new ErrorHandler(404, 'User not found'));

    return res.status(200).json({ message: 'Course access revoked successfully' });
  } catch (err) {
    return next(err);
  }
};

const getAllCoursesForGrant = async (req, res, next) => {
  try {
    const courses = await Course.find({})
      .select('title image price published')
      .sort({ title: 1 })
      .lean();
    return res.status(200).json({ courses });
  } catch (err) {
    return next(err);
  }
};

const toggleCoursePublish = async (req, res, next) => {
  try {
    const course = await Course.findById(req.params.id);
    if (!course) {
      return next(new ErrorHandler(404, 'Course not found'));
    }

    course.published = !course.published;
    await course.save();

    if (course.creator) {
      await Notification.create({
        userId: course.creator,
        userModel: 'Admin',
        title: course.published ? 'Course Published by Admin' : 'Course Unpublished by Admin',
        message: course.published
          ? `Your course "${course.title}" is now visible in the catalog.`
          : `Your course "${course.title}" was temporarily unpublished by a SuperAdmin.`,
      });
    }

    invalidateStatsCache();
    return res.status(200).json({
      message: course.published ? 'Course published.' : 'Course unpublished.',
      published: course.published,
    });
  } catch (err) {
    return next(err);
  }
};

const toggleVideoHideByAdmin = async (req, res, next) => {
  try {
    const video = await CourseVideo.findById(req.params.videoId);
    if (!video) {
      return next(new ErrorHandler(404, 'Video not found'));
    }

    video.hidden = !video.hidden;
    await video.save();

    return res.status(200).json({
      message: video.hidden ? 'Video hidden from learners.' : 'Video restored for learners.',
      hidden: video.hidden,
    });
  } catch (err) {
    return next(err);
  }
};

const messageCourseParticipants = async (req, res, next) => {
  const { target = 'creator', sendEmail = false } = req.body;
  const title = req.body.subject?.trim();
  const message = req.body.message?.trim();

  if (!['creator', 'learners', 'both'].includes(target)) {
    return next(new ErrorHandler(400, 'Target must be "creator", "learners", or "both"'));
  }
  if (!title || !message) {
    return next(new ErrorHandler(400, 'Subject and message are required'));
  }

  try {
    const course = await Course.findById(req.params.id).select('title creator').lean();
    if (!course) {
      return next(new ErrorHandler(404, 'Course not found'));
    }

    const notifications = [];
    const emailRecipients = [];

    if (target === 'creator' || target === 'both') {
      const creator = await Admin.findById(course.creator).select('_id email').lean();
      if (creator) {
        notifications.push({
          userId: creator._id,
          userModel: 'Admin',
          title,
          message: `[${course.title}] ${message}`,
        });
        if (sendEmail && creator.email) emailRecipients.push(creator.email);
      }
    }

    if (target === 'learners' || target === 'both') {
      const [enrolledUsers, enrolledAdmins] = await Promise.all([
        User.find({ enrolledCourses: course._id }).select('_id email').lean(),
        Admin.find({ enrolledCourses: course._id, _id: { $ne: course.creator } }).select('_id email').lean(),
      ]);

      for (const learner of enrolledUsers) {
        notifications.push({
          userId: learner._id,
          userModel: 'User',
          title,
          message: `[${course.title}] ${message}`,
        });
        if (sendEmail && learner.email) emailRecipients.push(learner.email);
      }

      for (const adminLearner of enrolledAdmins) {
        notifications.push({
          userId: adminLearner._id,
          userModel: 'Admin',
          title,
          message: `[${course.title}] ${message}`,
        });
        if (sendEmail && adminLearner.email) emailRecipients.push(adminLearner.email);
      }
    }

    if (notifications.length === 0) {
      return next(new ErrorHandler(404, 'No matching recipients found for this course'));
    }

    await Notification.insertMany(notifications);

    let emailsSent = 0;
    if (sendEmail && emailRecipients.length > 0) {
      const uniqueEmails = [...new Set(emailRecipients)];
      const safeBody = message
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/\n/g, '<br>');
      const html = `<div style="font-family:Inter,Arial,sans-serif;line-height:1.6;color:#1f2937;">
        <p style="font-size:12px;color:#6b7280;margin:0 0 12px;">Course: <strong>${course.title.replace(/</g, '&lt;')}</strong></p>
        <div>${safeBody}</div>
      </div>`;

      await Promise.all(
        uniqueEmails.map((addr) =>
          sendMail(addr, title, html)
            .then(() => {
              emailsSent++;
            })
            .catch((err) => console.error(`Failed to email ${addr}:`, err.message))
        )
      );
    }

    return res.status(200).json({
      message: `Sent to ${notifications.length} recipient${notifications.length === 1 ? '' : 's'}${
        sendEmail ? ` (${emailsSent} email${emailsSent === 1 ? '' : 's'} delivered)` : ''
      }.`,
      recipientCount: notifications.length,
    });
  } catch (err) {
    return next(err);
  }
};

const deleteCourse = async (req, res, next) => {
  try {
    const course = await Course.findById(req.params.id);
    if (!course) {
      return next(new ErrorHandler(404, 'Course not found'));
    }

    await deleteCourseWithAssets(course);
    invalidateStatsCache();
    return res.status(200).json({ message: 'Course deleted successfully' });
  } catch (err) {
    return next(err);
  }
};

const sendReportEmail = async (req, res, next) => {
  const { target, subject, message } = req.body;
  if (!['reporter', 'creator'].includes(target)) {
    return next(new ErrorHandler(400, 'Invalid email target'));
  }
  if (!message?.trim()) {
    return next(new ErrorHandler(400, 'Email message cannot be empty'));
  }

  try {
    const report = await Report.findById(req.params.id)
      .populate('reporterId', 'email')
      .populate('courseId', 'creator');
    if (!report) {
      return next(new ErrorHandler(404, 'Report not found'));
    }

    let recipientEmail = '';
    if (target === 'reporter') {
      recipientEmail = report.reporterId?.email;
    } else if (report.courseId?.creator) {
      const creator = await Admin.findById(report.courseId.creator).select('email').lean();
      recipientEmail = creator?.email;
    }

    if (!recipientEmail) {
      return next(new ErrorHandler(400, 'Recipient email not found'));
    }

    const safeMessage = message
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/\n/g, '<br>');

    await sendMail(
      recipientEmail,
      subject || 'Coursify Support Update',
      `<div style="font-family:Inter,Arial,sans-serif;line-height:1.6;color:#1f2937;">${safeMessage}</div>`
    );

    return res.status(200).json({ message: 'Email sent successfully' });
  } catch (err) {
    return next(err);
  }
};

const toggleBlockVideo = async (req, res, next) => {
  try {
    const report = await Report.findById(req.params.reportId).select('videoId').lean();
    if (!report?.videoId) {
      return next(new ErrorHandler(404, 'Report or video not found'));
    }

    const video = await CourseVideo.findById(report.videoId);
    if (!video) return next(new ErrorHandler(404, 'Video not found'));

    video.hidden = !video.hidden;
    await video.save();

    return res.status(200).json({
      message: `Video ${video.hidden ? 'hidden from students' : 'restored for students'}`,
      hidden: video.hidden,
    });
  } catch (err) {
    return next(err);
  }
};

const deleteReportedVideo = async (req, res, next) => {
  try {
    const report = await Report.findById(req.params.reportId)
      .populate('courseId', 'creator')
      .lean();
    if (!report?.videoId) {
      return next(new ErrorHandler(404, 'Report or video not found'));
    }

    const video = await CourseVideo.findById(report.videoId);
    if (!video) return next(new ErrorHandler(404, 'Video already deleted'));

    try {
      await deleteAsset(video.publicId, 'video', 'authenticated');
    } catch (cloudErr) {
      console.error(`Failed to delete video ${video.publicId}:`, cloudErr.message);
    }

    await CourseVideo.findByIdAndDelete(video._id);

    if (report.courseId?.creator && video.bytes > 0) {
      const creator = await Admin.findById(report.courseId.creator).select('storageUsed');
      if (creator) {
        creator.storageUsed = Math.max(0, (creator.storageUsed || 0) - video.bytes);
        await creator.save();
      }
    }

    invalidateStatsCache();
    return res.status(200).json({ message: 'Video permanently deleted' });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  login,
  refresh,
  logout,
  getMe,
  forgotPassword,
  resetPassword,
  changePassword,
  updatePreferences,
  getStats,
  getUsers,
  getCreators,
  getCourses,
  deleteUser,
  deleteCreator,
  deleteCourse,
  toggleCoursePublish,
  toggleVideoHideByAdmin,
  messageCourseParticipants,
  elevateToSuperAdmin,
  getReports,
  updateReportStatus,
  sendReportEmail,
  toggleBlockVideo,
  deleteReportedVideo,
  getUserDetail,
  getCreatorDetail,
  toggleBlockUser,
  toggleBlockCreator,
  grantCourseAccess,
  revokeCourseAccess,
  getAllCoursesForGrant,
};
