import request from 'supertest';
import express, { type Express } from 'express';
import productRouter from '../../src/modules/product/product.routes.js';
import { dbConnection, prisma } from '../../Database/dbConnection.js';
import jwt from 'jsonwebtoken';
import { globalErrorHandling } from '../../src/middlewares/GlobalErrorHandling.js';

const app: Express = express();
app.use(express.json());
app.use('/api/products', productRouter);
app.use(globalErrorHandling);

describe('Product Endpoints', () => {
  let adminToken: string, userId: string, productId: string;

  beforeAll(async () => {
    await dbConnection();
    const admin = await prisma.user.create({
      data: {
        name: 'Admin',
        email: 'admin@test.com',
        password: 'Admin123!',
        role: 'ADMIN'
      }
    });
    userId = admin.id;
    adminToken = jwt.sign({ id: admin.id, role: 'ADMIN' }, process.env.JWT_SECRET as string);
  });

  afterAll(async () => {
    await prisma.product.deleteMany({});
    await prisma.user.deleteMany({ where: { email: 'admin@test.com' } });
    await prisma.$disconnect();
  });

  describe('POST /api/products', () => {
    it('should create product as admin', async () => {
      const res = await request(app)
        .post('/api/products')
        .set('token', adminToken)
        .send({
          title: 'Test Product',
          description: 'Test Description',
          price: 99.99,
          stock: 10
        });
      
      expect(res.statusCode).toBe(201);
      expect(res.body.data).toHaveProperty('id');
      productId = res.body.data.id;
    });
  });

  describe('GET /api/products', () => {
    it('should get all products', async () => {
      const res = await request(app).get('/api/products');
      expect(res.statusCode).toBe(200);
      expect(Array.isArray(res.body.data)).toBe(true);
    });
  });

  describe('GET /api/products/:id', () => {
    it('should get single product', async () => {
      const res = await request(app).get(`/api/products/${productId}`);
      expect(res.statusCode).toBe(200);
      expect(res.body.data.title).toBe('Test Product');
    });
  });

  describe('PUT /api/products/:id', () => {
    it('should update product', async () => {
      const res = await request(app)
        .put(`/api/products/${productId}`)
        .set('token', adminToken)
        .send({ price: 89.99 });
      
      expect(res.statusCode).toBe(200);
    });
  });

  describe('DELETE /api/products/:id', () => {
    it('should delete product', async () => {
      const res = await request(app)
        .delete(`/api/products/${productId}`)
        .set('token', adminToken);
      
      expect(res.statusCode).toBe(200);
    });
  });
});
