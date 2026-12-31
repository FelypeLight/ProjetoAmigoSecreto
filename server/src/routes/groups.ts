import { randomBytes, randomUUID } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { config } from '../config.js';
import { db } from '../db.js';
import { optionalAuth, requireAuth } from '../middleware/auth.js';
import { generateDerangement, MIN_PARTICIPANTS } from '../services/drawEngine.js';
import { emailService } from '../services/emailService.js';

export const groupsRouter = Router();

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;

const createGroupSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(3, 'O nome do grupo deve ter pelo menos 3 caracteres.')
      .max(80, 'O nome do grupo pode ter no máximo 80 caracteres.'),
    description: z
      .string()
      .trim()
      .max(600, 'A descrição/regras pode ter no máximo 600 caracteres.')
      .optional()
      .default(''),
    suggestedValue: z
      .number()
      .int('O valor sugerido deve ser um inteiro em centavos.')
      .min(0, 'O valor sugerido não pode ser negativo.')
      .max(10_000_000, 'Valor sugerido muito alto.'),
    drawDate: z
      .string()
      .trim()
      .regex(isoDateRegex, 'Informe a data do sorteio no formato AAAA-MM-DD.'),
    revealDate: z
      .string()
      .trim()
      .regex(isoDateRegex, 'Informe a data da revelação no formato AAAA-MM-DD.'),
  })
  .refine((data) => data.revealDate >= data.drawDate, {
    message: 'A data da revelação deve ser igual ou posterior à data do sorteio.',
    path: ['revealDate'],
  });

const wishlistSchema = z.object({
  wishlist: z
    .string()
    .trim()
    .max(500, 'Sua lista de desejos pode ter no máximo 500 caracteres.'),
});

const inviteEmailSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Informe um e-mail válido para enviar o convite.'),
});

const respondJoinRequestSchema = z.object({
  action: z.enum(['APPROVE', 'REJECT']),
});

interface GroupRow {
  id: string;
  name: string;
  description: string;
  suggestedValue: number;
  drawDate: string;
  revealDate: string;
  inviteToken: string;
  isDrawn: number;
  drawnAt: string | null;
  adminId: string;
  createdAt: string;
}

interface GroupSummaryRow extends GroupRow {
  adminName: string;
  memberCount: number;
  viewedCount: number;
  myHasViewedDraw: number;
}

interface GroupMemberRow {
  id: string;
  userId: string;
  name: string;
  wishlist: string;
  hasViewedDraw: number;
  viewedAt: string | null;
  joinedAt: string;
}

function formatGroupSummary(row: GroupSummaryRow, currentUserId: string) {
  const isAdmin = row.adminId === currentUserId;
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    suggestedValue: row.suggestedValue,
    drawDate: row.drawDate,
    revealDate: row.revealDate,
    ...(isAdmin ? { inviteToken: row.inviteToken } : {}),
    isDrawn: row.isDrawn === 1,
    drawnAt: row.drawnAt,
    adminId: row.adminId,
    adminName: row.adminName,
    isAdmin,
    memberCount: row.memberCount,
    viewedCount: row.viewedCount,
    myHasViewedDraw: row.myHasViewedDraw === 1,
    createdAt: row.createdAt,
  };
}

function generateInviteToken(): string {
  return randomBytes(12).toString('base64url');
}

/**
 * PUBLIC (optional auth): Preview minimal group info for /convite/:inviteToken.
 * Returns only basic non-sensitive fields without members or draw results, plus
 * the authenticated user's request status and membership state when logged in.
 */
