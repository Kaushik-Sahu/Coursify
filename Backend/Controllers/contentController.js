const {
  Course,
  CourseSection,
  CourseVideo,
  Admin,
  User,
  Comment,
  Report,
  SuperAdmin,
} = require('../database/db');
const {
  generateSignature,
  moveAsset,
  deleteAsset,
  generateSignedUrl,
} = require('../utils/cloudinary');
const ErrorHandler = require('../utils/ErrorHandler');

async function canAccessCourse(courseId, userId, userRole) {
  if (userRole === 'SuperAdmin') {
    return Course.exists({ _id: courseId });
  }

  const course = await Course.findById(courseId).select('creator').lean();
  if (!course) return false;

  if (userRole === 'Admin' && course.creator.toString() === userId) {
    return true;
  }

  const Model = userRole === 'Admin' ? Admin : User;
  const account = await Model.findById(userId).select('enrolledCourses').lean();
  return Boolean(account?.enrolledCourses?.some((id) => id.toString() === courseId));
}

async function reduceCreatorStorage(creatorId, bytes) {
  if (!bytes || bytes <= 0) return;
  const admin = await Admin.findById(creatorId).select('storageUsed');
  if (!admin) return;
  admin.storageUsed = Math.max(0, (admin.storageUsed || 0) - bytes);
  await admin.save();
}

const getUploadSignature = async (req, res, next) => {
  const { resourceType } = req.body;
  if (!resourceType || !['image', 'video'].includes(resourceType)) {
    return next(new ErrorHandler(400, 'Please upload a valid image or video file.'));
  }

  try {
    if (resourceType === 'video') {
      const admin = await Admin.findById(req.userId);
      if (!admin) {
        return next(new ErrorHandler(404, 'Creator not found'));
      }
      const maxStorageBytes = (parseInt(process.env.MAX_CREATOR_STORAGE_MB, 10) || 5000) * 1024 * 1024;
      if ((admin.storageUsed || 0) >= maxStorageBytes) {
        return next(new ErrorHandler(403, 'Storage quota exceeded. Delete some videos to free up space.'));
      }
    }

    const signatureData = generateSignature(resourceType);
    return res.status(200).json({ success: true, ...signatureData });
  } catch (err) {
    return next(err);
  }
};

const createSection = async (req, res, next) => {
  const { courseId } = req.params;
  const title = req.body.title?.trim();
  const { order } = req.body;

  if (!title) {
    return next(new ErrorHandler(400, 'Section title is required'));
  }

  try {
    const course = await Course.findOne({ _id: courseId, creator: req.userId });
    if (!course) {
      return next(new ErrorHandler(404, 'Course not found or you are not the creator'));
    }

    let sectionOrder = order;
    if (sectionOrder === undefined) {
      const lastSection = await CourseSection.findOne({ courseId }).sort({ order: -1 }).lean();
      sectionOrder = lastSection ? lastSection.order + 1 : 0;
    }

    const section = await CourseSection.create({
      courseId,
      title,
      order: sectionOrder,
    });

    return res.status(201).json({ message: 'Section created successfully', section });
  } catch (err) {
    return next(err);
  }
};

const updateSection = async (req, res, next) => {
  const { courseId, sectionId } = req.params;
  const { title, order } = req.body;

  try {
    const course = await Course.findOne({ _id: courseId, creator: req.userId });
    if (!course) {
      return next(new ErrorHandler(404, 'Course not found or you are not the creator'));
    }

    const updates = {};
    if (title !== undefined) {
      const trimmed = title.trim();
      if (!trimmed) return next(new ErrorHandler(400, 'Section title cannot be empty'));
      updates.title = trimmed;
    }
    if (order !== undefined) updates.order = order;

    const section = await CourseSection.findOneAndUpdate(
      { _id: sectionId, courseId },
      { $set: updates },
      { new: true, runValidators: true }
    );

    if (!section) {
      return next(new ErrorHandler(404, 'Section not found'));
    }

    return res.status(200).json({ message: 'Section updated successfully', section });
  } catch (err) {
    return next(err);
  }
};

