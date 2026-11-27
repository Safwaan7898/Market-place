import { Client } from '@elastic/elasticsearch';
import { config } from './env';

class ResilientElasticsearchService {
  private client: Client | null = null;
  public isConnected = false;
  private readonly indexName = 'products';

  constructor() {
    try {
      this.client = new Client({
        node: config.elasticsearch.node,
        auth: {
          username: config.elasticsearch.username,
          password: config.elasticsearch.password,
        },
        maxRetries: 1,
        requestTimeout: 2000,
      });

      this.checkConnection();
    } catch {
      this.isConnected = false;
    }
  }

  async checkConnection(): Promise<boolean> {
    if (!this.client) return false;
    try {
      const ping = await this.client.ping();
      this.isConnected = ping;
      if (ping) {
        console.log('✅ Elasticsearch connected successfully');
        await this.ensureIndexExists();
      }
      return ping;
    } catch {
      this.isConnected = false;
      console.warn('⚠️ Elasticsearch offline. Falling back to database full-text search & filtering.');
      return false;
    }
  }

  private async ensureIndexExists() {
    if (!this.client || !this.isConnected) return;
    try {
      const exists = await this.client.indices.exists({ index: this.indexName });
      if (!exists) {
        await this.client.indices.create({
          index: this.indexName,
          body: {
            mappings: {
              properties: {
                id: { type: 'keyword' },
                name: { type: 'text', analyzer: 'standard' },
                slug: { type: 'keyword' },
                description: { type: 'text' },
                price: { type: 'float' },
                stock: { type: 'integer' },
                brand: { type: 'keyword' },
                rating: { type: 'float' },
                reviewCount: { type: 'integer' },
                vendorId: { type: 'keyword' },
                vendorName: { type: 'text' },
                categoryId: { type: 'keyword' },
                categoryName: { type: 'keyword' },
                isActive: { type: 'boolean' },
                createdAt: { type: 'date' },
              },
            },
          },
        });
        console.log(`📦 Elasticsearch index '${this.indexName}' created`);
      }
    } catch (err) {
      console.error('Error ensuring Elasticsearch index exists:', err);
    }
  }

  async indexProduct(product: any) {
    if (!this.client || !this.isConnected) return;
    try {
      await this.client.index({
        index: this.indexName,
        id: product.id,
        document: {
          id: product.id,
          name: product.name,
          slug: product.slug,
          description: product.description,
          price: product.price,
          stock: product.stock,
          brand: product.brand,
          rating: product.rating,
          reviewCount: product.reviewCount,
          vendorId: product.vendorId,
          vendorName: product.vendor?.businessName,
          categoryId: product.categoryId,
          categoryName: product.category?.name,
          isActive: product.isActive,
          createdAt: product.createdAt,
        },
      });
    } catch (err) {
      console.warn('Failed to index product in Elasticsearch:', err);
    }
  }

  async deleteProduct(productId: string) {
    if (!this.client || !this.isConnected) return;
    try {
      await this.client.delete({
        index: this.indexName,
        id: productId,
      });
    } catch {
      // Ignore if document not found
    }
  }

  async searchProducts(params: {
    query?: string;
    category?: string;
    brand?: string;
    vendorId?: string;
    minPrice?: number;
    maxPrice?: number;
    minRating?: number;
    availability?: boolean;
    sort?: string;
    page?: number;
    limit?: number;
  }) {
    if (!this.client || !this.isConnected) {
      return null; // Signals controller to use SQL / DB fallback
    }

    try {
      const mustClauses: any[] = [{ term: { isActive: true } }];

      if (params.query) {
        mustClauses.push({
          multi_match: {
            query: params.query,
            fields: ['name^3', 'brand^2', 'description', 'categoryName'],
            fuzziness: 'AUTO',
          },
        });
      }

      if (params.category) {
        mustClauses.push({
          bool: {
            should: [
              { term: { categoryId: params.category } },
              { term: { categoryName: params.category } },
            ],
          },
        });
      }

      if (params.brand) {
        mustClauses.push({ term: { brand: params.brand } });
      }

      if (params.vendorId) {
        mustClauses.push({ term: { vendorId: params.vendorId } });
      }

      if (params.availability) {
        mustClauses.push({ range: { stock: { gt: 0 } } });
      }

      const priceRange: any = {};
      if (params.minPrice !== undefined) priceRange.gte = params.minPrice;
      if (params.maxPrice !== undefined) priceRange.lte = params.maxPrice;
      if (Object.keys(priceRange).length > 0) {
        mustClauses.push({ range: { price: priceRange } });
      }

      if (params.minRating !== undefined) {
        mustClauses.push({ range: { rating: { gte: params.minRating } } });
      }

      let sortClause: any[] = [{ _score: { order: 'desc' } }];
      if (params.sort === 'price_asc') sortClause = [{ price: { order: 'asc' } }];
      else if (params.sort === 'price_desc') sortClause = [{ price: { order: 'desc' } }];
      else if (params.sort === 'rating') sortClause = [{ rating: { order: 'desc' } }];
      else if (params.sort === 'newest') sortClause = [{ createdAt: { order: 'desc' } }];

      const page = params.page || 1;
      const limit = params.limit || 12;
      const from = (page - 1) * limit;

      const response = await this.client.search({
        index: this.indexName,
        from,
        size: limit,
        query: { bool: { must: mustClauses } },
        sort: sortClause,
      });

      const total = typeof response.hits.total === 'number' 
        ? response.hits.total 
        : response.hits.total?.value || 0;

      const items = response.hits.hits.map(hit => hit._source);

      return {
        items,
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      };
    } catch (err) {
      console.warn('Elasticsearch query error, reverting to DB:', err);
      return null;
    }
  }
}

export const elasticsearch = new ResilientElasticsearchService();
