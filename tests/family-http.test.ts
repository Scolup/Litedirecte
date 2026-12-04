import { expect, test } from 'bun:test';
import { createMemoryStorage, Litedirecte } from '../src';
import { mockRawAccount } from './helpers';

test('family HTTP requests use either the selected child or the family session', async () => {
  const paths: string[] = [];
  const account = {
    ...mockRawAccount,
    typeCompte: '2',
    profile: {
      ...mockRawAccount.profile,
      eleves: [
        { id: 21, prenom: 'Camille', nom: 'Test' },
        { id: 42, prenom: 'Sacha', nom: 'Test' },
      ],
    },
  };
  const server = Bun.serve({
    hostname: '127.0.0.1',
    port: 0,
    fetch(request) {
      const { pathname, searchParams } = new URL(request.url);
      paths.push(`${request.method} ${pathname}`);
      if (pathname === '/login.awp') {
        if (searchParams.has('gtk'))
          return Response.json({}, { headers: { 'Set-Cookie': 'GTK=test' } });
        return Response.json(
          { code: 200, token: 'fixture-token', data: { accounts: [account] } },
          { headers: { 'X-Token': 'fixture-token' } },
        );
      }
      if (request.headers.get('x-token') !== 'fixture-token')
        return new Response(null, { status: 401 });
      if (pathname === '/eleves/42/viescolaire.awp') {
        return Response.json({ code: 210, message: '', data: null });
      }
      const payloads: Record<string, unknown> = {
        '/eleves/21/notes.awp': { notes: [{ id: 21 }] },
        '/eleves/42/notes.awp': { notes: [{ id: 42 }] },
        '/E/42/emploidutemps.awp': [],
        '/Eleves/42/cahierdetexte.awp': {},
        '/famillecoordonnees.awp': { email: 'family@example.test' },
        '/familles/9876/messages.awp': { messages: { received: [] } },
        '/eleves/42/messages.awp': { messages: { received: [{ id: 304 }] } },
        '/eleves/42/messages/304.awp': { id: 304, subject: 'Child message' },
        '/cloud/E/42.awp': [],
        '/familledocuments.awp': { administratifs: [{ id: '9', libelle: 'Certificat' }] },
        '/comptes/detail.awp': { comptes: [{ libelle: 'Scolarité', solde: 18.5 }] },
        '/factures.awp': [{ id: '13', libelle: 'Facture' }],
        '/2/9876/postits.awp': [{ id: 14 }],
        '/cloud/2/9876.awp': [],
      };
      if (!(pathname in payloads) || request.method !== 'POST')
        return new Response(null, { status: 404 });
      return Response.json({ code: 200, data: payloads[pathname] });
    },
  });
  const config = {
    proxyUrl: server.url.origin,
    storage: createMemoryStorage(),
    fetchInterval: 0,
    maxRetries: 0,
  };
  const client = new Litedirecte(config);
  const restored = new Litedirecte(config);
  try {
    await client.auth.login('fixture-parent', 'fixture-secret', { __internal: true });
    expect(client.auth.isFamilyAccount()).toBe(true);
    expect(client.auth.getChildren().map((child) => child.id)).toEqual([21, 42]);
    expect((await client.grades.getGrades()).notes).toEqual([{ id: 21 }]);
    await expect(client.auth.selectChild(999)).rejects.toMatchObject({ code: 'INVALID_ARGUMENT' });
    await client.auth.selectChild(42);
    expect((await client.grades.getGrades()).notes).toEqual([{ id: 42 }]);
    await client.timetable.getTimetable();
    await client.homework.getHomework();
    expect(await client.attendance.getAttendance()).toEqual({});
    expect(await client.settings.getFamilyContactDetails()).toEqual({
      email: 'family@example.test',
    });
    await client.messages.getMessages();
    expect((await client.documents.getDocuments()).administratifs[0].id).toBe('9');
    expect((await client.finances.getAccounts())[0]?.solde).toBe(18.5);
    expect((await client.finances.getInvoices())[0]?.id).toBe('13');
    expect(await client.timeline.getCommonTimeline()).toEqual({ postits: [{ id: 14 }] });
    const all = await client.getAll({ ignore: ['timeline', 'qcms', 'settings'] });
    expect(all.errors).toEqual({});
    expect(all).not.toHaveProperty('cloud');
    expect(paths.some((request) => request.includes('/cloud/'))).toBe(false);
    expect((await client.messages.getMessages({ childId: 42 })).messages.received).toEqual([
      { id: 304 },
    ]);
    expect((await client.messages.getMessage(304, { childId: 42 })).subject).toBe('Child message');
    expect(await client.cloud.getCloud({ childId: 42 })).toEqual([]);
    await expect(client.cloud.getCloud({ childId: 999 })).rejects.toMatchObject({
      code: 'UNSUPPORTED_MODULE',
    });
    await expect(client.homework.markAsDone([1])).rejects.toMatchObject({
      code: 'UNSUPPORTED_MODULE',
    });
    expect((await client.messages.getMessages()).messages.received).toEqual([]);
    expect(paths).toContain('POST /familles/9876/messages.awp');
    expect(await restored.auth.loadSession()).toBe(true);
    expect(restored.auth.getAccount()?.id).toBe(9876);
    expect(restored.auth.getActiveChild()?.id).toBe(42);
  } finally {
    client.destroy();
    restored.destroy();
    server.stop(true);
  }
});