const deleteSection = async (req, res, next) => {
  const { courseId, sectionId } = req.params;

  try {
    const course = await Course.findOne({ _id: courseId, creator: req.userId });
    if (!course) {
      return next(new ErrorHandler(404, 'Course not found or you are not the creator'));
    }

    const section = await CourseSection.findOne({ _id: sectionId, courseId });
    if (!section) {
      return next(new ErrorHandler(404, 'Section not found'));
    }

    const videos = await CourseVideo.find({ sectionId }).lean();
    const videoIds = videos.map((v) => v._id);
    let totalBytesFreed = 0;

    for (const video of videos) {
      try {
        await deleteAsset(video.publicId, 'video', 'authenticated');
      } catch (cloudErr) {
        console.error(`Failed to delete video ${video.publicId}:`, cloudErr.message);
      }
      totalBytesFreed += video.bytes || 0;
    }

    await Promise.all([
      videoIds.length ? Comment.deleteMany({ videoId: { $in: videoIds } }) : Promise.resolve(),
      videoIds.length ? Report.deleteMany({ videoId: { $in: videoIds } }) : Promise.resolve(),
      CourseVideo.deleteMany({ sectionId }),
      CourseSection.findByIdAndDelete(sectionId),
    ]);

    await reduceCreatorStorage(req.userId, totalBytesFreed);
    return res.status(200).json({ message: 'Section and all its videos deleted successfully' });
  } catch (err) {
    return next(err);
  }
};

const createVideo = async (req, res, next) => {
  const { courseId, sectionId } = req.params;
  const creatorId = req.userId;
  const { publicId, bytes, duration, order } = req.body;
  const title = req.body.title?.trim();
  const description = req.body.description?.trim() || '';

  if (!publicId || !title || bytes === undefined) {
    return next(new ErrorHandler(400, 'Video title and uploaded file details are required.'));
  }

  try {
    const course = await Course.findOne({ _id: courseId, creator: creatorId });
    if (!course) {
      return next(new ErrorHandler(404, 'Course not found or you are not the creator'));
    }

    const section = await CourseSection.findOne({ _id: sectionId, courseId });
    if (!section) {
      return next(new ErrorHandler(404, 'Section not found in this course'));
    }

    const admin = await Admin.findById(creatorId);
    const maxStorageBytes = (parseInt(process.env.MAX_CREATOR_STORAGE_MB, 10) || 5000) * 1024 * 1024;
    if ((admin.storageUsed || 0) + bytes > maxStorageBytes) {
      await deleteAsset(publicId, 'video', 'authenticated').catch(() => {});
      return next(new ErrorHandler(403, 'Storage quota exceeded. Delete some videos to free up space.'));
    }

    const permanentFolder = `coursify/courses/${courseId}`;
    const moved = await moveAsset(publicId, permanentFolder, 'video', 'authenticated');

    let videoOrder = order;
    if (videoOrder === undefined) {
      const lastVideo = await CourseVideo.findOne({ sectionId }).sort({ order: -1 }).lean();
      videoOrder = lastVideo ? lastVideo.order + 1 : 0;
    }

    const video = await CourseVideo.create({
      sectionId,
      creatorId,
      title,
      description,
      videoUrl: moved.secure_url,
      publicId: moved.public_id,
      bytes,
      duration: Math.max(0, Math.round(duration || 0)),
      order: videoOrder,
    });

    await Admin.findByIdAndUpdate(creatorId, { $inc: { storageUsed: bytes } });

    // Return a signed URL right away so the creator can preview the lesson without refreshing.
    const videoObj = video.toObject();
    videoObj.videoUrl = generateSignedUrl(video.publicId, 'video');

    return res.status(201).json({
      message: 'Video saved successfully',
      video: videoObj,
    });
  } catch (err) {
    return next(err);
  }
};

