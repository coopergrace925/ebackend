import { jest } from '@jest/globals';
import type { Request, Response, NextFunction } from 'express';
import { signUp, signIn, protectedRoutes } from '../../src/modules/auth/auth.controller.js';
import { acceptInvite } from '../../src/modules/invite/invite.controller.js';
import { prisma } from '../../Database/dbConnection.js';
import { supabase, supabaseAdmin } from '../../src/utils/supabase.js';

describe('Supabase Auth Controller Unit Tests', () => {
  let req: Partial<Request>;
  let res: Partial<Response>;
  let next: jest.Mock;
  let originalEnv: any;

  beforeEach(() => {
    req = { headers: {} };
    res = {
      status: jest.fn().mockReturnThis() as any,
      json: jest.fn() as any,
    };
    next = jest.fn();
    originalEnv = process.env.SUPABASE_URL;
    process.env.SUPABASE_URL = "https://realproject.supabase.co";
    jest.restoreAllMocks();
  });

  afterEach(() => {
    process.env.SUPABASE_URL = originalEnv;
  });

  describe('protectedRoutes with Supabase', () => {
    it('should authenticate user via Supabase and JIT-provision local record if missing', async () => {
      req.headers = { token: 'supabase-token' };

      const mockSupabaseUser = {
        id: 'supabase-uuid-123',
        email: 'jit@test.com',
        user_metadata: { name: 'JIT User' },
      };

      jest.spyOn(supabase.auth, 'getUser').mockResolvedValue({
        data: { user: mockSupabaseUser as any },
        error: null,
      } as any);

      jest.spyOn(prisma.user, 'findUnique').mockResolvedValue(null);
      
      const mockCreatedUser = {
        id: 'local-uuid-123',
        supabaseId: 'supabase-uuid-123',
        name: 'JIT User',
        email: 'jit@test.com',
        role: 'USER',
        isActive: true,
        blocked: false,
      };

      jest.spyOn(prisma.user, 'create').mockResolvedValue(mockCreatedUser as any);

      await protectedRoutes(req as any, res as Response, next as any);

      expect(supabase.auth.getUser).toHaveBeenCalledWith('supabase-token');
      expect(prisma.user.create).toHaveBeenCalled();
      expect(next).toHaveBeenCalled();
      expect((req as any).user).toEqual({
        id: 'local-uuid-123',
        email: 'jit@test.com',
        role: 'USER',
        name: 'JIT User',
      });
    });
  });

  describe('signUp with Supabase', () => {
    it('should register a new user in Supabase and create local DB record', async () => {
      req.body = { email: 'supabase-new@test.com', password: 'password123', name: 'Supabase User' };

      const mockSupabaseUser = { id: 'supabase-uuid-999', email: 'supabase-new@test.com' };
      const mockSession = { access_token: 'access-token-abc' };

      jest.spyOn(supabase.auth, 'signUp').mockResolvedValue({
        data: { user: mockSupabaseUser as any, session: mockSession as any },
        error: null,
      } as any);

      jest.spyOn(prisma.user, 'findUnique').mockResolvedValue(null);
      jest.spyOn(prisma.user, 'create').mockResolvedValue({
        id: 'local-uuid-999',
        supabaseId: 'supabase-uuid-999',
        email: 'supabase-new@test.com',
        name: 'Supabase User',
        role: 'USER',
      } as any);

      await signUp(req as Request, res as Response, next as any);

      expect(supabase.auth.signUp).toHaveBeenCalled();
      expect(prisma.user.create).toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'success',
          token: 'access-token-abc',
        })
      );
    });
  });

  describe('acceptInvite with Supabase', () => {
    it('should create user via admin API and sign in', async () => {
      req.body = { token: 'invite-token', name: 'Admin User', password: 'password123' };

      const mockInvite = {
        id: 'invite-1',
        email: 'admin-invite@test.com',
        role: 'ADMIN',
        token: 'invite-token',
        expiresAt: new Date(Date.now() + 100000),
        accepted: false,
      };

      jest.spyOn(prisma.invite, 'findUnique').mockResolvedValue(mockInvite as any);
      jest.spyOn(prisma.user, 'findUnique').mockResolvedValue(null);

      jest.spyOn(supabaseAdmin.auth.admin, 'createUser').mockResolvedValue({
        data: { user: { id: 'supabase-admin-uuid' } as any },
        error: null,
      } as any);

      jest.spyOn(prisma.user, 'create').mockResolvedValue({
        id: 'local-admin-1',
        supabaseId: 'supabase-admin-uuid',
        name: 'Admin User',
        email: 'admin-invite@test.com',
        role: 'ADMIN',
      } as any);

      jest.spyOn(prisma.invite, 'update').mockResolvedValue({} as any);

      jest.spyOn(supabase.auth, 'signInWithPassword').mockResolvedValue({
        data: { session: { access_token: 'admin-access-token', refresh_token: 'admin-refresh-token' } as any },
        error: null,
      } as any);

      await acceptInvite(req as Request, res as Response, next as any);

      expect(supabaseAdmin.auth.admin.createUser).toHaveBeenCalled();
      expect(supabase.auth.signInWithPassword).toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'success',
          accessToken: 'admin-access-token',
        })
      );
    });
  });
});
