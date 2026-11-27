import dotenv from 'dotenv';
import path from 'path';

// Load environment variables from .env
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

export const config = {
  env: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '5000', 10),
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',

  databaseUrl: process.env.DATABASE_URL || 'postgresql://postgres:postgrespassword@localhost:5432/marketplace_db?schema=public',

  jwt: {
    secret: process.env.JWT_SECRET || 'super_secure_jwt_secret_key_change_in_production_min32chars',
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
    refreshSecret: process.env.JWT_REFRESH_SECRET || 'super_secure_refresh_secret_key_change_in_production',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '30d',
  },

  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379', 10),
    password: process.env.REDIS_PASSWORD || undefined,
    url: process.env.REDIS_URL || 'redis://localhost:6379',
  },

  elasticsearch: {
    node: process.env.ELASTICSEARCH_NODE || 'http://localhost:9200',
    username: process.env.ELASTICSEARCH_USERNAME || 'elastic',
    password: process.env.ELASTICSEARCH_PASSWORD || 'changeme',
  },

  aws: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID || 'mock_aws_access_key',
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || 'mock_aws_secret_key',
    region: process.env.AWS_REGION || 'us-east-1',
    bucketName: process.env.AWS_S3_BUCKET || process.env.AWS_S3_BUCKET_NAME || 'marketplace-product-images',
    endpoint: process.env.AWS_S3_ENDPOINT || undefined,
    useLocalStorage: process.env.USE_LOCAL_STORAGE !== 'false',
  },

  payment: {
    razorpay: {
      keyId: process.env.RAZORPAY_KEY_ID || 'rzp_test_placeholder_key_id',
      keySecret: process.env.RAZORPAY_KEY_SECRET || 'rzp_test_placeholder_secret',
      webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || 'rzp_webhook_secret_key',
    },
    stripe: {
      secretKey: process.env.STRIPE_SECRET_KEY || 'sk_test_placeholder_key',
      webhookSecret: process.env.STRIPE_WEBHOOK_SECRET || 'whsec_placeholder_secret',
      publishableKey: process.env.STRIPE_PUBLISHABLE_KEY || 'pk_test_placeholder_key',
    },
  },

  defaultCommissionRate: parseFloat(process.env.DEFAULT_COMMISSION_RATE || '10.0'),

  admin: {
    email: process.env.ADMIN_EMAIL || 'admin@marketplace.com',
    password: process.env.ADMIN_PASSWORD || 'Admin@123456',
  },
};