groupsRouter.get('/invite/:inviteToken', optionalAuth, (req, res) => {
  const { inviteToken } = req.params;

  const row = db
    .prepare(
      `
      SELECT
        g.id,
        g.name,
        g.description,
        g.suggestedValue,
        g.drawDate,
        g.isDrawn
      FROM groups g
      WHERE g.inviteToken = ?
    `
    )
    .get(inviteToken) as
    | {
        id: string;
        name: string;
        description: string;
        suggestedValue: number;
        drawDate: string;
        isDrawn: number;
      }
    | undefined;

  if (!row) {
    res.status(404).json({ error: 'Convite inválido ou grupo não encontrado.' });
    return;
  }

  let isMember = false;
  let userRequestStatus: 'PENDING' | 'APPROVED' | 'REJECTED' | null = null;

  if (req.user) {
    const member = db
      .prepare('SELECT id FROM group_members WHERE groupId = ? AND userId = ?')
      .get(row.id, req.user.id) as { id: string } | undefined;
    isMember = Boolean(member);

    const request = db
      .prepare('SELECT status FROM join_requests WHERE groupId = ? AND userId = ?')
      .get(row.id, req.user.id) as
      | { status: 'PENDING' | 'APPROVED' | 'REJECTED' }
      | undefined;
    userRequestStatus = request?.status ?? null;
  }

  res.json({
    invite: {
      name: row.name,
      description: row.description,
      suggestedValue: row.suggestedValue,
      drawDate: row.drawDate,
      isDrawn: row.isDrawn === 1,
      isMember,
      userRequestStatus,
      ...(isMember ? { groupId: row.id } : {}),
    },
  });
});

// All routes below require JWT authentication
groupsRouter.use(requireAuth);

/**
 * GET /api/groups — Lists all groups the user created or participates in.
 */
groupsRouter.get('/', (req, res) => {
  const userId = req.user!.id;

  const rows = db
    .prepare(
      `
      SELECT
        g.id,
        g.name,
        g.description,
        g.suggestedValue,
        g.drawDate,
        g.revealDate,
        g.inviteToken,
        g.isDrawn,
        g.drawnAt,
        g.adminId,
        g.createdAt,
        u.name AS adminName,
        (SELECT COUNT(*) FROM group_members gm2 WHERE gm2.groupId = g.id) AS memberCount,
        (SELECT COUNT(*) FROM group_members gm3 WHERE gm3.groupId = g.id AND gm3.hasViewedDraw = 1) AS viewedCount,
        me.hasViewedDraw AS myHasViewedDraw
      FROM groups g
      INNER JOIN group_members me ON me.groupId = g.id AND me.userId = ?
      INNER JOIN users u ON u.id = g.adminId
      ORDER BY g.createdAt DESC
    `
    )
    .all(userId) as GroupSummaryRow[];

  const groups = rows.map((row) => formatGroupSummary(row, userId));

  res.json({
    groups,
    adminGroups: groups.filter((g) => g.isAdmin),
    memberGroups: groups.filter((g) => !g.isAdmin),
  });
});

/**
 * POST /api/groups — Creates a new group and adds creator as Admin & member.
 */
groupsRouter.post('/', (req, res, next) => {
  try {
    const parsed = createGroupSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? 'Dados inválidos para criação do grupo.',
      });
      return;
    }

    const userId = req.user!.id;
    const { name, description, suggestedValue, drawDate, revealDate } = parsed.data;
    const groupId = randomUUID();
    const memberId = randomUUID();
    const inviteToken = generateInviteToken();

    const createTx = db.transaction(() => {
      db.prepare(
        `
        INSERT INTO groups (id, name, description, suggestedValue, drawDate, revealDate, inviteToken, isDrawn, adminId)
        VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)
      `
      ).run(groupId, name, description, suggestedValue, drawDate, revealDate, inviteToken, userId);

      db.prepare(
        `
        INSERT INTO group_members (id, groupId, userId, hasViewedDraw, wishlist)
        VALUES (?, ?, ?, 0, '')
      `
      ).run(memberId, groupId, userId);
    });

    createTx();

    const created = db
      .prepare(
        `
        SELECT
          g.*,
          u.name AS adminName,
          1 AS memberCount,
          0 AS viewedCount,
          0 AS myHasViewedDraw
        FROM groups g
        INNER JOIN users u ON u.id = g.adminId
        WHERE g.id = ?
      `
      )
      .get(groupId) as GroupSummaryRow;

    res.status(201).json({ group: formatGroupSummary(created, userId) });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/groups/invite/:inviteToken/request — Requests to join a group (admin approval required).
 */
