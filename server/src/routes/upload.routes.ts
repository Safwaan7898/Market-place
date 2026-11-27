import { Router, Request, Response, NextFunction } from 'express';
import multer from 'multer';
import { uploadFile } from '../config/s3';
import { requireAuth } from '../middleware/auth.middleware';

const router = Router();

// Configure Multer in-memory storage for file validation
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB max
  },
  fileFilter: (req, file, cb) => {
    if (!file.mimetype.startsWith('image/')) {
      cb(new Error('Only image files (JPEG, PNG, WEBP, GIF) are allowed'));
      return;
    }
    cb(null, true);
  },
});

router.post(
  '/',
  requireAuth,
  upload.single('image'),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.file) {
        res.status(400).json({ success: false, message: 'No image file uploaded' });
        return;
      }

      const uploadResult = await uploadFile(
        req.file.buffer,
        req.file.originalname,
        req.file.mimetype
      );

      res.status(201).json({
        success: true,
        message: 'Image uploaded successfully',
        data: { url: uploadResult.url, key: uploadResult.key },
      });
    } catch (err) {
      next(err);
    }
  }
);

// Multiple image upload endpoint
router.post(
  '/multiple',
  requireAuth,
  upload.array('images', 5),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const files = req.files as Express.Multer.File[];
      if (!files || files.length === 0) {
        res.status(400).json({ success: false, message: 'No image files uploaded' });
        return;
      }

      const uploadPromises = files.map(file =>
        uploadFile(file.buffer, file.originalname, file.mimetype)
      );
      const results = await Promise.all(uploadPromises);

      res.status(201).json({
        success: true,
        message: 'Images uploaded successfully',
        data: {
          images: results,
          urls: results.map(r => r.url),
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
