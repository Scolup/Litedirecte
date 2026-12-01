// © 2026 typeof (Scolup) | Licensed under AGPL 3.0
import { describe, it, expect, beforeEach, afterEach } from 'bun:test';
import type { Litedirecte } from '../src/index';
import { createTestClient, seedSession, testAccount } from './setup';

describe('Documents Module', () => {
  let originalFetch: typeof globalThis.fetch;
  let lastRequest: { url: string; method: string; body: any } | null = null;
  let ld: Litedirecte;

  beforeEach(async () => {
    originalFetch = globalThis.fetch;
    lastRequest = null;
    ({ ld } = createTestClient());
    await seedSession(ld.ctx.config.storage!, ld, testAccount(), 'test_token');
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    ld.destroy();
  });

  it('fetches documents and transforms fields correctly', async () => {
    globalThis.fetch = async (input, init) => {
      const urlStr = input.toString();
      const method = init?.method || 'GET';
      let parsedBody: any = undefined;
      if (init?.body) {
        const bodyStr = init.body.toString();
        if (bodyStr.startsWith('data=')) {
          parsedBody = JSON.parse(decodeURIComponent(bodyStr.substring(5)));
        } else {
          parsedBody = bodyStr;
        }
      }
      lastRequest = { url: urlStr, method, body: parsedBody };

      return new Response(
        JSON.stringify({
          code: 200,
          message: '',
          data: {
            factures: [
              {
                id: 101,
                libelle: 'Invoice Oct',
                taille: 1542,
              },
            ],
            administratifs: [
              {
                id: 202,
                libelle: 'Rules.pdf',
                signatureDemandee: '1',
              },
            ],
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    };

    const result = await ld.documents.getDocuments();

    expect(lastRequest).toBeDefined();
    expect(lastRequest!.url).toContain('https://api.ecoledirecte.com/v3/elevesDocuments.awp');
    expect(lastRequest!.method).toBe('POST');

    expect(result.factures).toBeDefined();
    expect(result.factures[0].id).toBe(101);
    expect(result.factures[0].libelle).toBe('Invoice Oct');
    expect(result.factures[0].taille).toBe(1542);

    expect(result.administratifs).toBeDefined();
    expect(result.administratifs![0].id).toBe(202);
    expect(result.administratifs![0].libelle).toBe('Rules.pdf');
    expect(result.administratifs![0].signatureDemandee).toBe('1');
  });

  it('uses the family endpoint and archive query for family accounts', async () => {
    ld.ctx.account = testAccount({ typeCompte: '1' });
    globalThis.fetch = async (input) => {
      lastRequest = { url: input.toString(), method: 'POST', body: undefined };
      return new Response(JSON.stringify({ code: 200, message: '', data: {} }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    };

    await ld.documents.getDocuments({ archive: '2024-2025' });

    expect(lastRequest!.url).toContain(
      'https://api.ecoledirecte.com/v3/familledocuments.awp?verbe=get&archive=2024-2025',
    );
  });

  it('uses the adult endpoint on apip for teachers', async () => {
    ld.ctx.account = testAccount({ typeCompte: 'P' });
    globalThis.fetch = async (input) => {
      lastRequest = { url: input.toString(), method: 'POST', body: undefined };
      return new Response(JSON.stringify({ code: 200, message: '', data: {} }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    };

    await ld.documents.getDocuments();

    expect(lastRequest!.url).toContain(
      'https://apip.ecoledirecte.com/v3/adultesDocuments.awp?listesPieces=1&verbe=get',
    );
  });

  it('downloads a document with fichierId/leTypeDeFichier query and forceDownload body', async () => {
    globalThis.fetch = async (input, init) => {
      lastRequest = {
        url: input.toString(),
        method: init?.method || 'GET',
        body: init?.body?.toString() ?? '',
      };
      return new Response('file', { status: 200 });
    };

    const response = await ld.documents.downloadDocument(321, { type: 'Note' });

    expect(await response.text()).toBe('file');
    expect(lastRequest!.url).toContain('fichierId=321');
    expect(lastRequest!.url).toContain('leTypeDeFichier=Note');
    expect(lastRequest!.body).toBe('forceDownload=0');
  });
});
