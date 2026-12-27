import multer from 'multer';
import { ApiError } from '../utils/helpers.js';

const multerUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (!file.mimetype.startsWith('image/')) return cb(new ApiError(400, 'Only image files are allowed'));
    cb(null, true);
  }
});
// Magic-bytes check: the real file type from its first bytes, not the
// client-supplied mimetype. SVG is rejected (can carry script -> XSS).
const detectImageType = (buf) => {
  if (!buf || buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf.subarray(0, 6).toString('ascii').startsWith('GIF8')) return 'image/gif';
  if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') return 'image/webp';
  if (buf.subarray(4, 8).toString('ascii') === 'ftyp' && ['avif', 'avis'].includes(buf.subarray(8, 12).toString('ascii'))) return 'image/avif';
  if (buf[0] === 0x42 && buf[1] === 0x4d) return 'image/bmp';
  return null;
};
export const validateImageMagic = (req, res, next) => {
  if (!req.file) return next();
  const detected = detectImageType(req.file.buffer);
  if (!detected) return next(new ApiError(400, 'Invalid image file. Only JPG, PNG, GIF, WebP, AVIF or BMP images are allowed'));
  req.file.mimetype = detected; // trust bytes, not the client header
  next();
};
// Drop-in replacement for upload.single(field) with magic-bytes validation.
export const upload = { single: (field) => [multerUpload.single(field), validateImageMagic] };
export const notFound = (req, res, next) => res.status(404).json({ success: false, message: `Route not found: ${req.originalUrl}` });
export const errorHandler = (err, req, res, next) => {
  if (process.env.NODE_ENV !== 'production') console.error(err); else console.error(err.name, err.statusCode || 500); // no personal data/stack in prod logs
  let status = err.statusCode || 500;
  let message = err.message || 'Server error';
  if (err.code === 11000) { status = 409; message = `Duplicate value for ${Object.keys(err.keyValue || {}).join(', ')}`; }
  if (err.name === 'ValidationError') { status = 400; message = Object.values(err.errors).map(e => e.message).join(', '); }
  if (err.name === 'CastError') { status = 400; message = 'Invalid id format'; }
  if (status >= 500 && process.env.NODE_ENV === 'production') message = 'Something went wrong. Please try again later.'; // andar ki detail bahar nahi
  res.status(status).json({ success: false, message });
};
