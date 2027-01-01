import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';

// Force isolated in-memory database before importing app
process.env.NODE_ENV = 'test';
process.env.DB_PATH = ':memory:';
process.env.JWT_SECRET = 'test-secret-sorteioseguro';

const { app } = await import('../index.js');

interface ApiResponse<T = Record<string, unknown>> {
  status: number;
  body: T;
}

describe('API de Grupos, Solicitações de Entrada e Privacidade do Sorteio', () => {
  let server: http.Server;
  let baseUrl: string;

  async function request<T = Record<string, unknown>>(
    method: string,
    path: string,
    options: { token?: string; body?: unknown } = {}
  ): Promise<ApiResponse<T>> {
    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
    const body = (await res.json()) as T;
    return { status: res.status, body };
  }

  before(async () => {
    server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, resolve));
    const addr = server.address();
    assert.ok(addr && typeof addr === 'object');
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve()))
    );
  });

  it('executa fluxo completo com aprovação de entrada, restrições de admin, privacidade, travamento pós-sorteio e confirmação de leitura', async () => {
    // 1. Register 5 users
    const users = [
      { name: 'Ana Admin', email: 'ana@example.com', password: 'password123' },
      { name: 'Bruno', email: 'bruno@example.com', password: 'password123' },
      { name: 'Carla', email: 'carla@example.com', password: 'password123' },
      { name: 'Diego', email: 'diego@example.com', password: 'password123' },
      { name: 'Elena', email: 'elena@example.com', password: 'password123' },
    ];

    const sessions: Array<{ id: string; name: string; email: string; token: string }> = [];
    for (const u of users) {
      const reg = await request<{ token: string; user: { id: string; name: string; email: string } }>(
        'POST',
        '/api/auth/register',
        { body: u }
      );
      assert.equal(reg.status, 201);
      sessions.push({
        id: reg.body.user.id,
        name: reg.body.user.name,
        email: reg.body.user.email,
        token: reg.body.token,
      });
    }

    // Duplicate email rejected
    const dup = await request('POST', '/api/auth/register', { body: users[0] });
    assert.equal(dup.status, 409);

    const [ana, bruno, carla, diego, elena] = sessions;

    // 2. Admin creates group
    const created = await request<{ group: { id: string; inviteToken: string } }>(
      'POST',
      '/api/groups',
      {
        token: ana.token,
        body: {
          name: 'Natal da Família',
          description: 'Sem vales-presente!',
          suggestedValue: 10000,
          drawDate: '2026-12-10',
          revealDate: '2026-12-24',
        },
      }
    );
    assert.equal(created.status, 201);
    const { id: groupId, inviteToken } = created.body.group;

    // 2b. Invite preview returns ONLY basic fields + isMember/userRequestStatus (public and auth non-member)
    for (const previewToken of [undefined, diego.token]) {
      const previewRes = await request<{ invite: Record<string, unknown> }>(
        'GET',
        `/api/groups/invite/${inviteToken}`,
        { token: previewToken }
      );
      assert.equal(previewRes.status, 200);
      assert.deepEqual(Object.keys(previewRes.body.invite).sort(), [
        'currentParticipants',
        'description',
        'drawDate',
        'isDrawn',
        'isMember',
        'maxParticipants',
        'name',
        'suggestedValue',
        'userRequestStatus',
      ]);
      assert.equal(previewRes.body.invite.currentParticipants, 1);
      assert.equal(previewRes.body.invite.maxParticipants, null);
      assert.equal(previewRes.body.invite.name, 'Natal da Família');
      assert.equal(previewRes.body.invite.description, 'Sem vales-presente!');
      assert.equal(previewRes.body.invite.suggestedValue, 10000);
      assert.equal(previewRes.body.invite.drawDate, '2026-12-10');
      assert.equal(previewRes.body.invite.isDrawn, false);
      assert.equal(previewRes.body.invite.isMember, false);
      assert.equal(previewRes.body.invite.userRequestStatus, null);
    }

    const missingInviteRes = await request('GET', '/api/groups/invite/token-inexistente');
    assert.equal(missingInviteRes.status, 404);

    // 2c. Non-member remains blocked from GET /api/groups/:id (403)
    const nonMemberGroupRes = await request('GET', `/api/groups/${groupId}`, {
      token: diego.token,
    });
    assert.equal(nonMemberGroupRes.status, 403);

    // 2d. Direct join without approval is blocked (403)
    const directJoin = await request('POST', `/api/groups/join/${inviteToken}`, {
      token: bruno.token,
    });
    assert.equal(directJoin.status, 403);

    // 3. Draw fails with fewer than 3 members
    const earlyDraw = await request('POST', `/api/groups/${groupId}/draw`, {
      token: ana.token,
    });
    assert.equal(earlyDraw.status, 400);

    // 4. Bruno requests to join -> duplicate blocked -> Admin sees pending notification -> Admin approves
    const brunoReq = await request<{ status: string; request: { id: string } }>(
      'POST',
      `/api/groups/invite/${inviteToken}/request`,
      { token: bruno.token }
    );
    assert.equal(brunoReq.status, 201);
    assert.equal(brunoReq.body.status, 'PENDING');

    const brunoDupReq = await request('POST', `/api/groups/invite/${inviteToken}/request`, {
      token: bruno.token,
    });
    assert.equal(brunoDupReq.status, 409);

    const brunoPreviewPending = await request<{
      invite: { isMember: boolean; userRequestStatus: string | null };
    }>('GET', `/api/groups/invite/${inviteToken}`, { token: bruno.token });
    assert.equal(brunoPreviewPending.body.invite.isMember, false);
    assert.equal(brunoPreviewPending.body.invite.userRequestStatus, 'PENDING');

    // Non-admin does NOT see pending requests in notifications
    const brunoNotifs = await request<{ requests: unknown[] }>(
      'GET',
      '/api/notifications/pending-requests',
      { token: bruno.token }
    );
    assert.equal(brunoNotifs.status, 200);
    assert.equal(brunoNotifs.body.requests.length, 0);

    // Non-admin cannot respond to join requests (403)
    const nonAdminRespond = await request(
      'POST',
      `/api/groups/${groupId}/requests/${brunoReq.body.request.id}/respond`,
      { token: bruno.token, body: { action: 'APPROVE' } }
    );
    assert.equal(nonAdminRespond.status, 403);

    // Admin sees Bruno's pending request
    const anaNotifs1 = await request<{
      requests: Array<{
        requestId: string;
        groupId: string;
        groupName: string;
        userName: string;
        userEmail: string;
        requestedAt: string;
      }>;
    }>('GET', '/api/notifications/pending-requests', { token: ana.token });
    assert.equal(anaNotifs1.status, 200);
    assert.equal(anaNotifs1.body.requests.length, 1);
    assert.equal(anaNotifs1.body.requests[0].requestId, brunoReq.body.request.id);
    assert.equal(anaNotifs1.body.requests[0].groupId, groupId);
    assert.equal(anaNotifs1.body.requests[0].groupName, 'Natal da Família');
    assert.equal(anaNotifs1.body.requests[0].userName, 'Bruno');
    assert.equal(anaNotifs1.body.requests[0].userEmail, bruno.email);
    assert.ok(anaNotifs1.body.requests[0].requestedAt);

    // Admin approves Bruno
    const approveBruno = await request<{ ok: boolean; status: string }>(
      'POST',
      `/api/groups/${groupId}/requests/${brunoReq.body.request.id}/respond`,
      { token: ana.token, body: { action: 'APPROVE' } }
    );
    assert.equal(approveBruno.status, 200);
    assert.equal(approveBruno.body.ok, true);
    assert.equal(approveBruno.body.status, 'APPROVED');

    // Re-responding is blocked (409)
    const respondAgain = await request(
      'POST',
      `/api/groups/${groupId}/requests/${brunoReq.body.request.id}/respond`,
      { token: ana.token, body: { action: 'REJECT' } }
    );
    assert.equal(respondAgain.status, 409);

    // Bruno is now a member and preview confirms isMember: true, APPROVED
    const brunoPreviewApproved = await request<{
      invite: { isMember: boolean; userRequestStatus: string | null; groupId?: string };
    }>('GET', `/api/groups/invite/${inviteToken}`, { token: bruno.token });
    assert.equal(brunoPreviewApproved.body.invite.isMember, true);
    assert.equal(brunoPreviewApproved.body.invite.userRequestStatus, 'APPROVED');
    assert.equal(brunoPreviewApproved.body.invite.groupId, groupId);

    // 4b. Invite token & invite email are restricted to group admin only
    const brunoListRes = await request<{ groups: Array<Record<string, unknown>> }>(
      'GET',
      '/api/groups',
      { token: bruno.token }
    );
    assert.equal(brunoListRes.status, 200);
    assert.equal(brunoListRes.body.groups.length, 1);
    assert.equal('inviteToken' in brunoListRes.body.groups[0], false);

    const brunoDetailRes = await request<{ group: Record<string, unknown> }>(
      'GET',
      `/api/groups/${groupId}`,
      { token: bruno.token }
    );
    assert.equal(brunoDetailRes.status, 200);
    assert.equal('inviteToken' in brunoDetailRes.body.group, false);
    assert.ok(!JSON.stringify(brunoDetailRes.body).includes(inviteToken));

    const anaListRes = await request<{ groups: Array<Record<string, unknown>> }>(
      'GET',
      '/api/groups',
      { token: ana.token }
    );
    assert.equal(anaListRes.status, 200);
    assert.equal(anaListRes.body.groups[0].inviteToken, inviteToken);

    const anaDetailPreDrawRes = await request<{ group: Record<string, unknown> }>(
      'GET',
      `/api/groups/${groupId}`,
      { token: ana.token }
    );
    assert.equal(anaDetailPreDrawRes.status, 200);
    assert.equal(anaDetailPreDrawRes.body.group.inviteToken, inviteToken);

    const brunoInviteEmailRes = await request<{ error: string }>(
      'POST',
      `/api/groups/${groupId}/invite-email`,
      { token: bruno.token, body: { email: 'novo@example.com' } }
    );
    assert.equal(brunoInviteEmailRes.status, 403);
    assert.equal(
      brunoInviteEmailRes.body.error,
      'Apenas o administrador do grupo pode enviar convites.'
    );

    const anaInviteEmailRes = await request<{ ok: boolean }>(
      'POST',
      `/api/groups/${groupId}/invite-email`,
      { token: ana.token, body: { email: 'novo@example.com' } }
    );
    assert.equal(anaInviteEmailRes.status, 200);
    assert.equal(anaInviteEmailRes.body.ok, true);

    // Draw still fails with 2 members
    const drawWithTwo = await request('POST', `/api/groups/${groupId}/draw`, {
      token: ana.token,
    });
    assert.equal(drawWithTwo.status, 400);

    // 4c. Elena requests and is rejected -> stays non-member and sees REJECTED
    const elenaReq = await request<{ request: { id: string } }>(
      'POST',
      `/api/groups/invite/${inviteToken}/request`,
      { token: elena.token }
    );
    assert.equal(elenaReq.status, 201);

    const rejectElena = await request<{ ok: boolean; status: string }>(
      'POST',
      `/api/groups/${groupId}/requests/${elenaReq.body.request.id}/respond`,
      { token: ana.token, body: { action: 'REJECT' } }
    );
    assert.equal(rejectElena.status, 200);
    assert.equal(rejectElena.body.status, 'REJECTED');

    const elenaPreviewRejected = await request<{
      invite: { isMember: boolean; userRequestStatus: string | null };
    }>('GET', `/api/groups/invite/${inviteToken}`, { token: elena.token });
    assert.equal(elenaPreviewRejected.body.invite.isMember, false);
    assert.equal(elenaPreviewRejected.body.invite.userRequestStatus, 'REJECTED');

    const elenaGroupAccess = await request('GET', `/api/groups/${groupId}`, {
      token: elena.token,
    });
    assert.equal(elenaGroupAccess.status, 403);

    // Rejected user cannot re-request
    const elenaReRequest = await request(
      'POST',
      `/api/groups/invite/${inviteToken}/request`,
      { token: elena.token }
    );
    assert.equal(elenaReRequest.status, 409);

    // 5. Carla requests & Admin approves -> non-admin cannot run draw
    const carlaReq = await request<{ request: { id: string } }>(
      'POST',
      `/api/groups/invite/${inviteToken}/request`,
      { token: carla.token }
    );
    assert.equal(carlaReq.status, 201);
    const approveCarla = await request(
      'POST',
      `/api/groups/${groupId}/requests/${carlaReq.body.request.id}/respond`,
      { token: ana.token, body: { action: 'APPROVE' } }
    );
    assert.equal(approveCarla.status, 200);

    // Notifications list is now empty
    const anaNotifsEmpty = await request<{ requests: unknown[] }>(
      'GET',
      '/api/notifications/pending-requests',
      { token: ana.token }
    );
    assert.equal(anaNotifsEmpty.body.requests.length, 0);

    const nonAdminDraw = await request('POST', `/api/groups/${groupId}/draw`, {
      token: bruno.token,
    });
    assert.equal(nonAdminDraw.status, 403);

    // Add wishlists
    await request('PATCH', `/api/groups/${groupId}/wishlist`, {
      token: carla.token,
      body: { wishlist: 'Livros de ficção científica' },
    });

    // 6. Admin triggers draw
    const drawRes = await request<{ ok: boolean; participantCount: number }>(
      'POST',
      `/api/groups/${groupId}/draw`,
      { token: ana.token }
    );
    assert.equal(drawRes.status, 200);
    assert.equal(drawRes.body.ok, true);
    assert.equal(drawRes.body.participantCount, 3);
    assert.equal('pairs' in drawRes.body, false);
    assert.equal('results' in drawRes.body, false);

    // 7. Re-draw blocked
    const secondDraw = await request('POST', `/api/groups/${groupId}/draw`, {
      token: ana.token,
    });
    assert.equal(secondDraw.status, 409);

    // 8. Group is locked: Diego cannot request to join after draw
    const lateReq = await request('POST', `/api/groups/invite/${inviteToken}/request`, {
      token: diego.token,
    });
    assert.equal(lateReq.status, 409);

    // 9. Group details NEVER leak pairs to admin
    const adminViewBefore = await request<{
      group: { isDrawn: boolean; viewedCount: number };
      members: Array<{ id: string; userId: string; hasViewedDraw: boolean; isAdmin: boolean }>;
    }>('GET', `/api/groups/${groupId}`, { token: ana.token });
    assert.equal(adminViewBefore.status, 200);
    assert.equal(adminViewBefore.body.group.isDrawn, true);
    assert.equal(adminViewBefore.body.group.viewedCount, 0);
    const serialized = JSON.stringify(adminViewBefore.body);
    assert.ok(!serialized.includes('receiverId'));
    assert.ok(!serialized.includes('giverId'));

    // Removing member is locked after draw
    const brunoMember = adminViewBefore.body.members.find((m) => m.userId === bruno.id)!;
    const removeAfterDraw = await request(
      'DELETE',
      `/api/groups/${groupId}/members/${brunoMember.id}`,
      { token: ana.token }
    );
    assert.equal(removeAfterDraw.status, 409);

    // 10. Each member reveals ONLY their match, marking hasViewedDraw = true
    const receivers = new Set<string>();
    for (const s of [ana, bruno, carla]) {
      const matchRes = await request<{
        match: { id: string; name: string; wishlist: string };
        hasViewedDraw: boolean;
      }>('GET', `/api/groups/${groupId}/my-match`, { token: s.token });
      assert.equal(matchRes.status, 200);
      assert.equal(matchRes.body.hasViewedDraw, true);
      assert.notEqual(matchRes.body.match.id, s.id);
      receivers.add(matchRes.body.match.id);
      if (matchRes.body.match.id === carla.id) {
        assert.equal(matchRes.body.match.wishlist, 'Livros de ficção científica');
      }
    }
    assert.equal(receivers.size, 3);

    // Admin now sees 3/3 viewed, still without pairs
    const adminViewAfter = await request<{
      group: { viewedCount: number };
      members: Array<{ hasViewedDraw: boolean }>;
    }>('GET', `/api/groups/${groupId}`, { token: ana.token });
    assert.equal(adminViewAfter.body.group.viewedCount, 3);
    assert.ok(adminViewAfter.body.members.every((m) => m.hasViewedDraw));
  });

  it('valida limite de participantes, visibilidade da wishlist, edição do grupo e e-mail rigoroso', async () => {
    const registerUser = async (name: string, email: string) => {
      const res = await request<{
        token: string;
        user: { id: string; name: string; email: string };
      }>('POST', '/api/auth/register', {
        body: { name, email, password: 'password123' },
      });
      assert.equal(res.status, 201);
      return { ...res.body.user, token: res.body.token };
    };

    // 1. Strict email validation & normalization on register
    for (const badEmail of [
      'invalido',
      'user@domain',
      'user@domain.c',
      'user..name@domain.com',
      'user@.com',
      'user name@domain.com',
      '',
    ]) {
      const res = await request<{ error: string }>('POST', '/api/auth/register', {
        body: { name: 'Teste', email: badEmail, password: 'password123' },
      });
      assert.equal(res.status, 400, `Expected 400 for email: ${badEmail}`);
      assert.equal(res.body.error, 'Por favor, informe um e-mail válido.');
    }

    const admin = await registerUser('Admin Teste', '  Admin.Limits@Example.COM  ');
    assert.equal(admin.email, 'admin.limits@example.com');
    const p2 = await registerUser('P2', 'p2.limits@example.com');
    const p3 = await registerUser('P3', 'p3.limits@example.com');
    const p4 = await registerUser('P4', 'p4.limits@example.com');

    // 2. Reject maxParticipants < 3 on create
    const invalidMaxRes = await request('POST', '/api/groups', {
      token: admin.token,
      body: {
        name: 'Grupo Inválido',
        description: '',
        suggestedValue: 5000,
        drawDate: '2026-12-10',
        revealDate: '2026-12-24',
        maxParticipants: 2,
      },
    });
    assert.equal(invalidMaxRes.status, 400);

    // 3. Create group with maxParticipants: 3 and allowViewOthersWishlist: false
    const createdRes = await request<{
      group: {
        id: string;
        inviteToken: string;
        maxParticipants: number | null;
        allowViewOthersWishlist: boolean;
      };
    }>('POST', '/api/groups', {
      token: admin.token,
      body: {
        name: 'Grupo Limite 3',
        description: 'Teste completo',
        suggestedValue: 8000,
        drawDate: '2026-12-10',
        revealDate: '2026-12-24',
        maxParticipants: 3,
        allowViewOthersWishlist: false,
      },
    });
    assert.equal(createdRes.status, 201);
    assert.equal(createdRes.body.group.maxParticipants, 3);
    assert.equal(createdRes.body.group.allowViewOthersWishlist, false);
    const { id: groupId, inviteToken } = createdRes.body.group;

    // 4. Strict email validation on both /invite and /invite-email
    for (const endpoint of [
      `/api/groups/${groupId}/invite`,
      `/api/groups/${groupId}/invite-email`,
    ]) {
      const badInvite = await request<{ error: string }>('POST', endpoint, {
        token: admin.token,
        body: { email: 'sem-dominio@teste' },
      });
      assert.equal(badInvite.status, 400);
      assert.equal(badInvite.body.error, 'Por favor, informe um e-mail válido.');
    }

    const validInviteAlias = await request<{
      ok: boolean;
      result: { delivered: boolean; previewMessage: string };
    }>('POST', `/api/groups/${groupId}/invite`, {
      token: admin.token,
      body: { email: '  Convidado@Example.COM ' },
    });
    assert.equal(validInviteAlias.status, 200);
    assert.equal(validInviteAlias.body.ok, true);
    assert.equal(validInviteAlias.body.result.delivered, true);
    assert.ok(validInviteAlias.body.result.previewMessage.includes('convidado@example.com'));

    // 5. Three users request to join while slots are open (1 / 3)
    const r2 = await request<{ request: { id: string } }>(
      'POST',
      `/api/groups/invite/${inviteToken}/request`,
      { token: p2.token }
    );
    const r3 = await request<{ request: { id: string } }>(
      'POST',
      `/api/groups/invite/${inviteToken}/request`,
      { token: p3.token }
    );
    const r4 = await request<{ request: { id: string } }>(
      'POST',
      `/api/groups/invite/${inviteToken}/request`,
      { token: p4.token }
    );
    assert.equal(r2.status, 201);
    assert.equal(r3.status, 201);
    assert.equal(r4.status, 201);

    // Approve p2 and p3 -> reaches 3 / 3
    assert.equal(
      (
        await request('POST', `/api/groups/${groupId}/requests/${r2.body.request.id}/respond`, {
          token: admin.token,
          body: { action: 'APPROVE' },
        })
      ).status,
      200
    );
    assert.equal(
      (
        await request('POST', `/api/groups/${groupId}/requests/${r3.body.request.id}/respond`, {
          token: admin.token,
          body: { action: 'APPROVE' },
        })
      ).status,
      200
    );

    // Invite preview reflects full capacity
    const fullPreview = await request<{
      invite: { currentParticipants: number; maxParticipants: number | null };
    }>('GET', `/api/groups/invite/${inviteToken}`);
    assert.equal(fullPreview.status, 200);
    assert.equal(fullPreview.body.invite.currentParticipants, 3);
    assert.equal(fullPreview.body.invite.maxParticipants, 3);

    // Approving p4 must fail with 400 Bad Request
    const approveFull = await request<{ error: string }>(
      'POST',
      `/api/groups/${groupId}/requests/${r4.body.request.id}/respond`,
      { token: admin.token, body: { action: 'APPROVE' } }
    );
    assert.equal(approveFull.status, 400);
    assert.equal(
      approveFull.body.error,
      'O grupo já atingiu o limite máximo de participantes.'
    );

    // 6. Wishlist privacy checks before draw
    await request('PATCH', `/api/groups/${groupId}/wishlist`, {
      token: admin.token,
      body: { wishlist: 'Desejo do Admin' },
    });
    await request('PATCH', `/api/groups/${groupId}/wishlist`, {
      token: p2.token,
      body: { wishlist: 'Desejo Secreto P2' },
    });
    await request('PATCH', `/api/groups/${groupId}/wishlist`, {
      token: p3.token,
      body: { wishlist: 'Desejo Secreto P3' },
    });

    const preDrawDetail = await request<{
      members: Array<{ userId: string; wishlist?: string }>;
    }>('GET', `/api/groups/${groupId}`, { token: admin.token });
    assert.equal(preDrawDetail.status, 200);
    for (const m of preDrawDetail.body.members) {
      if (m.userId === admin.id) {
        assert.equal(m.wishlist, 'Desejo do Admin');
      } else {
        assert.equal('wishlist' in m, false);
      }
    }

    // 7. PATCH /api/groups/:id — RBAC & integrity rules
    const nonAdminPatch = await request('PATCH', `/api/groups/${groupId}`, {
      token: p2.token,
      body: { name: 'Tentativa Hack' },
    });
    assert.equal(nonAdminPatch.status, 403);

    // Cannot reduce maxParticipants below current (3) — e.g. 2 is rejected
    const reduceTooLow = await request('PATCH', `/api/groups/${groupId}`, {
      token: admin.token,
      body: { maxParticipants: 2 },
    });
    assert.equal(reduceTooLow.status, 400);

    // Update to maxParticipants: 5 before draw -> succeeds
    const validPatch = await request<{
      group: { name: string; maxParticipants: number; allowViewOthersWishlist: boolean };
    }>('PATCH', `/api/groups/${groupId}`, {
      token: admin.token,
      body: {
        name: 'Grupo Editado',
        description: 'Nova descrição',
        suggestedValue: 12000,
        drawDate: '2026-12-12',
        revealDate: '2026-12-25',
        maxParticipants: 5,
      },
    });
    assert.equal(validPatch.status, 200);
    assert.equal(validPatch.body.group.name, 'Grupo Editado');
    assert.equal(validPatch.body.group.maxParticipants, 5);

    // Add p4 now that capacity increased to 5, then verify cannot shrink below 4
    assert.equal(
      (
        await request('POST', `/api/groups/${groupId}/requests/${r4.body.request.id}/respond`, {
          token: admin.token,
          body: { action: 'APPROVE' },
        })
      ).status,
      200
    );

    const shrinkBelowCurrent = await request('PATCH', `/api/groups/${groupId}`, {
      token: admin.token,
      body: { maxParticipants: 3 },
    });
    assert.equal(shrinkBelowCurrent.status, 400);

    // 8. Draw and verify wishlist privacy + post-draw PATCH locks
    assert.equal(
      (await request('POST', `/api/groups/${groupId}/draw`, { token: admin.token })).status,
      200
    );

    // Before /my-match, still omit ALL other members' wishlists
    const postDrawBeforeReveal = await request<{
      members: Array<{ userId: string; wishlist?: string }>;
    }>('GET', `/api/groups/${groupId}`, { token: admin.token });
    for (const m of postDrawBeforeReveal.body.members) {
      if (m.userId === admin.id) {
        assert.equal(m.wishlist, 'Desejo do Admin');
      } else {
        assert.equal('wishlist' in m, false);
      }
    }

    // /my-match ALWAYS returns the drawn friend's wishlist
    const myMatch = await request<{ match: { id: string; wishlist: string } }>(
      'GET',
      `/api/groups/${groupId}/my-match`,
      { token: admin.token }
    );
    assert.equal(myMatch.status, 200);
    assert.ok(typeof myMatch.body.match.wishlist === 'string');

    // After reveal, only self and revealed match include wishlist
    const postDrawAfterReveal = await request<{
      members: Array<{ userId: string; wishlist?: string }>;
    }>('GET', `/api/groups/${groupId}`, { token: admin.token });
    const serialized = JSON.stringify(postDrawAfterReveal.body);
    assert.ok(!serialized.includes('receiverId'));
    assert.ok(!serialized.includes('giverId'));
    for (const m of postDrawAfterReveal.body.members) {
      if (m.userId === admin.id || m.userId === myMatch.body.match.id) {
        assert.equal('wishlist' in m, true);
      } else {
        assert.equal('wishlist' in m, false);
      }
    }

    // Post-draw locks on maxParticipants and drawDate
    assert.equal(
      (
        await request('PATCH', `/api/groups/${groupId}`, {
          token: admin.token,
          body: { maxParticipants: 10 },
        })
      ).status,
      409
    );
    assert.equal(
      (
        await request('PATCH', `/api/groups/${groupId}`, {
          token: admin.token,
          body: { drawDate: '2026-12-15' },
        })
      ).status,
      409
    );

    // Allowed post-draw updates (title, description, revealDate, allowViewOthersWishlist)
    const allowPostDraw = await request<{
      group: { name: string; revealDate: string; allowViewOthersWishlist: boolean };
    }>('PATCH', `/api/groups/${groupId}`, {
      token: admin.token,
      body: {
        name: 'Grupo Pós-Sorteio',
        description: 'Nova regra pós-sorteio',
        revealDate: '2026-12-26',
        allowViewOthersWishlist: true,
      },
    });
    assert.equal(allowPostDraw.status, 200);
    assert.equal(allowPostDraw.body.group.name, 'Grupo Pós-Sorteio');
    assert.equal(allowPostDraw.body.group.revealDate, '2026-12-26');
    assert.equal(allowPostDraw.body.group.allowViewOthersWishlist, true);

    // When allowViewOthersWishlist is true, everyone's wishlist is returned
    const visibleAllDetail = await request<{
      members: Array<{ userId: string; wishlist?: string }>;
    }>('GET', `/api/groups/${groupId}`, { token: admin.token });
    for (const m of visibleAllDetail.body.members) {
      assert.equal('wishlist' in m, true);
    }
  });
});
