import { jest } from '@jest/globals';
import { ApiFeatures } from '../../src/utils/ApiFeatures.js';

interface MockPrismaModel {
  findMany: jest.Mock;
}

describe('ApiFeatures', () => {
  let mockPrismaModel: MockPrismaModel;

  beforeEach(() => {
    mockPrismaModel = {
      findMany: jest.fn(() => Promise.resolve([]))
    };
  });

  describe('pagination', () => {
    it('should apply pagination', async () => {
      const queryString = { page: '2' };
      const api = new ApiFeatures(mockPrismaModel, queryString);
      api.pagination();
      
      expect(api.prismaOptions.skip).toBe(3);
      expect(api.prismaOptions.take).toBe(3);
    });

    it('should use default values', async () => {
      const api = new ApiFeatures(mockPrismaModel, {});
      api.pagination();
      
      expect(api.prismaOptions.skip).toBe(0);
      expect(api.prismaOptions.take).toBe(3);
    });
  });

  describe('filteration', () => {
    it('should filter by exact match', async () => {
      const queryString = { price: '100' };
      const api = new ApiFeatures(mockPrismaModel, queryString);
      api.filteration();
      
      expect(api.prismaOptions.where.price).toBe('100');
    });

    it('should handle comparison operators', async () => {
      const queryString = { price: { gte: '50', lte: '100' } };
      const api = new ApiFeatures(mockPrismaModel, queryString);
      api.filteration();
      
      expect(api.prismaOptions.where.price).toEqual({ gte: '50', lte: '100' });
    });
  });

  describe('sort', () => {
    it('should sort by field ascending', async () => {
      const queryString = { sort: 'price' };
      const api = new ApiFeatures(mockPrismaModel, queryString);
      api.sort();
      
      expect(api.prismaOptions.orderBy.price).toBe('asc');
    });

    it('should sort descending', async () => {
      const queryString = { sort: '-price' };
      const api = new ApiFeatures(mockPrismaModel, queryString);
      api.sort();
      
      expect(api.prismaOptions.orderBy.price).toBe('desc');
    });
  });

  describe('fields', () => {
    it('should select specific fields', async () => {
      const queryString = { fields: 'name,price' };
      const api = new ApiFeatures(mockPrismaModel, queryString);
      api.fields();
      
      expect(api.prismaOptions.select).toEqual({ name: true, price: true });
    });
  });

  describe('search', () => {
    it('should search by keyword', async () => {
      const queryString = { keyword: 'laptop' };
      const api = new ApiFeatures(mockPrismaModel, queryString);
      api.search();
      
      expect(api.prismaOptions.where.OR).toBeDefined();
      expect(api.prismaOptions.where.OR.length).toBeGreaterThan(0);
    });
  });

  describe('prismaQuery', () => {
    it('should execute Prisma query with options', async () => {
      const api = new ApiFeatures(mockPrismaModel, {});
      await api.prismaQuery();
      
      expect(mockPrismaModel.findMany).toHaveBeenCalled();
    });
  });
});