groupsRouter.post('/invite/:inviteToken/request', (req, res) => {
  const userId = req.user!.id;
  const { inviteToken } = req.params;

  const group = db
    .prepare('SELECT id, name, isDrawn FROM groups WHERE inviteToken = ?')
    .get(inviteToken) as Pick<GroupRow, 'id' | 'name' | 'isDrawn'> | undefined;

  if (!group) {
    res.status(404).json({ error: 'Convite inválido ou grupo não encontrado.' });
    return;
  }

  const existingMember = db
    .prepare('SELECT id FROM group_members WHERE groupId = ? AND userId = ?')
    .get(group.id, userId) as { id: string } | undefined;

  if (existingMember) {
    res.status(409).json({
      error: 'Você já faz parte deste grupo.',
      isMember: true,
    });
    return;
  }

  if (group.isDrawn === 1) {
    res.status(409).json({
      error: 'Este grupo já realizou o sorteio e está trancado para novos participantes.',
    });
    return;
  }

  const existingRequest = db
    .prepare('SELECT id, status FROM join_requests WHERE groupId = ? AND userId = ?')
    .get(group.id, userId) as
    | { id: string; status: 'PENDING' | 'APPROVED' | 'REJECTED' }
    | undefined;

  if (existingRequest) {
    if (existingRequest.status === 'PENDING') {
      res.status(409).json({
        error: 'Solicitação enviada! Aguardando aprovação do administrador.',
        status: 'PENDING',
      });
      return;
    }

    if (existingRequest.status === 'REJECTED') {
      res.status(409).json({
        error: 'Sua solicitação para entrar neste grupo foi recusada pelo administrador.',
        status: 'REJECTED',
      });
      return;
    }

    // Edge case: previously APPROVED but removed from group_members before draw
    const requestedAt = new Date().toISOString();
    db.prepare(
      `UPDATE join_requests SET status = 'PENDING', requestedAt = ?, respondedAt = NULL WHERE id = ?`
    ).run(requestedAt, existingRequest.id);

    res.status(201).json({
      request: {
        id: existingRequest.id,
        status: 'PENDING',
        requestedAt,
      },
      status: 'PENDING',
      message: 'Solicitação enviada! Aguardando aprovação do administrador.',
    });
    return;
  }

  const requestId = randomUUID();
  const requestedAt = new Date().toISOString();
  db.prepare(
    `
    INSERT INTO join_requests (id, groupId, userId, status, requestedAt)
    VALUES (?, ?, ?, 'PENDING', ?)
  `
  ).run(requestId, group.id, userId, requestedAt);

  res.status(201).json({
    request: {
      id: requestId,
      status: 'PENDING',
      requestedAt,
    },
    status: 'PENDING',
    message: 'Solicitação enviada! Aguardando aprovação do administrador.',
  });
});

/**
 * POST /api/groups/join/:inviteToken — Blocked: direct entry without admin approval is not allowed.
 */
groupsRouter.post('/join/:inviteToken', (_req, res) => {
  res.status(403).json({
    error: 'A entrada direta está desativada. Envie uma solicitação para aprovação do administrador.',
  });
});

/**
 * POST /api/groups/:groupId/requests/:requestId/respond — Admin approves or rejects a join request.
 */
groupsRouter.post('/:groupId/requests/:requestId/respond', (req, res, next) => {
  try {
    const userId = req.user!.id;
    const { groupId, requestId } = req.params;

    const parsed = respondJoinRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Ação inválida. Informe APPROVE ou REJECT.',
      });
      return;
    }

    const { action } = parsed.data;

    const respondTx = db.transaction(() => {
      const group = db
        .prepare('SELECT id, name, adminId, isDrawn FROM groups WHERE id = ?')
        .get(groupId) as Pick<GroupRow, 'id' | 'name' | 'adminId' | 'isDrawn'> | undefined;

      if (!group) {
        return { status: 404 as const, error: 'Grupo não encontrado.' };
      }

      if (group.adminId !== userId) {
        return {
          status: 403 as const,
          error: 'Apenas o administrador do grupo pode responder solicitações.',
        };
      }

      const joinRequest = db
        .prepare(
          'SELECT id, userId, status FROM join_requests WHERE id = ? AND groupId = ?'
        )
        .get(requestId, groupId) as
        | { id: string; userId: string; status: 'PENDING' | 'APPROVED' | 'REJECTED' }
        | undefined;

      if (!joinRequest) {
        return { status: 404 as const, error: 'Solicitação não encontrada neste grupo.' };
      }

      if (joinRequest.status !== 'PENDING') {
        return { status: 409 as const, error: 'Esta solicitação já foi respondida.' };
      }

      const respondedAt = new Date().toISOString();

      if (action === 'APPROVE') {
        if (group.isDrawn === 1) {
          return {
            status: 409 as const,
            error: 'Este grupo já realizou o sorteio e não aceita novos participantes.',
          };
        }

        db.prepare(
          `UPDATE join_requests SET status = 'APPROVED', respondedAt = ? WHERE id = ?`
        ).run(respondedAt, joinRequest.id);

        db.prepare(
          `
          INSERT OR IGNORE INTO group_members (id, groupId, userId, hasViewedDraw, wishlist)
          VALUES (?, ?, ?, 0, '')
        `
        ).run(randomUUID(), groupId, joinRequest.userId);

        return {
          status: 200 as const,
          data: {
            ok: true,
            requestId: joinRequest.id,
            groupId,
            status: 'APPROVED' as const,
            respondedAt,
            message: 'Solicitação aprovada! Participante adicionado ao grupo.',
          },
        };
      }

      db.prepare(
        `UPDATE join_requests SET status = 'REJECTED', respondedAt = ? WHERE id = ?`
      ).run(respondedAt, joinRequest.id);

      return {
        status: 200 as const,
        data: {
          ok: true,
          requestId: joinRequest.id,
          groupId,
          status: 'REJECTED' as const,
          respondedAt,
          message: 'Solicitação recusada.',
        },
      };
    });

    const outcome = respondTx();
    if ('error' in outcome) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }

    res.json(outcome.data);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/groups/:id — Returns group details and member read-receipt status.
 * PRIVACY GUARANTEE: NEVER queries or returns draw_results.
 */
