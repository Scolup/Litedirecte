// © 2026 typeof (Scolup) | Licensed under AGPL 3.0
import { edFetch } from '../../core/fetch';
import { isFamilyAccount, requireCurrentAccount } from '../../core/request';
import { readResource } from '../../core/cache';
import type { EdContext } from '../../core/context';

export interface GetDocumentsOptions {
  /** Past school year (`2024-2025`); omit for the current one. */
  archive?: string;
  mockMode?: boolean;
  /** Skip the cache, fetch from the network, and write the result through. */
  force?: boolean;
}

export interface SchoolDocument {
  id?: number | string;
  libelle?: string;
  date?: string | Date;
  type?: string;
}

export interface FamilyDocuments {
  factures?: SchoolDocument[];
  notes?: SchoolDocument[];
  viescolaire?: SchoolDocument[];
  administratifs?: SchoolDocument[];
  adultes?: SchoolDocument[];
  inscriptions?: SchoolDocument[];
  entreprises?: SchoolDocument[];
}

/** Document endpoint and `listesPieces` flag per account type (docs: student/family/adult). */
function documentsEndpoint(typeCompte: string | undefined): string {
  switch (typeCompte) {
    case '1':
    case '2':
    case 'F':
      return '/familledocuments.awp';
    case 'T':
      return '/adultesDocuments.awp?listesPieces=0';
    case 'P':
    case 'A':
      return '/adultesDocuments.awp?listesPieces=1';
    default:
      return '/elevesDocuments.awp';
  }
}

/**
 * Documents namespace (no module check: EcoleDirecte exposes no verified module code for it).
 *
 * @example
 * ```ts
 * const docs = await ld.documents.getDocuments();
 * ```
 */
export class DocumentsNamespace {
  constructor(private ctx: EdContext) {}

  /**
   * Fetch administrative and school documents.
   *
   * @example
   * ```ts
   * const docs = await ld.documents.getDocuments();
   * ```
   */
  getDocuments = async (options: GetDocumentsOptions = {}): Promise<any> => {
    const account = requireCurrentAccount(this.ctx);
    const base = documentsEndpoint(account.typeCompte);
    const archive =
      isFamilyAccount(account) || options.archive
        ? `&archive=${encodeURIComponent(options.archive ?? '')}`
        : '';
    const separator = base.includes('?') ? '&' : '?';
    const endpoint = `${base}${separator}verbe=get${archive}`;
    return readResource<any>(this.ctx, 'documents', endpoint, {
      accountId: account.id,
      suffix: `${isFamilyAccount(account) ? 'family.' : ''}list.archive=${options.archive ?? ''}`,
      host: account.typeCompte === 'P' || account.typeCompte === 'A' ? 'apip' : 'api',
      mockMode: options.mockMode,
      force: options.force,
    });
  };

  downloadDocument = async (
    documentId: string | number,
    options: { type?: string; mockMode?: boolean } = {},
  ): Promise<Response> => {
    const type = options.type ? `&leTypeDeFichier=${encodeURIComponent(options.type)}` : '';
    const endpoint = `/telechargement.awp?verbe=get&fichierId=${documentId}${type}`;
    return edFetch<Response>(this.ctx, endpoint, {
      body: { forceDownload: 0 },
      isDownload: true,
      mockMode: options.mockMode,
    }) as Promise<Response>;
  };
}
