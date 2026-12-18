const { Course, CourseSection, CourseVideo, Comment, Report, Admin, User } = require('../database/db');
const { deleteAsset, deleteFolder, extractCloudinaryInfo } = require('./cloudinary');

// Cascades deletion of a course, its sections/videos/comments/reports, Cloudinary media, and enrollments.
async function deleteCourseWithAssets(course) {
  const sections = await CourseSection.find({ courseId: course._id }).select('_id').lean();
  const sectionIds = sections.map((sec) => sec._id);

  const videos = sectionIds.length
    ? await CourseVideo.find({ sectionId: { $in: sectionIds } }).lean()
    : [];
  const videoIds = videos.map((v) => v._id);

  let totalBytesFreed = 0;
  for (const video of videos) {
    try {
      await deleteAsset(video.publicId, 'video', 'authenticated');
    } catch (err) {
      console.error(`Failed to delete video ${video.publicId}:`, err.message);
    }
    totalBytesFreed += video.bytes || 0;
  }

  await Promise.all([
    videoIds.length ? Comment.deleteMany({ videoId: { $in: videoIds } }) : Promise.resolve(),
    sectionIds.length ? CourseVideo.deleteMany({ sectionId: { $in: sectionIds } }) : Promise.resolve(),
    CourseSection.deleteMany({ courseId: course._id }),
    Report.deleteMany({ courseId: course._id }),
    User.updateMany(
      { $or: [{ enrolledCourses: course._id }, { wishlist: course._id }] },
      { $pull: { enrolledCourses: course._id, wishlist: course._id } }
    ),
    Admin.updateMany(
      { $or: [{ enrolledCourses: course._id }, { wishlist: course._id }] },
      { $pull: { enrolledCourses: course._id, wishlist: course._id } }
    ),
  ]);

  if (videos.length) {
    deleteFolder(`coursify/courses/${course._id}`).catch((err) => {
      console.error(`Failed to delete folder for course ${course._id}:`, err.message);
    });
  }

  if (totalBytesFreed > 0 && course.creator) {
    const creator = await Admin.findById(course.creator).select('storageUsed');
    if (creator) {
      creator.storageUsed = Math.max(0, (creator.storageUsed || 0) - totalBytesFreed);
      await creator.save();
    }
  }

  const imageInfo = extractCloudinaryInfo(course.image);
  if (imageInfo) {
    deleteAsset(imageInfo.publicId, 'image', imageInfo.type).catch((err) => {
      console.error('Failed to delete course thumbnail:', err.message);
    });
  }

  await Course.findByIdAndDelete(course._id);
}

module.exports = { deleteCourseWithAssets };
