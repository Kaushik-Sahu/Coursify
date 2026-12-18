const express = require('express');
const router = express.Router();
const userController = require('../Controllers/userController');
const contentController = require('../Controllers/contentController');
const authMiddleware = require('../Middlewares/auth');
const optionalAuth = require('../Middlewares/optionalAuth');
const requireRole = require('../Middlewares/requireRole');

// Auth routes
router.post('/signup', userController.signup);
router.post('/resend-otp', userController.resendOtp);
router.post('/check-username', userController.checkUsername);
router.post('/check-email', userController.checkEmail);
router.post('/verify', userController.verify);
router.post('/login', userController.login);
router.post('/logout', userController.logout);
router.post('/refresh', userController.refresh);
router.post('/forgot-password', userController.forgotPassword);
router.post('/reset-password', userController.resetPassword);
router.get('/me', authMiddleware, requireRole(['User']), userController.getMe);
router.put('/me/preferences', authMiddleware, requireRole(['User']), userController.updatePreferences);
router.put('/me/password', authMiddleware, requireRole(['User']), userController.changePassword);

// Course routes
router.get('/courses', optionalAuth, userController.getCourses);
router.get('/courses/:courseId', optionalAuth, userController.getCourseById);
router.post('/courses/:courseId', authMiddleware, userController.purchaseCourse);
router.get('/purchasedCourses', authMiddleware, userController.purchasedCourses);
router.get('/wishlist', authMiddleware, userController.getWishlist);
router.post('/wishlist/:courseId', authMiddleware, userController.toggleWishlist);
router.get('/courses/:courseId/content', authMiddleware, contentController.getUserCourseContent);

// Reporting
router.post('/report', authMiddleware, userController.submitReport);

module.exports = router;