groupsRouter.get('/:id', (req, res) => {
  const userId = req.user!.id;
  const { id } = req.params;

  const group = db
    .prepare(
      `
      SELECT g.*, u.name AS adminName
      FROM groups g
      INNER JOIN users u ON u.id = g.adminId
      WHERE g.id = ?
    `
    )
    .get(id) as (GroupRow & { adminName: string }) | undefined;

  if (!group) {
    res.status(404).json({ error: 'Grupo não encontrado.' });
    return;
  }

  const membership = db
    .prepare('SELECT id, hasViewedDraw, wishlist FROM group_members WHERE groupId = ? AND userId = ?')
    .get(id, userId) as
    | { id: string; hasViewedDraw: number; wishlist: string }
    | undefined;

  if (!membership) {
    res.status(403).json({ error: 'Você não tem permissão para acessar este grupo.' });
    return;
  }

  const members = db
    .prepare(
      `
      SELECT
        gm.id,
        gm.userId,
        u.name,
        gm.wishlist,
        gm.hasViewedDraw,
        gm.viewedAt,
        gm.joinedAt
      FROM group_members gm
      INNER JOIN users u ON u.id = gm.userId
      WHERE gm.groupId = ?
      ORDER BY CASE WHEN gm.userId = ? THEN 0 ELSE 1 END, gm.joinedAt ASC
    `
    )
    .all(id, group.adminId) as GroupMemberRow[];

  const formattedMembers = members.map((m) => ({
    id: m.id,
    userId: m.userId,
    name: m.name,
    wishlist: m.wishlist,
    hasViewedDraw: m.hasViewedDraw === 1,
    viewedAt: m.viewedAt,
    joinedAt: m.joinedAt,
    isAdmin: m.userId === group.adminId,
    isMe: m.userId === userId,
  }));

  const isAdmin = group.adminId === userId;

  res.json({
    group: {
      id: group.id,
      name: group.name,
      description: group.description,
      suggestedValue: group.suggestedValue,
      drawDate: group.drawDate,
      revealDate: group.revealDate,
      ...(isAdmin ? { inviteToken: group.inviteToken } : {}),
      isDrawn: group.isDrawn === 1,
      drawnAt: group.drawnAt,
      adminId: group.adminId,
      adminName: group.adminName,
      isAdmin,
      myHasViewedDraw: membership.hasViewedDraw === 1,
      myWishlist: membership.wishlist,
      memberCount: formattedMembers.length,
      viewedCount: formattedMembers.filter((m) => m.hasViewedDraw).length,
      minParticipants: MIN_PARTICIPANTS,
      createdAt: group.createdAt,
    },
    members: formattedMembers,
  });
});

/**
 * PATCH /api/groups/:id/wishlist — Allows the logged-in member to update their own gift hints.
 */
