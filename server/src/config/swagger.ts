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
        responses: {
          201: { description: 'Registration successful' },
        },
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
        responses: {
          200: { description: 'Login successful' },
        },
      },
    },
    '/api/products': {
      get: {
        summary: 'Search & filter products with Elasticsearch / DB',
        tags: ['Products'],
        parameters: [
          { name: 'q', in: 'query', schema: { type: 'string' } },
          { name: 'category', in: 'query', schema: { type: 'string' } },
          { name: 'brand', in: 'query', schema: { type: 'string' } },
          { name: 'minPrice', in: 'query', schema: { type: 'number' } },
          { name: 'maxPrice', in: 'query', schema: { type: 'number' } },
          { name: 'sort', in: 'query', schema: { type: 'string', enum: ['price_asc', 'price_desc', 'rating', 'newest', 'popularity'] } },
        ],
        responses: {
          200: { description: 'List of matching products' },
        },
      },
    },
    '/api/cart': {
      get: {
        summary: 'Get shopping cart cached in Redis',
        tags: ['Cart'],
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: 'Cart content with calculated subtotals' },
        },
      },
    },
    '/api/orders/checkout': {
      post: {
        summary: 'Checkout cart and create multi-vendor orders with stock decrement',
        tags: ['Orders'],
        security: [{ bearerAuth: [] }],
        responses: {
          201: { description: 'Order created with payment details' },
        },
      },
    },
    '/api/admin/analytics': {
      get: {
        summary: 'Real-time marketplace revenue, commission, and order analytics',
        tags: ['Admin'],
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: 'Platform statistics' },
        },
      },
    },
  },
};
