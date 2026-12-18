const { User, Course, Report, Admin, CourseVideo } = require('../database/db');
const { createAuthHandlers } = require('../services/authService');
const { escapeRegex, exactInsensitiveRegex } = require('../utils/helpers');
const ErrorHandler = require('../utils/ErrorHandler');

const {
  signup,
  resendOtp,
  verify,
  login,
  refresh,
  logout,
  forgotPassword,
  resetPassword,
  changePassword,
  updatePreferences,
} = createAuthHandlers(User, 'User');

const getCourses = async (req, res, next) => {
  try {
    const search = req.query.search?.trim();
    const isSuperAdmin = req.userRole === 'SuperAdmin';
    const query = isSuperAdmin ? {} : { published: true };

    if (search) {
      query.title = { $regex: escapeRegex(search), $options: 'i' };
    }

    if (req.userRole === 'Admin' && req.userId) {
      query.creator = { $ne: req.userId };
    }

    const coursesDocs = await Course.find(query)
      .populate('creator', 'username')
      .sort({ createdAt: -1 })
      .lean();

    let enrolledCourseIds = new Set();
    let wishlistIds = new Set();
    if (req.userId && (req.userRole === 'User' || req.userRole === 'Admin')) {
      const Model = req.userRole === 'Admin' ? Admin : User;
      const current = await Model.findById(req.userId).select('enrolledCourses wishlist').lean();
      if (current?.enrolledCourses) {
        enrolledCourseIds = new Set(current.enrolledCourses.map((id) => id.toString()));
      }
      if (current?.wishlist) {
        wishlistIds = new Set(current.wishlist.map((id) => id.toString()));
      }
    }

    const courses = coursesDocs.map((course) => ({
      ...course,
      isPurchased: enrolledCourseIds.has(course._id.toString()),
      isWishlisted: wishlistIds.has(course._id.toString()),
    }));

    return res.status(200).json({ courses });
  } catch (err) {
    return next(err);
  }
};

const getCourseById = async (req, res, next) => {
  try {
    const { courseId } = req.params;
    const course = await Course.findById(courseId).populate('creator', 'username').lean();
    if (!course) {
      return next(new ErrorHandler(404, 'Course not found'));
    }

    const isCreator = req.userRole === 'Admin' && req.userId === course.creator?._id?.toString();
    const isSuperAdmin = req.userRole === 'SuperAdmin';

    let isPurchased = false;
    let isWishlisted = false;
    if (req.userId && (req.userRole === 'User' || req.userRole === 'Admin')) {
      const Model = req.userRole === 'Admin' ? Admin : User;
      const account = await Model.findById(req.userId).select('enrolledCourses wishlist').lean();
      isPurchased = Boolean(
        account?.enrolledCourses?.some((id) => id.toString() === courseId)
      );
      isWishlisted = Boolean(
        account?.wishlist?.some((id) => id.toString() === courseId)
      );
    }

    if (!course.published && !isCreator && !isSuperAdmin && !isPurchased) {
      return next(new ErrorHandler(404, 'Course not found'));
    }

    return res.status(200).json({
      course: { ...course, isPurchased, isWishlisted, isCreator },
    });
  } catch (err) {
    return next(err);
  }
};

const purchaseCourse = async (req, res, next) => {
  const userId = req.userId;
  const { courseId } = req.params;
  const env = process.env.APP_ENV || 'testing';

  try {
    if (req.userRole === 'SuperAdmin') {
      return next(new ErrorHandler(400, 'SuperAdmins already have full access to all courses.'));
    }

    if (env === 'production' && !req.body?.paymentId) {
      return next(new ErrorHandler(402, 'Payment required to purchase this course.'));
    }

    const course = await Course.findById(courseId);
    if (!course) {
      return next(new ErrorHandler(404, 'Course not found'));
    }
    if (!course.published) {
      return next(new ErrorHandler(400, 'Cannot purchase an unpublished course'));
    }

    if (req.userRole === 'Admin') {
      if (course.creator.toString() === userId) {
        return next(new ErrorHandler(403, 'You cannot purchase your own course'));
      }
      const admin = await Admin.findByIdAndUpdate(
        userId,
        { $addToSet: { enrolledCourses: courseId }, $pull: { wishlist: courseId } },
        { new: true }
      );
      if (!admin) {
        return next(new ErrorHandler(404, 'Creator not found'));
      }
    } else {
      const user = await User.findByIdAndUpdate(
        userId,
        { $addToSet: { enrolledCourses: courseId }, $pull: { wishlist: courseId } },
        { new: true }
      );
      if (!user) {
        return next(new ErrorHandler(404, 'User not found'));
      }
    }

    return res.status(200).json({ message: 'Course purchased successfully' });
  } catch (err) {
    return next(err);
  }
};

const getWishlist = async (req, res, next) => {
  try {
    if (req.userRole === 'SuperAdmin') {
      return res.status(200).json({ wishlist: [] });
    }

    const Model = req.userRole === 'Admin' ? Admin : User;
    const account = await Model.findById(req.userId)
      .select('wishlist enrolledCourses')
      .populate({
        path: 'wishlist',
        populate: { path: 'creator', select: 'username' },
      })
      .lean();

    if (!account) {
      return next(new ErrorHandler(404, 'Account not found'));
    }

    const enrolledIds = new Set((account.enrolledCourses || []).map((id) => id.toString()));
    const wishlist = (account.wishlist || []).map((course) => ({
      ...course,
      isPurchased: enrolledIds.has(course._id.toString()),
      isWishlisted: true,
    }));

    return res.status(200).json({ wishlist });
  } catch (err) {
    return next(err);
  }
};

