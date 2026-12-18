
/**
 * @fileoverview This file defines the database connection, Mongoose schemas, and models for the application.
 * It also includes Zod schemas for input validation.
 */

const mongoose = require('mongoose');
const z = require("zod");
const dotenv = require("dotenv");
dotenv.config();

const database = process.env.MONGO_URI;

const connectDB = async () => {
  if (mongoose.connection.readyState >= 1) {
    return;
  }
  await mongoose.connect(database);
  console.log("Connected to MongoDB.");
};

const signupSchema = z.object({
  username: z.string().trim().min(3, "Username must be at least 3 characters long").max(30, "Username must be under 30 characters"),
  password: z.string().min(6, "Password must be at least 6 characters long"),
  email: z.string().trim().toLowerCase().email("Invalid email format")
});

// --- Mongoose Schemas ---

const userSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: false, trim: true },
  password: { type: String, required: function () { return !this.googleId; }, select: false },// The password field is selected as false by default in the schema to prevent it from being returned in queries.
  email: { type: String, required: true, unique: true, trim: true },
  googleId: { type: String, unique: true, sparse: true },

  // Array of ObjectIds referencing the courses the user has enrolled in.
  enrolledCourses: [
    {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course'
    }
  ],

  wishlist: [
    {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course'
    }
  ],

  // Stores the refresh token to validate sessions.
  refreshToken: { type: String, select: false },

  // Account Status
  blocked: { type: Boolean, default: false },

  // Notification Preferences
  emailNotif: { type: Boolean, default: true },
  pushNotif: { type: Boolean, default: false }
}, { timestamps: true });

const adminSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: false, trim: true },
  password: { type: String, required: function () { return !this.googleId; }, select: false },
  email: { type: String, required: true, unique: true, trim: true },
  googleId: { type: String, unique: true, sparse: true },
  refreshToken: { type: String, select: false },
  storageUsed: { type: Number, default: 0 },
  
  // Array of ObjectIds referencing the courses the creator has enrolled in.
  enrolledCourses: [
    {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course'
    }
  ],

  wishlist: [
    {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course'
    }
  ],

  // Account Status
  blocked: { type: Boolean, default: false },

  emailNotif: { type: Boolean, default: true },
  pushNotif: { type: Boolean, default: false }
}, { timestamps: true });

const courseSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  description: { type: String, default: '' },
  price: { type: Number, required: true, min: 0 },
  image: { type: String, default: '' },
  published: { type: Boolean, default: false },

  // ObjectId of the admin who created the course.
  creator: { type: mongoose.Schema.Types.ObjectId, ref: "Admin", required: true }
}, { timestamps: true });

// Create a compound index to ensure that a course title is unique per creator.
// This prevents an admin from creating two courses with the exact same title.

courseSchema.index({ title: 1, creator: 1 }, { unique: true });

/**
 * Schema for temporarily storing user data during OTP verification.
 * Documents in this collection have a Time-To-Live (TTL) index on `createdAt`,
 * causing them to be automatically deleted from the database after 2 minutes.
 */

const verificationSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  username: { type: String, required: true, trim: true },
  password: { type: String, required: true },
  code: { type: String, required: true },
  role: { type: String, enum: ['User', 'Admin'], default: 'User' },
  createdAt: { type: Date, default: Date.now, expires: 300 }
});

const superAdminSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: false, trim: true },
  password: { type: String, required: true, select: false },
  email: { type: String, required: true, unique: true, trim: true },
  refreshToken: { type: String, select: false },
  emailNotif: { type: Boolean, default: true },
  pushNotif: { type: Boolean, default: false }
}, { timestamps: true });

const passwordResetSchema = new mongoose.Schema({
  email: { type: String, required: true, lowercase: true, trim: true },
  code: { type: String, required: true },
  role: { type: String, enum: ['User', 'Admin', 'SuperAdmin'], default: 'User' },
  createdAt: { type: Date, default: Date.now, expires: 600 }
});

const notificationSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, required: true, refPath: 'userModel' },
  userModel: { type: String, required: true, enum: ['User', 'Admin', 'SuperAdmin'] },
  title: { type: String, required: true },
  message: { type: String, required: true },
  read: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now }
});

const reportSchema = new mongoose.Schema({
  reporterId: { type: mongoose.Schema.Types.ObjectId, required: true, refPath: 'reporterModel' },
  reporterModel: { type: String, required: true, enum: ['User', 'Admin'] },
  videoId: { type: mongoose.Schema.Types.ObjectId, ref: 'CourseVideo' },
  courseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Course' },
  subject: { type: String, required: true },
  description: { type: String, required: true },
  status: { type: String, enum: ['Open', 'In Progress', 'Resolved'], default: 'Open' },
  createdAt: { type: Date, default: Date.now }
});

const courseSectionSchema = new mongoose.Schema({
  courseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
  title: { type: String, required: true },
  order: { type: Number, required: true, default: 0 }
}, { timestamps: true });

const courseVideoSchema = new mongoose.Schema({
  sectionId: { type: mongoose.Schema.Types.ObjectId, ref: 'CourseSection', required: true },
  creatorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', required: true },
  title: { type: String, required: true },
  description: { type: String, default: '' },
  videoUrl: { type: String, required: true },
  publicId: { type: String, required: true },
  bytes: { type: Number, required: true, default: 0 },
  duration: { type: Number, default: 0 },
  order: { type: Number, required: true, default: 0 },
  hidden: { type: Boolean, default: false }
}, { timestamps: true });

const commentSchema = new mongoose.Schema({
  videoId: { type: mongoose.Schema.Types.ObjectId, ref: 'CourseVideo', required: true },
  userId: { type: mongoose.Schema.Types.ObjectId, required: true, refPath: 'userModel' },
  userModel: { type: String, required: true, enum: ['User', 'Admin', 'SuperAdmin'], default: 'User' },
  text: { type: String, required: true },
  createdAt: { type: Date, default: Date.now }
});


// --- Mongoose Models ---
const User = mongoose.model('User', userSchema);
const Admin = mongoose.model('Admin', adminSchema);
const Course = mongoose.model('Course', courseSchema);
const Verification = mongoose.model('Verification', verificationSchema);
const SuperAdmin = mongoose.model('SuperAdmin', superAdminSchema);
const Notification = mongoose.model('Notification', notificationSchema);
const Report = mongoose.model('Report', reportSchema);
const CourseSection = mongoose.model('CourseSection', courseSectionSchema);
const CourseVideo = mongoose.model('CourseVideo', courseVideoSchema);
const Comment = mongoose.model('Comment', commentSchema);
const PasswordReset = mongoose.model('PasswordReset', passwordResetSchema);

module.exports = {
  connectDB,
  User,
  Admin,
  Course,
  Verification,
  SuperAdmin,
  Notification,
  Report,
  CourseSection,
  CourseVideo,
  Comment,
  PasswordReset,
  signupSchema
};