groupsRouter.patch('/:id/wishlist', (req, res) => {
  const userId = req.user!.id;
  const { id } = req.params;

  const parsed = wishlistSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message ?? 'Lista de desejos inválida.',
    });
    return;
  }

  const membership = db
    .prepare('SELECT id FROM group_members WHERE groupId = ? AND userId = ?')
    .get(id, userId) as { id: string } | undefined;

  if (!membership) {
    res.status(403).json({ error: 'Você não participa deste grupo.' });
    return;
  }

  db.prepare('UPDATE group_members SET wishlist = ? WHERE id = ?').run(
    parsed.data.wishlist,
    membership.id
  );

  res.json({
    ok: true,
    wishlist: parsed.data.wishlist,
    message: 'Dicas de presente atualizadas!',
  });
});

/**
 * DELETE /api/groups/:id/members/:memberId — Admin removes a member before the draw.
 */
groupsRouter.delete('/:id/members/:memberId', (req, res) => {
  const userId = req.user!.id;
  const { id, memberId } = req.params;

  const group = db
    .prepare('SELECT id, adminId, isDrawn FROM groups WHERE id = ?')
    .get(id) as Pick<GroupRow, 'id' | 'adminId' | 'isDrawn'> | undefined;

  if (!group) {
    res.status(404).json({ error: 'Grupo não encontrado.' });
    return;
  }

  if (group.adminId !== userId) {
    res.status(403).json({ error: 'Apenas o administrador pode remover participantes.' });
    return;
  }

  if (group.isDrawn === 1) {
    res.status(409).json({
      error: 'O grupo está trancado após o sorteio e não permite remover participantes.',
    });
    return;
  }

  const member = db
    .prepare('SELECT id, userId FROM group_members WHERE id = ? AND groupId = ?')
    .get(memberId, id) as { id: string; userId: string } | undefined;

  if (!member) {
    res.status(404).json({ error: 'Participante não encontrado neste grupo.' });
    return;
  }

  if (member.userId === group.adminId) {
    res.status(400).json({ error: 'O administrador não pode ser removido do próprio grupo.' });
    return;
  }

  db.prepare('DELETE FROM group_members WHERE id = ?').run(member.id);

  res.json({ ok: true, message: 'Participante removido do grupo.' });
});

/**
 * POST /api/groups/:id/invite-email — Sends an invite email using the isolated email service.
 */
groupsRouter.post('/:id/invite-email', async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const { id } = req.params;

    const parsed = inviteEmailSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? 'E-mail de convite inválido.',
      });
      return;
    }

    const group = db
      .prepare('SELECT id, name, suggestedValue, drawDate, inviteToken, isDrawn, adminId FROM groups WHERE id = ?')
      .get(id) as
      | Pick<
          GroupRow,
          'id' | 'name' | 'suggestedValue' | 'drawDate' | 'inviteToken' | 'isDrawn' | 'adminId'
        >
      | undefined;

    if (!group) {
      res.status(404).json({ error: 'Grupo não encontrado.' });
      return;
    }

    if (group.adminId !== userId) {
      res.status(403).json({ error: 'Apenas o administrador do grupo pode enviar convites.' });
      return;
    }

    if (group.isDrawn === 1) {
      res.status(409).json({
        error: 'O grupo já realizou o sorteio e não aceita novos convites.',
      });
      return;
    }

    const inviteUrl = `${config.clientUrl.replace(/\/$/, '')}/convite/${group.inviteToken}`;
    const result = await emailService.sendInviteEmail({
      to: parsed.data.email,
      inviterName: req.user!.name,
      groupName: group.name,
      inviteUrl,
      suggestedValueCents: group.suggestedValue,
      drawDate: group.drawDate,
    });

    res.json({ ok: true, result });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/groups/:id/draw — Executes the atomic derangement draw (admin only, >= 3 members).
 * PRIVACY GUARANTEE: NEVER returns any pair in the response.
 */