const updateVideo = async (req, res, next) => {
  const { courseId, sectionId, videoId } = req.params;
  const { title, description, order, hidden } = req.body;

  try {
    const course = await Course.findOne({ _id: courseId, creator: req.userId });
    if (!course) {
      return next(new ErrorHandler(404, 'Course not found or you are not the creator'));
    }

    const updates = {};
    if (title !== undefined) {
      const trimmed = title.trim();
      if (!trimmed) return next(new ErrorHandler(400, 'Video title cannot be empty'));
      updates.title = trimmed;
    }
    if (description !== undefined) updates.description = description.trim();
    if (order !== undefined) updates.order = order;
    if (hidden !== undefined) updates.hidden = Boolean(hidden);

    const video = await CourseVideo.findOneAndUpdate(
      { _id: videoId, sectionId },
      { $set: updates },
      { new: true, runValidators: true }
    ).lean();

    if (!video) {
      return next(new ErrorHandler(404, 'Video not found'));
    }

    video.videoUrl = generateSignedUrl(video.publicId, 'video');
    return res.status(200).json({ message: 'Video updated successfully', video });
  } catch (err) {
    return next(err);
  }
};

const deleteVideo = async (req, res, next) => {
  const { courseId, sectionId, videoId } = req.params;

  try {
    const course = await Course.findOne({ _id: courseId, creator: req.userId });
    if (!course) {
      return next(new ErrorHandler(404, 'Course not found or you are not the creator'));
    }

    const video = await CourseVideo.findOne({ _id: videoId, sectionId });
    if (!video) {
      return next(new ErrorHandler(404, 'Video not found'));
    }

    try {
      await deleteAsset(video.publicId, 'video', 'authenticated');
    } catch (cloudErr) {
      console.error(`Failed to delete video ${video.publicId}:`, cloudErr.message);
    }

    await Promise.all([
      Comment.deleteMany({ videoId }),
      Report.deleteMany({ videoId }),
      CourseVideo.findByIdAndDelete(videoId),
    ]);

    await reduceCreatorStorage(req.userId, video.bytes || 0);
    return res.status(200).json({ message: 'Video deleted successfully' });
  } catch (err) {
    return next(err);
  }
};

const getAdminCourseContent = async (req, res, next) => {
  const { courseId } = req.params;

  try {
    const course = await Course.findOne({ _id: courseId, creator: req.userId }).lean();
    if (!course) {
      return next(new ErrorHandler(404, 'Course not found or you are not the creator'));
    }

    const sections = await CourseSection.find({ courseId }).sort({ order: 1 }).lean();
    const sectionIds = sections.map((s) => s._id);
    const videos = sectionIds.length
      ? await CourseVideo.find({ sectionId: { $in: sectionIds } }).sort({ order: 1 }).lean()
      : [];

    const videosBySection = new Map();
    for (const video of videos) {
      const key = video.sectionId.toString();
      if (!videosBySection.has(key)) videosBySection.set(key, []);
      videosBySection.get(key).push({
        ...video,
        videoUrl: generateSignedUrl(video.publicId, 'video'),
      });
    }

    for (const section of sections) {
      section.videos = videosBySection.get(section._id.toString()) || [];
    }

    return res.status(200).json({ course, sections });
  } catch (err) {
    return next(err);
  }
};

