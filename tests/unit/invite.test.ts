import { jest } from '@jest/globals';
import type { Request, Response, NextFunction } from 'express';
import { createInvite, acceptInvite, listInvites, revokeInvite } from '../../src/modules/invite/invite.controller.js';
import { prisma } from '../../Database/dbConnection.js';
import { eventBus } from '../../src/utils/eventBus.js';
import { supabase, supabaseAdmin } from '../../src/utils/supabase.js';

describe('Invite Controller Unit Tests', () => {
  let req: Partial<Request>;
  let res: Partial<Response>;
  let next: jest.Mock;

  beforeEach(() => {
    req = {};
    res = {
      status: jest.fn().mockReturnThis() as any,
      json: jest.fn() as any,
    };
    next = jest.fn();
    jest.restoreAllMocks();
  });

  describe('createInvite', () => {
    it('should return 409 if user with same email exists', async () => {
      req.body = { email: 'existing@admin.com', role: 'ADMIN' };
      
      jest.spyOn(prisma.user, 'findUnique').mockResolvedValue({ id: '1' } as any);

      await createInvite(req as Request, res as Response, next as any);

      expect(next).toHaveBeenCalled();
      const error = next.mock.calls[0][0] as any;
      expect(error.statuscode).toBe(409);
    });

    it('should create invite and emit event if valid', async () => {
      req.body = { email: 'new@admin.com', role: 'ADMIN' };

      jest.spyOn(prisma.user, 'findUnique').mockResolvedValue(null);
      jest.spyOn(prisma.invite, 'findUnique').mockResolvedValue(null);
      jest.spyOn(prisma.invite, 'create').mockResolvedValue({
        id: 'invite-123',
        email: 'new@admin.com',
        role: 'ADMIN',
        token: 'token123',
        expiresAt: new Date(),
        accepted: false,
      } as any);

      const emitSpy = jest.spyOn(eventBus, 'emit');

      await createInvite(req as Request, res as Response, next as any);

      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'success',
          data: expect.objectContaining({
            email: 'new@admin.com',
          }),
        })
      );
      expect(emitSpy).toHaveBeenCalledWith('invite.created', expect.any(Object));
    });
  });

  describe('acceptInvite', () => {
    let originalEnv: any;

    beforeEach(() => {
      originalEnv = process.env.SUPABASE_URL;
    });

    afterEach(() => {
      process.env.SUPABASE_URL = originalEnv;
    });

    it('should return 400 if invite token is invalid or expired', async () => {
      req.body = { token: 'invalid-token', name: 'New Admin', password: 'password123' };

      jest.spyOn(prisma.invite, 'findUnique').mockResolvedValue(null);

      await acceptInvite(req as Request, res as Response, next as any);

      expect(next).toHaveBeenCalled();
      const error = next.mock.calls[0][0] as any;
      expect(error.message).toContain('Invalid or expired');
    });

    it('should create admin user and mark invite accepted if valid (fallback/test path)', async () => {
      process.env.SUPABASE_URL = 'https://mockproject.supabase.co';
      req.body = { token: 'valid-token', name: 'New Admin', password: 'password123' };

      const mockInvite = {
        id: 'invite-123',
        email: 'new@admin.com',
        role: 'ADMIN',
        token: 'valid-token',
        expiresAt: new Date(Date.now() + 100000),
        accepted: false,
      };

      jest.spyOn(prisma.invite, 'findUnique').mockResolvedValue(mockInvite as any);
      jest.spyOn(prisma.user, 'findUnique').mockResolvedValue(null);
      jest.spyOn(prisma.user, 'create').mockResolvedValue({
        id: 'user-123',
        name: 'New Admin',
        email: 'new@admin.com',
        role: 'ADMIN',
        verified: true,
      } as any);
      jest.spyOn(prisma.invite, 'update').mockResolvedValue({} as any);

      await acceptInvite(req as Request, res as Response, next as any);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'success',
          accessToken: expect.any(String),
          refreshToken: expect.any(String),
        })
      );
    });

    it('should create admin user in Supabase and mark invite accepted if valid (Supabase path)', async () => {
      process.env.SUPABASE_URL = 'https://realproject.supabase.co';
      req.body = { token: 'valid-token', name: 'New Admin', password: 'password123' };

      const mockInvite = {
        id: 'invite-123',
        email: 'new@admin.com',
        role: 'ADMIN',
        token: 'valid-token',
        expiresAt: new Date(Date.now() + 100000),
        accepted: false,
      };

      jest.spyOn(prisma.invite, 'findUnique').mockResolvedValue(mockInvite as any);
      jest.spyOn(prisma.user, 'findUnique').mockResolvedValue(null);
      jest.spyOn(prisma.user, 'create').mockResolvedValue({
        id: 'user-123',
        supabaseId: 'supabase-admin-uuid',
        name: 'New Admin',
        email: 'new@admin.com',
        role: 'ADMIN',
        verified: true,
      } as any);
      jest.spyOn(prisma.invite, 'update').mockResolvedValue({} as any);

      jest.spyOn(supabaseAdmin.auth.admin, 'createUser').mockResolvedValue({
        data: { user: { id: 'supabase-admin-uuid' } as any },
        error: null,
      } as any);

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
          refreshToken: 'admin-refresh-token',
        })
      );
    });
  });

  describe('listInvites', () => {
    it('should list all invites', async () => {
      const mockInvites = [
        { id: '1', email: 'test@admin.com', role: 'ADMIN', accepted: false }
      ];
      jest.spyOn(prisma.invite, 'findMany').mockResolvedValue(mockInvites as any);

      await listInvites(req as Request, res as Response, next as any);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        message: 'success',
        data: mockInvites
      });
    });
  });

  describe('revokeInvite', () => {
    it('should revoke invite by id', async () => {
      req.params = { id: 'invite-123' };

      jest.spyOn(prisma.invite, 'findUnique').mockResolvedValue({ id: 'invite-123' } as any);
      jest.spyOn(prisma.invite, 'delete').mockResolvedValue({} as any);

      await revokeInvite(req as Request, res as Response, next as any);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({ message: 'success' });
    });
  });
});