groupsRouter.post('/:id/draw', (req, res, next) => {
  try {
    const userId = req.user!.id;
    const { id } = req.params;

    const executeDrawTx = db.transaction(() => {
      const group = db
        .prepare('SELECT id, adminId, isDrawn FROM groups WHERE id = ?')
        .get(id) as Pick<GroupRow, 'id' | 'adminId' | 'isDrawn'> | undefined;

      if (!group) {
        return { status: 404 as const, error: 'Grupo não encontrado.' };
      }

      if (group.adminId !== userId) {
        return {
          status: 403 as const,
          error: 'Apenas o administrador do grupo pode realizar o sorteio.',
        };
      }

      if (group.isDrawn === 1) {
        return {
          status: 409 as const,
          error: 'O sorteio deste grupo já foi realizado.',
        };
      }

      const memberRows = db
        .prepare('SELECT userId FROM group_members WHERE groupId = ?')
        .all(id) as Array<{ userId: string }>;

      if (memberRows.length < MIN_PARTICIPANTS) {
        return {
          status: 400 as const,
          error: `São necessários pelo menos ${MIN_PARTICIPANTS} participantes para realizar o sorteio.`,
        };
      }

      const pairs = generateDerangement(memberRows.map((m) => m.userId));

      const insertResult = db.prepare(
        `
        INSERT INTO draw_results (id, groupId, giverId, receiverId)
        VALUES (?, ?, ?, ?)
      `
      );

      for (const pair of pairs) {
        insertResult.run(randomUUID(), id, pair.giverId, pair.receiverId);
      }

      const drawnAt = new Date().toISOString();
      db.prepare('UPDATE groups SET isDrawn = 1, drawnAt = ? WHERE id = ?').run(drawnAt, id);

      return {
        status: 200 as const,
        data: {
          ok: true,
          groupId: id,
          participantCount: pairs.length,
          drawnAt,
          message: 'Sorteio realizado com sucesso! Todos os pares foram gerados com sigilo total.',
        },
      };
    });

    const outcome = executeDrawTx();
    if ('error' in outcome) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }

    res.json(outcome.data);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/groups/:id/my-match — Returns ONLY the receiver assigned to the authenticated user
 * and marks hasViewedDraw = true atomically.
 */
groupsRouter.get('/:id/my-match', (req, res, next) => {
  try {
    const userId = req.user!.id;
    const { id } = req.params;

    const revealTx = db.transaction(() => {
      const group = db
        .prepare('SELECT id, name, suggestedValue, drawDate, revealDate, isDrawn FROM groups WHERE id = ?')
        .get(id) as
        | Pick<
            GroupRow,
            'id' | 'name' | 'suggestedValue' | 'drawDate' | 'revealDate' | 'isDrawn'
          >
        | undefined;

      if (!group) {
        return { status: 404 as const, error: 'Grupo não encontrado.' };
      }

      const membership = db
        .prepare('SELECT id, hasViewedDraw, viewedAt FROM group_members WHERE groupId = ? AND userId = ?')
        .get(id, userId) as
        | { id: string; hasViewedDraw: number; viewedAt: string | null }
        | undefined;

      if (!membership) {
        return { status: 403 as const, error: 'Você não participa deste grupo.' };
      }

      if (group.isDrawn !== 1) {
        return { status: 409 as const, error: 'O sorteio deste grupo ainda não foi realizado.' };
      }

      const matchRow = db
        .prepare(
          `
          SELECT
            u.id AS id,
            u.name AS name,
            gm.wishlist AS wishlist
          FROM draw_results dr
          INNER JOIN users u ON u.id = dr.receiverId
          LEFT JOIN group_members gm ON gm.groupId = dr.groupId AND gm.userId = dr.receiverId
          WHERE dr.groupId = ? AND dr.giverId = ?
        `
        )
        .get(id, userId) as
        | { id: string; name: string; wishlist: string | null }
        | undefined;

      if (!matchRow) {
        return {
          status: 500 as const,
          error: 'Não foi possível localizar o seu par sorteado.',
        };
      }

      const viewedAt = membership.viewedAt ?? new Date().toISOString();
      if (membership.hasViewedDraw !== 1) {
        db.prepare(
          'UPDATE group_members SET hasViewedDraw = 1, viewedAt = ? WHERE id = ?'
        ).run(viewedAt, membership.id);
      }

      return {
        status: 200 as const,
        data: {
          group: {
            id: group.id,
            name: group.name,
            suggestedValue: group.suggestedValue,
            drawDate: group.drawDate,
            revealDate: group.revealDate,
          },
          match: {
            id: matchRow.id,
            name: matchRow.name,
            wishlist: matchRow.wishlist ?? '',
          },
          hasViewedDraw: true,
          viewedAt,
        },
      };
    });

    const outcome = revealTx();
    if ('error' in outcome) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }

    res.json(outcome.data);
  } catch (err) {
    next(err);
  }
});
