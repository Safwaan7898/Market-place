import { S3Client, PutObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import fs from 'fs';
import path from 'path';
import { config } from './env';

// Local storage directory for uploads fallback
export const LOCAL_UPLOADS_DIR = path.resolve(__dirname, '../../../uploads');
if (!fs.existsSync(LOCAL_UPLOADS_DIR)) {
  fs.mkdirSync(LOCAL_UPLOADS_DIR, { recursive: true });
}

export const ALLOWED_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5MB

let s3Client: S3Client | null = null;
if (!config.aws.useLocalStorage && config.aws.accessKeyId !== 'mock_aws_access_key') {
  s3Client = new S3Client({
    region: config.aws.region,
    ...(config.aws.endpoint ? { endpoint: config.aws.endpoint, forcePathStyle: true } : {}),
    credentials: {
      accessKeyId: config.aws.accessKeyId,
      secretAccessKey: config.aws.secretAccessKey,
    },
  });
}

export interface UploadResult {
  url: string;
  key: string;
}

export async function uploadFile(
  fileBuffer: Buffer,
  filename: string,
  mimetype: string
): Promise<UploadResult> {
  // Validate MIME type
  if (!ALLOWED_IMAGE_MIME_TYPES.includes(mimetype.toLowerCase())) {
    throw new Error('Unsupported file type. Only JPEG, PNG, and WebP images are allowed.');
  }

  // Validate buffer size
  if (!fileBuffer || fileBuffer.length === 0) {
    throw new Error('Empty file uploaded.');
  }
  if (fileBuffer.length > MAX_IMAGE_SIZE_BYTES) {
    throw new Error('File exceeds maximum allowed size of 5MB.');
  }

  const safeFilename = `${Date.now()}-${filename.replace(/[^a-zA-Z0-9.-]/g, '_')}`;
  const key = `products/${safeFilename}`;

  // If real S3 or S3-compatible service is configured and not local storage mode
  if (s3Client && !config.aws.useLocalStorage) {
    const command = new PutObjectCommand({
      Bucket: config.aws.bucketName,
      Key: key,
      Body: fileBuffer,
      ContentType: mimetype,
    });
    await s3Client.send(command);

    const url = config.aws.endpoint
      ? `${config.aws.endpoint.replace(/\/$/, '')}/${config.aws.bucketName}/${key}`
      : `https://${config.aws.bucketName}.s3.${config.aws.region}.amazonaws.com/${key}`;

    return { url, key };
  }

  // Local storage fallback: save to uploads directory
  const filePath = path.join(LOCAL_UPLOADS_DIR, safeFilename);
  fs.writeFileSync(filePath, fileBuffer);
  return {
    url: `/uploads/${safeFilename}`,
    key,
  };
}

export async function deleteFile(key: string): Promise<boolean> {
  if (!key) return false;

  try {
    if (s3Client && !config.aws.useLocalStorage) {
      const command = new DeleteObjectCommand({
        Bucket: config.aws.bucketName,
        Key: key,
      });
      await s3Client.send(command);
      return true;
    }

    // Local storage fallback
    const filename = path.basename(key);
    const filePath = path.join(LOCAL_UPLOADS_DIR, filename);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
      return true;
    }
    return false;
  } catch (err) {
    console.error('Failed to delete file from storage:', err);
    return false;
  }
}