const toggleWishlist = async (req, res, next) => {
  const userId = req.userId;
  const { courseId } = req.params;

  try {
    if (req.userRole === 'SuperAdmin') {
      return next(new ErrorHandler(400, 'SuperAdmins do not use wishlists.'));
    }

    const course = await Course.findById(courseId).select('creator published').lean();
    if (!course) {
      return next(new ErrorHandler(404, 'Course not found'));
    }

    if (req.userRole === 'Admin' && course.creator.toString() === userId) {
      return next(new ErrorHandler(400, 'You cannot wishlist your own course'));
    }

    const Model = req.userRole === 'Admin' ? Admin : User;
    const account = await Model.findById(userId).select('wishlist').lean();
    if (!account) {
      return next(new ErrorHandler(404, 'Account not found'));
    }

    const exists = (account.wishlist || []).some((id) => id.toString() === courseId);
    if (exists) {
      await Model.findByIdAndUpdate(userId, { $pull: { wishlist: courseId } });
      return res.status(200).json({ wishlisted: false, message: 'Removed from wishlist' });
    }

    if (!course.published) {
      return next(new ErrorHandler(400, 'Cannot wishlist an unpublished course'));
    }

    await Model.findByIdAndUpdate(userId, { $addToSet: { wishlist: courseId } });
    return res.status(200).json({ wishlisted: true, message: 'Added to wishlist' });
  } catch (err) {
    return next(err);
  }
};

const purchasedCourses = async (req, res, next) => {
  try {
    if (req.userRole === 'SuperAdmin') {
      return res.status(200).json({ purchasedCourses: [] });
    }

    const Model = req.userRole === 'Admin' ? Admin : User;
    const account = await Model.findById(req.userId)
      .populate({
        path: 'enrolledCourses',
        populate: { path: 'creator', select: 'username' },
      })
      .lean();

    if (!account) {
      return next(new ErrorHandler(404, 'Account not found'));
    }

    return res.status(200).json({
      purchasedCourses: account.enrolledCourses || [],
    });
  } catch (err) {
    return next(err);
  }
};

const getMe = async (req, res, next) => {
  try {
    const user = await User.findById(req.userId).select('+password');
    if (!user) {
      return next(new ErrorHandler(404, 'User not found'));
    }

    return res.status(200).json({
      user: {
        username: user.username,
        email: user.email,
        role: 'User',
        enrolledCourses: user.enrolledCourses || [],
        emailNotif: user.emailNotif,
        pushNotif: user.pushNotif,
        hasPassword: Boolean(user.password),
        isGoogleLinked: Boolean(user.googleId),
      },
    });
  } catch (err) {
    return next(err);
  }
};

const submitReport = async (req, res, next) => {
  try {
    const subject = req.body.subject?.trim();
    const description = req.body.description?.trim();
    const { videoId, courseId } = req.body;

    if (!subject || !description) {
      return next(new ErrorHandler(400, 'Subject and description are required.'));
    }
    if (req.userRole === 'SuperAdmin') {
      return next(new ErrorHandler(400, 'SuperAdmins cannot submit user reports.'));
    }

    if (courseId) {
      const courseExists = await Course.exists({ _id: courseId });
      if (!courseExists) {
        return next(new ErrorHandler(404, 'The reported course does not exist.'));
      }
    }

    if (videoId) {
      const videoExists = await CourseVideo.exists({ _id: videoId });
      if (!videoExists) {
        return next(new ErrorHandler(404, 'The reported video does not exist.'));
      }
    }

    const report = await Report.create({
      reporterId: req.userId,
      reporterModel: req.userRole === 'Admin' ? 'Admin' : 'User',
      subject,
      description,
      videoId,
      courseId,
      status: 'Open',
    });

    return res.status(201).json({ message: 'Report submitted successfully.', report });
  } catch (err) {
    return next(err);
  }
};

const checkUsername = async (req, res, next) => {
  try {
    const username = req.body.username?.trim();
    if (!username) {
      return next(new ErrorHandler(400, 'Username is required'));
    }

    const pattern = exactInsensitiveRegex(username);
    const [userExists, adminExists] = await Promise.all([
      User.exists({ username: pattern }),
      Admin.exists({ username: pattern }),
    ]);

    return res.status(200).json({ available: !userExists && !adminExists });
  } catch (err) {
    return next(err);
  }
};

const checkEmail = async (req, res, next) => {
  try {
    const email = req.body.email?.trim().toLowerCase();
    if (!email) {
      return next(new ErrorHandler(400, 'Email is required'));
    }

    const pattern = exactInsensitiveRegex(email);
    const [userExists, adminExists] = await Promise.all([
      User.exists({ email: pattern }),
      Admin.exists({ email: pattern }),
    ]);

    return res.status(200).json({ available: !userExists && !adminExists });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  signup,
  resendOtp,
  verify,
  login,
  refresh,
  logout,
  forgotPassword,
  resetPassword,
  changePassword,
  updatePreferences,
  getCourses,
  getCourseById,
  purchaseCourse,
  purchasedCourses,
  getWishlist,
  toggleWishlist,
  getMe,
  submitReport,
  checkUsername,
  checkEmail,
};
