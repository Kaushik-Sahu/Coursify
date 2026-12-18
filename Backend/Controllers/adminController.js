const { Admin, Course } = require('../database/db');
const { deleteAsset, moveAsset, extractCloudinaryInfo } = require('../utils/cloudinary');
const { deleteCourseWithAssets } = require('../utils/courseCleanup');
const { createAuthHandlers } = require('../services/authService');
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
} = createAuthHandlers(Admin, 'Admin');

const createCourse = async (req, res, next) => {
  const title = req.body.title?.trim();
  const description = req.body.description?.trim() || '';
  const price = Number(req.body.price);
  const image = req.body.image?.trim() || '';
  const published = Boolean(req.body.published);
  const adminId = req.userId;

  if (!title) {
    return next(new ErrorHandler(400, 'Course title is required'));
  }
  if (!Number.isFinite(price) || price < 0) {
    return next(new ErrorHandler(400, 'Price must be 0 or greater'));
  }

  try {
    let finalImage = image;
    if (image && image.includes('coursify/temp/')) {
      const info = extractCloudinaryInfo(image);
      if (info) {
        try {
          const moved = await moveAsset(info.publicId, 'coursify/thumbnails', 'image', info.type);
          finalImage = moved.secure_url;
        } catch (err) {
          console.error('Failed to move course thumbnail:', err.message);
        }
      }
    }

    const newCourse = await Course.create({
      title,
      description,
      price,
      image: finalImage,
      published,
      creator: adminId,
    });

    return res.status(201).json({
      message: 'Course created successfully',
      courseId: newCourse._id,
      course: newCourse,
    });
  } catch (err) {
    if (err.code === 11000) {
      return next(new ErrorHandler(409, 'You already have a course with this title'));
    }
    return next(err);
  }
};

const updateCourse = async (req, res, next) => {
  const { courseId } = req.params;
  const adminId = req.userId;

  const title = req.body.title?.trim();
  const description = req.body.description?.trim() ?? '';
  const price = Number(req.body.price);
  const image = req.body.image?.trim() ?? '';
  const published = Boolean(req.body.published);

  if (!title) {
    return next(new ErrorHandler(400, 'Course title is required'));
  }
  if (!Number.isFinite(price) || price < 0) {
    return next(new ErrorHandler(400, 'Price must be 0 or greater'));
  }

  try {
    const existingCourse = await Course.findOne({ _id: courseId, creator: adminId });
    if (!existingCourse) {
      return next(new ErrorHandler(404, 'Course not found or you are not the creator'));
    }

    let finalImage = image;
    if (image && image.includes('coursify/temp/') && image !== existingCourse.image) {
      const newInfo = extractCloudinaryInfo(image);
      if (newInfo) {
        try {
          const moved = await moveAsset(newInfo.publicId, 'coursify/thumbnails', 'image', newInfo.type);
          finalImage = moved.secure_url;

          const oldInfo = extractCloudinaryInfo(existingCourse.image);
          if (oldInfo) {
            deleteAsset(oldInfo.publicId, 'image', oldInfo.type).catch((err) =>
              console.error('Failed to delete old thumbnail:', err.message)
            );
          }
        } catch (err) {
          console.error('Failed to move course thumbnail:', err.message);
        }
      }
    }

    const updatedCourse = await Course.findOneAndUpdate(
      { _id: courseId, creator: adminId },
      { $set: { title, description, price, image: finalImage, published } },
      { new: true, runValidators: true }
    );

    return res.status(200).json({
      message: 'Course updated successfully',
      course: updatedCourse,
    });
  } catch (err) {
    if (err.code === 11000) {
      return next(new ErrorHandler(409, 'You already have another course with this title'));
    }
    return next(err);
  }
};

const getCourses = async (req, res, next) => {
  try {
    const courses = await Course.find({ creator: req.userId }).sort({ createdAt: -1 });
    return res.status(200).json({ courses });
  } catch (err) {
    return next(err);
  }
};

const deleteCourse = async (req, res, next) => {
  try {
    const course = await Course.findOne({ _id: req.params.courseId, creator: req.userId });
    if (!course) {
      return next(new ErrorHandler(404, 'Course not found or you are not the creator'));
    }

    await deleteCourseWithAssets(course);
    return res.status(200).json({ message: 'Course and all related content deleted successfully' });
  } catch (err) {
    return next(err);
  }
};

const getCourseById = async (req, res, next) => {
  try {
    const course = await Course.findOne({ _id: req.params.courseId, creator: req.userId }).lean();
    if (!course) {
      return next(new ErrorHandler(404, 'Course not found'));
    }
    return res.status(200).json({ course });
  } catch (err) {
    return next(err);
  }
};

const getMe = async (req, res, next) => {
  try {
    const admin = await Admin.findById(req.userId).select('+password');
    if (!admin) {
      return next(new ErrorHandler(404, 'Creator not found'));
    }
    return res.status(200).json({
      user: {
        username: admin.username,
        email: admin.email,
        role: 'Creator',
        enrolledCourses: admin.enrolledCourses || [],
        emailNotif: admin.emailNotif,
        pushNotif: admin.pushNotif,
        hasPassword: Boolean(admin.password),
        isGoogleLinked: Boolean(admin.googleId),
        storageUsed: admin.storageUsed || 0,
      },
    });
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
  createCourse,
  updateCourse,
  getCourses,
  getCourseById,
  deleteCourse,
  getMe,
};
