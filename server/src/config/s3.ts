import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import fs from 'fs';
import path from 'path';
import { config } from './env';

// Local storage directory for uploads fallback
export const LOCAL_UPLOADS_DIR = path.resolve(__dirname, '../../../uploads');
if (!fs.existsSync(LOCAL_UPLOADS_DIR)) {
  fs.mkdirSync(LOCAL_UPLOADS_DIR, { recursive: true });
}

let s3Client: S3Client | null = null;
if (!config.aws.useLocalStorage && config.aws.accessKeyId !== 'mock_aws_access_key') {
  s3Client = new S3Client({
    region: config.aws.region,
    credentials: {
      accessKeyId: config.aws.accessKeyId,
      secretAccessKey: config.aws.secretAccessKey,
    },
  });
}

export async function uploadFile(
  fileBuffer: Buffer,
  filename: string,
  mimetype: string
): Promise<string> {
  // If S3 is configured and not local storage mode
  if (s3Client && !config.aws.useLocalStorage) {
    const key = `products/${Date.now()}-${filename}`;
    const command = new PutObjectCommand({
      Bucket: config.aws.bucketName,
      Key: key,
      Body: fileBuffer,
      ContentType: mimetype,
    });
    await s3Client.send(command);
    return `https://${config.aws.bucketName}.s3.${config.aws.region}.amazonaws.com/${key}`;
  }

  // Local storage fallback: save to uploads directory
  const safeFilename = `${Date.now()}-${filename.replace(/[^a-zA-Z0-9.-]/g, '_')}`;
  const filePath = path.join(LOCAL_UPLOADS_DIR, safeFilename);
  fs.writeFileSync(filePath, fileBuffer);
  return `/uploads/${safeFilename}`;
}
