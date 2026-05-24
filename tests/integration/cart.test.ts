import request from 'supertest';
import express, { type Express } from 'express';
import cartRouter from '../../src/modules/cart/cart.routes.js';
import { dbConnection, prisma } from '../../Database/dbConnection.js';
import jwt from 'jsonwebtoken';
import { globalErrorHandling } from '../../src/middlewares/GlobalErrorHandling.js';

const app: Express = express();
app.use(express.json());
app.use('/api/cart', cartRouter);
app.use(globalErrorHandling);

describe('Cart Endpoints', () => {
  let userToken: string, userId: string, productId: string, categoryId: string, subcategoryId: string, brandId: string;

  beforeAll(async () => {
    await dbConnection();
    
    const category = await prisma.category.create({ data: { name: 'Test Category' } });
    categoryId = category.id;
    
    const subcategory = await prisma.subcategory.create({ 
      data: { name: 'Test Subcategory', categoryId } 
    });
    subcategoryId = subcategory.id;
    
    const brand = await prisma.brand.create({ data: { name: 'Test Brand' } });
    brandId = brand.id;

    const user = await prisma.user.create({
      data: {
        name: 'User',
        email: 'cartuser@test.com',
        password: 'User123!'
      }
    });
    userId = user.id;
    userToken = jwt.sign({ id: user.id }, process.env.JWT_SECRET as string);

    const product = await prisma.product.create({
      data: {
        title: 'Cart Product',
        description: 'Test product',
        price: 50,
        quantity: 100,
        categoryId,
        subcategoryId,
        brandId
      }
    });
    productId = product.id;
  });

  afterAll(async () => {
    await prisma.cartItem.deleteMany({});
    await prisma.cart.deleteMany({});
    await prisma.product.deleteMany({ where: { title: 'Cart Product' } });
    await prisma.user.deleteMany({ where: { email: 'cartuser@test.com' } });
    await prisma.subcategory.deleteMany({ where: { name: 'Test Subcategory' } });
    await prisma.category.deleteMany({ where: { name: 'Test Category' } });
    await prisma.brand.deleteMany({ where: { name: 'Test Brand' } });
    await prisma.$disconnect();
  });

  describe('POST /api/cart', () => {
    it('should add item to cart', async () => {
      const res = await request(app)
        .post('/api/cart')
        .set('token', userToken)
        .send({ productId, quantity: 2 });
      
      expect(res.statusCode).toBe(200);
    });
  });

  describe('GET /api/cart', () => {
    it('should get user cart', async () => {
      const res = await request(app)
        .get('/api/cart')
        .set('token', userToken);
      
      expect(res.statusCode).toBe(200);
    });
  });

  describe('DELETE /api/cart', () => {
    it('should clear cart', async () => {
      const res = await request(app)
        .delete('/api/cart')
        .set('token', userToken);
      
      expect(res.statusCode).toBe(200);
    });
  });
});
