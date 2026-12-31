import { Router } from 'express';
import { db } from '../db.js';
import { requireAuth } from '../middleware/auth.js';

export const notificationsRouter = Router();

notificationsRouter.use(requireAuth);

/**
 * GET /api/notifications/pending-requests — Lists pending join requests
 * ONLY for groups administered by the logged-in user.
 */
notificationsRouter.get('/pending-requests', (req, res) => {
  const userId = req.user!.id;

  const requests = db
    .prepare(
      `
      SELECT
        jr.id AS requestId,
        jr.groupId,
        g.name AS groupName,
        u.name AS userName,
        u.email AS userEmail,
        jr.requestedAt
      FROM join_requests jr
      INNER JOIN groups g ON g.id = jr.groupId
      INNER JOIN users u ON u.id = jr.userId
      WHERE jr.status = 'PENDING' AND g.adminId = ?
      ORDER BY jr.requestedAt ASC
    `
    )
    .all(userId) as Array<{
    requestId: string;
    groupId: string;
    groupName: string;
    userName: string;
    userEmail: string;
    requestedAt: string;
  }>;

  res.json({ requests });
});
