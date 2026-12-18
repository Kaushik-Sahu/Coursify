const express = require('express');
const router = express.Router();
const superAdminController = require('../Controllers/superAdminController');
const superAdminAuth = require('../Middlewares/superAdminAuth');

// Auth routes (no signup route — created via seed or elevation only)
router.post('/login', superAdminController.login);
router.post('/logout', superAdminController.logout);
router.post('/refresh', superAdminController.refresh);
router.post('/forgot-password', superAdminController.forgotPassword);
router.post('/reset-password', superAdminController.resetPassword);

// Profile & preferences
router.get('/me', superAdminAuth, superAdminController.getMe);
router.put('/me/preferences', superAdminAuth, superAdminController.updatePreferences);
router.put('/me/password', superAdminAuth, superAdminController.changePassword);

// Stats & elevation
router.get('/stats', superAdminAuth, superAdminController.getStats);
router.post('/elevate', superAdminAuth, superAdminController.elevateToSuperAdmin);

// User management
router.get('/users', superAdminAuth, superAdminController.getUsers);
router.get('/users/:userId', superAdminAuth, superAdminController.getUserDetail);
router.put('/users/:userId/block', superAdminAuth, superAdminController.toggleBlockUser);
router.post('/users/:userId/grant-course', superAdminAuth, superAdminController.grantCourseAccess);
router.delete('/users/:userId/revoke-course/:courseId', superAdminAuth, superAdminController.revokeCourseAccess);
router.delete('/user/:id', superAdminAuth, superAdminController.deleteUser);

// Creator management
router.get('/creators', superAdminAuth, superAdminController.getCreators);
router.get('/creators/:creatorId', superAdminAuth, superAdminController.getCreatorDetail);
router.put('/creators/:creatorId/block', superAdminAuth, superAdminController.toggleBlockCreator);
router.delete('/creator/:id', superAdminAuth, superAdminController.deleteCreator);

// Course management (keep /courses/all before parameterized routes)
router.get('/courses/all', superAdminAuth, superAdminController.getAllCoursesForGrant);
router.get('/courses', superAdminAuth, superAdminController.getCourses);
router.put('/courses/:id/toggle-publish', superAdminAuth, superAdminController.toggleCoursePublish);
router.post('/courses/:id/message', superAdminAuth, superAdminController.messageCourseParticipants);
router.put('/videos/:videoId/toggle-hide', superAdminAuth, superAdminController.toggleVideoHideByAdmin);
router.delete('/courses/:id', superAdminAuth, superAdminController.deleteCourse);

// Report management
router.get('/reports', superAdminAuth, superAdminController.getReports);
router.put('/reports/:id/status', superAdminAuth, superAdminController.updateReportStatus);
router.post('/reports/:id/email', superAdminAuth, superAdminController.sendReportEmail);
router.put('/reports/:reportId/video/toggle-block', superAdminAuth, superAdminController.toggleBlockVideo);
router.delete('/reports/:reportId/video', superAdminAuth, superAdminController.deleteReportedVideo);

module.exports = router;
