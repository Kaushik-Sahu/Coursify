const cloudinary = require('cloudinary').v2;
const dotenv = require('dotenv');
dotenv.config();

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

function deliveryTypeFor(resourceType) {
  // Thumbnails are public CDN assets; paid videos stay authenticated behind signed URLs.
  return resourceType === 'video' ? 'authenticated' : 'upload';
}

function generateSignature(resourceType) {
  const maxVideoSizeMB = parseInt(process.env.MAX_VIDEO_SIZE_MB, 10) || 500;
  const maxThumbnailSizeMB = parseInt(process.env.MAX_THUMBNAIL_SIZE_MB, 10) || 10;

  const timestamp = Math.floor(Date.now() / 1000);
  const folder = 'coursify/temp';
  const type = deliveryTypeFor(resourceType);

  const paramsToSign = { folder, timestamp, type };
  if (resourceType === 'video') {
    paramsToSign.eager = 'sp_auto';
  }

  const signature = cloudinary.utils.api_sign_request(
    paramsToSign,
    process.env.CLOUDINARY_API_SECRET
  );

  const maxFileSize =
    resourceType === 'video'
      ? maxVideoSizeMB * 1024 * 1024
      : maxThumbnailSizeMB * 1024 * 1024;

  return {
    signature,
    timestamp,
    type,
    api_key: process.env.CLOUDINARY_API_KEY,
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    folder,
    resource_type: resourceType,
    max_file_size: maxFileSize,
  };
}

function extractCloudinaryInfo(url) {
  if (!url || !url.includes('cloudinary.com')) return null;
  const uploadMarker = url.includes('/authenticated/') ? '/authenticated/' : '/upload/';
  const index = url.indexOf(uploadMarker);
  if (index === -1) return null;

  let pathAfter = url.substring(index + uploadMarker.length).split('?')[0];
  // Strip signature segment if present (e.g. s--xxxx--/)
  pathAfter = pathAfter.replace(/^s--[^/]+--\//, '');
  // Strip version segment if present (e.g. v1234567890/)
  pathAfter = pathAfter.replace(/^v\d+\//, '');

  const lastDot = pathAfter.lastIndexOf('.');
  const publicId = lastDot > -1 ? pathAfter.substring(0, lastDot) : pathAfter;
  if (!publicId) return null;

  return {
    publicId,
    type: uploadMarker === '/authenticated/' ? 'authenticated' : 'upload',
  };
}

async function moveAsset(tempPublicId, permanentFolder, resourceType, type) {
  const filename = tempPublicId.split('/').pop();
  const newPublicId = `${permanentFolder}/${filename}`;
  const assetType = type || deliveryTypeFor(resourceType);

  const result = await cloudinary.uploader.rename(tempPublicId, newPublicId, {
    resource_type: resourceType,
    type: assetType,
  });

  try {
    await cloudinary.api.update(newPublicId, {
      asset_folder: permanentFolder,
      resource_type: resourceType,
      type: assetType,
    });
  } catch (err) {
    // Accounts on fixed-folder mode don't need asset_folder updated.
    console.log('[Cloudinary] asset_folder update skipped:', err.message);
  }

  return result;
}

async function deleteAsset(publicId, resourceType, type) {
  const assetType = type || deliveryTypeFor(resourceType);
  return cloudinary.uploader.destroy(publicId, {
    resource_type: resourceType,
    type: assetType,
  });
}

async function deleteFolder(folderPath) {
  return cloudinary.api.delete_folder(folderPath);
}

function generateSignedUrl(publicId, resourceType) {
  const expiresAt = Math.floor(Date.now() / 1000) + 7200; // 2 hours

  if (resourceType === 'video') {
    return cloudinary.url(publicId, {
      resource_type: 'video',
      type: 'authenticated',
      sign_url: true,
      secure: true,
      expires_at: expiresAt,
      format: 'mp4',
    });
  }

  return cloudinary.url(publicId, {
    type: 'authenticated',
    sign_url: true,
    secure: true,
    expires_at: expiresAt,
  });
}

async function cleanupTempByType(resourceType, type, cutoffMs) {
  const result = await cloudinary.api.resources({
    resource_type: resourceType,
    type,
    prefix: 'coursify/temp',
    max_results: 100,
  });

  let deleted = 0;
  for (const resource of result.resources || []) {
    const createdAt = new Date(resource.created_at).getTime();
    if (Date.now() - createdAt > cutoffMs) {
      await cloudinary.uploader.destroy(resource.public_id, {
        resource_type: resourceType,
        type,
      });
      deleted++;
    }
  }
  return deleted;
}

async function cleanupTempFolder() {
  const twentyFourHours = 24 * 60 * 60 * 1000;
  try {
    const [imagesDeleted, legacyImagesDeleted, videosDeleted] = await Promise.all([
      cleanupTempByType('image', 'upload', twentyFourHours).catch(() => 0),
      cleanupTempByType('image', 'authenticated', twentyFourHours).catch(() => 0),
      cleanupTempByType('video', 'authenticated', twentyFourHours).catch(() => 0),
    ]);
    console.log(
      `[Cloudinary Cleanup] Removed ${imagesDeleted + legacyImagesDeleted} temp image(s) and ${videosDeleted} temp video(s).`
    );
  } catch (err) {
    console.error('[Cloudinary Cleanup] Error:', err.message);
  }
}

module.exports = {
  generateSignature,
  extractCloudinaryInfo,
  moveAsset,
  deleteAsset,
  deleteFolder,
  generateSignedUrl,
  cleanupTempFolder,
};
