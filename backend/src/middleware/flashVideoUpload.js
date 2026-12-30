/**
 * The promo video of the opening screen. Admin only, so it has its own rules instead of the general upload
 * list: MP4 or WebM up to 45 MB (the web server accepts 50 MB per request).
 */
const fs = require('fs');
const multer = require('multer');
const config = require('../config');
const { AppError } = require('../utils/AppError');
const { ensureUploadDirectory, handleUploadError } = require('./upload');

const MAX_VIDEO_MB = 45;
const EXTENSIONS = { 'video/mp4': '.mp4', 'video/webm': '.webm' };

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, callback) => callback(null, ensureUploadDirectory()),
    // The extension comes from the type, never from the file's name.
    filename: (_req, file, callback) => callback(null, `flash-video-${Date.now()}-${Math.round(Math.random() * 1e9)}${EXTENSIONS[file.mimetype]}`),
  }),
  limits: { fileSize: MAX_VIDEO_MB * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, callback) => (EXTENSIONS[file.mimetype]
    ? callback(null, true)
    : callback(AppError.upload('Upload an MP4 or WebM video'))),
}).single('file');

/** MP4 files carry "ftyp" at byte 4; WebM files start with the EBML marker. */
function looksLikeVideo(filePath) {
  const head = Buffer.alloc(12);
  const fd = fs.openSync(filePath, 'r');
  try {
    fs.readSync(fd, head, 0, head.length, 0);
  } finally {
    fs.closeSync(fd);
  }
  return head.toString('latin1', 4, 8) === 'ftyp' || head.readUInt32BE(0) === 0x1a45dfa3;
}

function flashVideoUpload(req, res, next) {
  upload(req, res, (error) => {
    if (error) return handleUploadError(error, req, res, next);
    if (!req.file) return next(AppError.upload('Choose a video file'));
    if (!looksLikeVideo(req.file.path)) {
      fs.rmSync(req.file.path, { force: true });
      return next(AppError.upload('This file is not an MP4 or WebM video'));
    }
    req.videoUrl = `${config.upload.publicBaseUrl.replace(/\/$/, '')}/${req.file.filename}`;
    return next();
  });
}

module.exports = { flashVideoUpload, looksLikeVideo, MAX_VIDEO_MB };
