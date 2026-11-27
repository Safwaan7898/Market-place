export const swaggerDocument = {
  openapi: '3.0.0',
  info: {
    title: 'Nexvia Multi-Vendor Marketplace API',
    version: '1.0.0',
    description: 'Enterprise REST API documentation for Multi-Vendor E-Commerce Marketplace platform.',
    contact: {
      name: 'Nexvia Platform Engineering',
      email: 'engineering@nexvia-marketplace.com',
    },
  },
  servers: [
    {
      url: 'http://localhost:5000',
      description: 'Local Development Server',
    },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
  },
  paths: {
    '/api/auth/register': {
      post: {
        summary: 'Register new customer or vendor account',
        tags: ['Authentication'],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  name: { type: 'string' },
                  email: { type: 'string' },
                  password: { type: 'string' },
                  role: { type: 'string', enum: ['CUSTOMER', 'VENDOR'] },
                  businessName: { type: 'string' },
                },
              },
            },
          },
        },
        responses: { 201: { description: 'Registration successful' } },
      },
    },
    '/api/auth/login': {
      post: {
        summary: 'Login user and receive JWT bearer token',
        tags: ['Authentication'],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  email: { type: 'string' },
                  password: { type: 'string' },
                },
              },
            },
          },
        },
        responses: { 200: { description: 'Login successful' } },
      },
    },
    '/api/vendors/onboarding': {
      post: {
        summary: 'Submit vendor onboarding information',
        tags: ['Vendors'],
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  businessName: { type: 'string' },
                  businessDescription: { type: 'string' },
                  phone: { type: 'string' },
                  businessEmail: { type: 'string' },
                  address: { type: 'string' },
                  city: { type: 'string' },
                  state: { type: 'string' },
                  pincode: { type: 'string' },
                },
              },
            },
          },
        },
        responses: { 201: { description: 'Onboarding submitted (PENDING approval)' } },
      },
    },
    '/api/vendors/profile': {
      get: {
        summary: 'Get vendor profile and status',
        tags: ['Vendors'],
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Vendor profile details' } },
      },
      put: {
        summary: 'Update vendor profile',
        tags: ['Vendors'],
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Profile updated' } },
      },
    },
    '/api/admin/vendors': {
      get: {
        summary: 'List all vendors with onboarding & approval status',
        tags: ['Admin'],
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'List of vendors' } },
      },
    },
    '/api/admin/vendors/{id}': {
      get: {
        summary: 'Get specific vendor profile and details',
        tags: ['Admin'],
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Vendor details' } },
      },
    },
    '/api/admin/vendors/{id}/approve': {
      put: {
        summary: 'Approve a pending vendor',
        tags: ['Admin'],
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Vendor approved' } },
      },
    },
    '/api/admin/vendors/{id}/reject': {
      put: {
        summary: 'Reject a pending vendor',
        tags: ['Admin'],
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Vendor rejected' } },
      },
    },
    '/api/admin/vendors/{id}/suspend': {
      put: {
        summary: 'Suspend an approved vendor',
        tags: ['Admin'],
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Vendor suspended' } },
      },
    },
    '/api/categories': {
      get: {
        summary: 'List active product categories',
        tags: ['Categories'],
        responses: { 200: { description: 'List of categories' } },
      },
    },
    '/api/admin/categories': {
      post: {
        summary: 'Create new product category',
        tags: ['Admin', 'Categories'],
        security: [{ bearerAuth: [] }],
        responses: { 201: { description: 'Category created' } },
      },
    },
    '/api/admin/categories/{id}': {
      put: {
        summary: 'Update category details',
        tags: ['Admin', 'Categories'],
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Category updated' } },
      },
      delete: {
        summary: 'Delete or deactivate category',
        tags: ['Admin', 'Categories'],
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Category deactivated/deleted' } },
      },
    },
    '/api/products': {
      get: {
        summary: 'Search & filter products with server-side pagination',
        tags: ['Products'],
        parameters: [
          { name: 'query', in: 'query', schema: { type: 'string' } },
          { name: 'category', in: 'query', schema: { type: 'string' } },
          { name: 'brand', in: 'query', schema: { type: 'string' } },
          { name: 'minPrice', in: 'query', schema: { type: 'number' } },
          { name: 'maxPrice', in: 'query', schema: { type: 'number' } },
          { name: 'page', in: 'query', schema: { type: 'integer' } },
          { name: 'limit', in: 'query', schema: { type: 'integer' } },
        ],
        responses: { 200: { description: 'List of matching products' } },
      },
      post: {
        summary: 'Create product (Approved Vendors only)',
        tags: ['Products'],
        security: [{ bearerAuth: [] }],
        responses: { 201: { description: 'Product created' } },
      },
    },
    '/api/products/{id}': {
      get: {
        summary: 'Get product details by ID or slug',
        tags: ['Products'],
        responses: { 200: { description: 'Product details' } },
      },
      put: {
        summary: 'Update product (Owner Vendor or Admin)',
        tags: ['Products'],
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Product updated' } },
      },
      delete: {
        summary: 'Deactivate / Soft-delete product (Owner Vendor or Admin)',
        tags: ['Products'],
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Product deactivated' } },
      },
    },
    '/api/products/{id}/images': {
      post: {
        summary: 'Upload and attach product images to S3',
        tags: ['Products', 'Images'],
        security: [{ bearerAuth: [] }],
        responses: { 201: { description: 'Images attached' } },
      },
    },
    '/api/products/{id}/images/{imageId}': {
      delete: {
        summary: 'Delete product image from storage and database',
        tags: ['Products', 'Images'],
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Image deleted' } },
      },
    },
    '/api/products/{id}/images/{imageId}/primary': {
      put: {
        summary: 'Set primary product image',
        tags: ['Products', 'Images'],
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Primary image set' } },
      },
    },
  },
};