const getUserCourseContent = async (req, res, next) => {
  const { courseId } = req.params;

  try {
    const allowed = await canAccessCourse(courseId, req.userId, req.userRole);
    if (!allowed) {
      const courseExists = await Course.exists({ _id: courseId });
      if (!courseExists) return next(new ErrorHandler(404, 'Course not found'));
      return next(new ErrorHandler(403, 'You must purchase this course to access its content'));
    }

    const course = await Course.findById(courseId).lean();
    if (!course) {
      return next(new ErrorHandler(404, 'Course not found'));
    }

    const sections = await CourseSection.find({ courseId }).sort({ order: 1 }).lean();
    const sectionIds = sections.map((s) => s._id);
    const isSuperAdmin = req.userRole === 'SuperAdmin';
    const videoFilter = isSuperAdmin
      ? { sectionId: { $in: sectionIds } }
      : { sectionId: { $in: sectionIds }, hidden: { $ne: true } };

    const videos = sectionIds.length
      ? await CourseVideo.find(videoFilter).sort({ order: 1 }).lean()
      : [];

    const videosBySection = new Map();
    for (const video of videos) {
      const key = video.sectionId.toString();
      if (!videosBySection.has(key)) videosBySection.set(key, []);
      videosBySection.get(key).push({
        _id: video._id,
        title: video.title,
        description: video.description,
        duration: video.duration,
        bytes: video.bytes,
        order: video.order,
        hidden: Boolean(video.hidden),
        videoUrl: generateSignedUrl(video.publicId, 'video'),
      });
    }

    for (const section of sections) {
      section.videos = videosBySection.get(section._id.toString()) || [];
    }

    return res.status(200).json({
      course: {
        _id: course._id,
        title: course.title,
        description: course.description,
        published: course.published,
      },
      sections,
    });
  } catch (err) {
    return next(err);
  }
};

const getVideoComments = async (req, res, next) => {
  const { courseId, sectionId, videoId } = req.params;
  const pageNum = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limitNum = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 10));
  const skip = (pageNum - 1) * limitNum;

  try {
    const allowed = await canAccessCourse(courseId, req.userId, req.userRole);
    if (!allowed) {
      return next(new ErrorHandler(403, 'You do not have access to this course discussion'));
    }

    const section = await CourseSection.exists({ _id: sectionId, courseId });
    const video = section ? await CourseVideo.exists({ _id: videoId, sectionId }) : null;
    if (!video) {
      return next(new ErrorHandler(404, 'Video not found in this course'));
    }

    const [instructorComment, totalComments] = await Promise.all([
      Comment.findOne({ videoId, userModel: { $in: ['Admin', 'SuperAdmin'] } })
        .populate('userId', 'username')
        .sort({ createdAt: 1 })
        .lean(),
      Comment.countDocuments({ videoId }),
    ]);

    const query = { videoId };
    if (instructorComment) {
      query._id = { $ne: instructorComment._id };
    }

    const comments = await Comment.find(query)
      .populate('userId', 'username')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .lean();

    const finalComments =
      instructorComment && pageNum === 1 ? [instructorComment, ...comments] : comments;

    return res.status(200).json({
      success: true,
      comments: finalComments,
      totalComments,
      hasMore: skip + comments.length < (instructorComment ? totalComments - 1 : totalComments),
    });
  } catch (err) {
    return next(err);
  }
};

const addVideoComment = async (req, res, next) => {
  const { courseId, sectionId, videoId } = req.params;
  const text = req.body.text?.trim();

  if (!text) {
    return next(new ErrorHandler(400, 'Comment text is required'));
  }

  try {
    const allowed = await canAccessCourse(courseId, req.userId, req.userRole);
    if (!allowed) {
      return next(new ErrorHandler(403, 'You must be enrolled in this course to comment'));
    }

    const section = await CourseSection.exists({ _id: sectionId, courseId });
    const video = section ? await CourseVideo.exists({ _id: videoId, sectionId }) : null;
    if (!video) {
      return next(new ErrorHandler(404, 'Video not found in this course'));
    }

    const modelMap = { User, Admin, SuperAdmin };
    const userModel = modelMap[req.userRole] ? req.userRole : 'User';
    const author = await modelMap[userModel].findById(req.userId).select('username').lean();
    if (!author) {
      return next(new ErrorHandler(404, 'Author account not found'));
    }

    const newComment = await Comment.create({
      videoId,
      userId: req.userId,
      userModel,
      text,
    });

    return res.status(201).json({
      success: true,
      comment: {
        ...newComment.toObject(),
        userId: { _id: req.userId, username: author.username },
      },
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  getUploadSignature,
  createSection,
  updateSection,
  deleteSection,
  createVideo,
  updateVideo,
  deleteVideo,
  getAdminCourseContent,
  getUserCourseContent,
  getVideoComments,
  addVideoComment,
};
