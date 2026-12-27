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
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
]);

const ALLOWED_VIDEO_TYPES = new Set(['video/mp4', 'video/webm', 'video/quicktime']);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
    const safeBase = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${safeBase}${ext}`);
  },
});

function fileFilter(_req, file, cb) {
  if (ALLOWED_IMAGE_TYPES.has(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new AppError(400, 'INVALID_FILE_TYPE', 'Only image files (JPEG, PNG, WebP, GIF, AVIF) are supported'));
  }
}

function mediaFilter(_req, file, cb) {
  if (ALLOWED_IMAGE_TYPES.has(file.mimetype) || ALLOWED_VIDEO_TYPES.has(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new AppError(400, 'INVALID_FILE_TYPE', 'Only images and MP4/WebM/MOV videos are supported'));
  }
}

export const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 8 * 1024 * 1024 },
});

export const uploadMedia = multer({
  storage,
  fileFilter: mediaFilter,
  limits: { fileSize: 40 * 1024 * 1024, files: 10 },
});

export function detectMediaSignature(buf, { allowVideo = false } = {}) {
  if (!buf || buf.length < 12) return false;

  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return true;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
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
  // WebP: RIFF....WEBP
  if (head4 === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') return true;

  // ISO BMFF (AVIF, MP4, QuickTime MOV): 'ftyp' at offset 4
  if (buf.subarray(4, 8).toString('ascii') === 'ftyp') {
    const brand = buf.subarray(8, 12).toString('ascii');
    if (brand === 'avif' || brand === 'avis') return true;
    if (allowVideo) return true;
  }

  // WebM / Matroska: 1A 45 DF A3
  if (allowVideo && buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) {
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

export function getUploadedUrl(file) {
  if (!file) return '';
  return file.publicUrl || `/uploads/${file.filename}`;
}

export function verifyUploadedMedia({ allowVideo = false } = {}) {
  return async (req, _res, next) => {
    const files = collectUploadedFiles(req);
    if (files.length === 0) return next();

    try {
      for (const file of files) {
        const handle = await fs.promises.open(file.path, 'r');
        const buf = Buffer.alloc(16);
        try {
          const { bytesRead } = await handle.read(buf, 0, 16, 0);
          if (!detectMediaSignature(buf.subarray(0, bytesRead), { allowVideo })) {
            throw new AppError(
              400,
              'INVALID_FILE_TYPE',
              'Uploaded file content does not match a supported media format'
            );
          }
        } finally {
          await handle.close();
        }
      }

      if (isCloudinaryConfigured()) {
        ensureCloudinary();
        await Promise.all(
          files.map(async (file) => {
            try {
              const result = await cloudinary.uploader.upload(file.path, {
                folder: 'meridian-social',
                resource_type: 'auto',
              });
              file.publicUrl = result.secure_url;
            } finally {
              await fs.promises.unlink(file.path).catch(() => {});
            }
          })
        );
      } else {
        for (const file of files) {
          file.publicUrl = `/uploads/${file.filename}`;
        }
      }

      return next();
    } catch (err) {
      logger.error({ err: err.message }, 'Media verification or upload failed');
      await Promise.all(files.map((f) => fs.promises.unlink(f.path).catch(() => {})));
      return next(err);
    }
  };
}
