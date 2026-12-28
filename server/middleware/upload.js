import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { fileURLToPath } from 'url';
import { v2 as cloudinary } from 'cloudinary';
import { AppError } from '../utils/AppError.js';
import { logger } from '../utils/logger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadsDir = path.join(__dirname, '..', 'uploads');

if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
  'image/heic',
  'image/heif',
]);

const ALLOWED_VIDEO_TYPES = new Set([
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'video/x-m4v',
]);

const ALLOWED_AUDIO_TYPES = new Set([
  'audio/webm',
  'audio/ogg',
  'audio/mp4',
  'audio/x-m4a',
  'audio/m4a',
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
  'audio/aac',
]);

const storage = multer.memoryStorage();

function fileFilter(_req, file, cb) {
  if (ALLOWED_IMAGE_TYPES.has(file.mimetype)) {
    cb(null, true);
  } else {
    cb(
      new AppError(
        400,
        'INVALID_FILE_TYPE',
        'Only image files (JPEG, PNG, WebP, GIF, AVIF, HEIC) are supported'
      )
    );
  }
}

function mediaFilter(_req, file, cb) {
  const baseMime = (file.mimetype || '').split(';')[0].trim().toLowerCase();
  if (
    ALLOWED_IMAGE_TYPES.has(baseMime) ||
    ALLOWED_VIDEO_TYPES.has(baseMime) ||
    ALLOWED_AUDIO_TYPES.has(baseMime)
  ) {
    cb(null, true);
  } else {
    cb(
      new AppError(
        400,
        'INVALID_FILE_TYPE',
        'Only images, videos (MP4/WebM/MOV), and audio voice notes are supported'
      )
    );
  }
}

export const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 20 * 1024 * 1024 },
});

export const uploadMedia = multer({
  storage,
  fileFilter: mediaFilter,
  limits: { fileSize: 60 * 1024 * 1024, files: 10 },
});

export function detectMediaSignature(buf, { allowVideo = false, allowAudio = false } = {}) {
  if (!buf || buf.length < 4) return false;

  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return true;

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return true;
  }

  // GIF: GIF87a or GIF89a
  const head4 = buf.subarray(0, 4).toString('ascii');
  if (head4 === 'GIF8') return true;

  // WebP: RIFF....WEBP or WAV: RIFF....WAVE
  if (buf.length >= 12 && head4 === 'RIFF') {
    const sub4 = buf.subarray(8, 12).toString('ascii');
    if (sub4 === 'WEBP') return true;
    if (allowAudio && sub4 === 'WAVE') return true;
  }

  // ISO BMFF (AVIF, HEIC, MP4, QuickTime MOV, M4A): 'ftyp' at offset 4
  if (buf.length >= 12 && buf.subarray(4, 8).toString('ascii') === 'ftyp') {
    const brand = buf.subarray(8, 12).toString('ascii');
    if (['avif', 'avis', 'heic', 'heix', 'hevc', 'mif1', 'msf1'].includes(brand)) return true;
    if (allowVideo || allowAudio) return true;
  }

  // WebM / Matroska: 1A 45 DF A3 (used by video/webm and audio/webm voice notes)
  if ((allowVideo || allowAudio) && buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) {
    return true;
  }

  // OGG / Opus: OggS
  if (allowAudio && head4 === 'OggS') return true;

  // FLAC: fLaC
  if (allowAudio && head4 === 'fLaC') return true;

  // MP3: ID3 tag or MPEG frame sync
  if (
    allowAudio &&
    (buf.subarray(0, 3).toString('ascii') === 'ID3' ||
      (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0))
  ) {
    return true;
  }

  return false;
}

function collectUploadedFiles(req) {
  const files = [];
  if (req.file) files.push(req.file);
  if (Array.isArray(req.files)) {
    files.push(...req.files);
  } else if (req.files && typeof req.files === 'object') {
    for (const group of Object.values(req.files)) {
      if (Array.isArray(group)) files.push(...group);
    }
  }
  return files;
}

function isCloudinaryConfigured() {
  return Boolean(
    process.env.NODE_ENV !== 'test' &&
      process.env.CLOUDINARY_CLOUD_NAME?.trim() &&
      process.env.CLOUDINARY_API_KEY?.trim() &&
      process.env.CLOUDINARY_API_SECRET?.trim()
  );
}

let cloudinaryConfigured = false;
function ensureCloudinary() {
  if (cloudinaryConfigured) return;
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME.trim(),
    api_key: process.env.CLOUDINARY_API_KEY.trim(),
    api_secret: process.env.CLOUDINARY_API_SECRET.trim(),
  });
  cloudinaryConfigured = true;
}

function uploadBufferToCloudinary(buffer, resourceType = 'auto') {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: 'meridian-social', resource_type: resourceType },
      (err, result) => {
        if (err) return reject(err);
        return resolve(result);
      }
    );
    stream.end(buffer);
  });
}

export function getUploadedUrl(file) {
  if (!file) return '';
  return file.publicUrl || (file.filename ? `/uploads/${file.filename}` : '');
}

export function verifyUploadedMedia({ allowVideo = false, allowAudio = false } = {}) {
  return async (req, _res, next) => {
    const files = collectUploadedFiles(req);
    if (files.length === 0) return next();

    try {
      for (const file of files) {
        const buf = file.buffer;
        if (!detectMediaSignature(buf, { allowVideo, allowAudio })) {
          throw new AppError(
            400,
            'INVALID_FILE_TYPE',
            'Uploaded file content does not match a supported media format'
          );
        }
        const baseMime = (file.mimetype || '').split(';')[0].trim().toLowerCase();
        file.mediaKind = baseMime.startsWith('video/')
          ? 'video'
          : baseMime.startsWith('audio/')
            ? 'audio'
            : 'image';
      }

      if (isCloudinaryConfigured()) {
        ensureCloudinary();
        await Promise.all(
          files.map(async (file) => {
            const resourceType =
              file.mediaKind === 'video' || file.mediaKind === 'audio' ? 'video' : 'image';
            const result = await uploadBufferToCloudinary(file.buffer, resourceType);
            file.publicUrl = result.secure_url;
          })
        );
      } else {
        await Promise.all(
          files.map(async (file) => {
            const ext = path.extname(file.originalname || '').toLowerCase() || '.bin';
            const filename = `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;
            await fs.promises.writeFile(path.join(uploadsDir, filename), file.buffer);
            file.filename = filename;
            file.publicUrl = `/uploads/${filename}`;
          })
        );
      }

      return next();
    } catch (err) {
      logger.error({ err: err.message }, 'Media verification or upload failed');
      return next(err);
    }
  };
}
