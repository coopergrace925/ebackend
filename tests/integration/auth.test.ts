import request from 'supertest';
import express, { type Express } from 'express';
import authRouter from '../../src/modules/auth/auth.routes.js';
import { dbConnection, prisma } from '../../Database/dbConnection.js';
import { globalErrorHandling } from '../../src/middlewares/GlobalErrorHandling.js';

const app: Express = express();
app.use(express.json());
app.use('/api/auth', authRouter);
app.use(globalErrorHandling);

describe('Auth Endpoints', () => {
  beforeAll(async () => {
    await dbConnection();
  });

  afterEach(async () => {
    await prisma.user.deleteMany({ 
      where: { email: { contains: 'test' } } 
    });
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  describe('POST /api/auth/signup', () => {
    it('should register a new user', async () => {
      const res = await request(app)
        .post('/api/auth/signup')
        .send({
          name: 'Test User',
          email: 'test@test.com',
          password: 'Test123!',
        });

      expect(res.statusCode).toBe(201);
      expect(res.body).toHaveProperty('token');
      expect(res.body).toHaveProperty('user');
      expect(res.body.user.email).toBe('test@test.com');
    });

    it('should return 409 if user already exists', async () => {
      await prisma.user.create({
        data: {
          name: 'Existing User',
          email: 'test2@test.com',
          password: 'Test123!',
        }
      });

      const res = await request(app)
        .post('/api/auth/signup')
        .send({
          name: 'Test User',
          email: 'test2@test.com',
          password: 'Test123!',
        });

      expect(res.statusCode).toBe(409);
    });
  });

  describe('POST /api/auth/signin', () => {
    beforeEach(async () => {
      await request(app)
        .post('/api/auth/signup')
        .send({
          name: 'Test User',
          email: 'test3@test.com',
          password: 'Test123!',
        });
    });

    it('should sign in with valid credentials', async () => {
      const res = await request(app)
        .post('/api/auth/signin')
        .send({
          email: 'test3@test.com',
          password: 'Test123!',
        });

      expect(res.statusCode).toBe(200);
      expect(res.body).toHaveProperty('accessToken');
      expect(res.body).toHaveProperty('refreshToken');
    });

    it('should return 401 with invalid credentials', async () => {
      const res = await request(app)
        .post('/api/auth/signin')
        .send({
          email: 'test3@test.com',
          password: 'WrongPassword',
        });

      expect(res.statusCode).toBe(401);
    });
  });
});
