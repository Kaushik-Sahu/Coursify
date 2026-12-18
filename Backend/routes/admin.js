const express = require('express');
const router = express.Router();
const adminController = require('../Controllers/adminController');
const authMiddleware = require('../Middlewares/auth');
const requireRole = require('../Middlewares/requireRole');

// Auth routes
router.post('/signup', adminController.signup);
router.post('/resend-otp', adminController.resendOtp);
router.post('/verify', adminController.verify);
router.post('/login', adminController.login);
router.post('/logout', adminController.logout);
router.post('/refresh', adminController.refresh);
router.post('/forgot-password', adminController.forgotPassword);
router.post('/reset-password', adminController.resetPassword);
router.get('/me', authMiddleware, requireRole(['Admin']), adminController.getMe);
router.put('/me/preferences', authMiddleware, requireRole(['Admin']), adminController.updatePreferences);
router.put('/me/password', authMiddleware, requireRole(['Admin']), adminController.changePassword);

// Course management routes
router.get('/courses', authMiddleware, requireRole(['Admin']), adminController.getCourses);
router.get('/courses/:courseId', authMiddleware, requireRole(['Admin']), adminController.getCourseById);
router.post('/courses', authMiddleware, requireRole(['Admin']), adminController.createCourse);
router.put('/courses/:courseId', authMiddleware, requireRole(['Admin']), adminController.updateCourse);
router.delete('/courses/:courseId', authMiddleware, requireRole(['Admin']), adminController.deleteCourse);

module.exports = router;
