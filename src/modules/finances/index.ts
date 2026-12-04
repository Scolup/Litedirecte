import type { EdContext } from '../../core/context';
import { EdUnsupportedModuleError } from '../../core/errors';
import { edFetch } from '../../core/fetch';
import { isFamilyAccount, requireCurrentAccount } from '../../core/request';
import type { SchoolDocument } from '../documents/index';

export interface FinancialEntry {
  date?: string | Date;
  libelle?: string;
  montant?: number;
  lettrage?: string;
  idPieceJointe?: number;
}

export interface FinancialAccount {
  id?: number;
  libelle?: string;
  libelleCompte?: string;
  solde?: number;
  ecritures?: FinancialEntry[];
  avenir?: FinancialEntry[];
}

export class FinancesNamespace {
  constructor(private ctx: EdContext) {}

  private requireFamily(): void {
    if (!isFamilyAccount(requireCurrentAccount(this.ctx))) {
      throw new EdUnsupportedModuleError('Finances are available for family accounts', 'FINANCES');
    }
  }

  getAccounts = async (): Promise<FinancialAccount[]> => {
    this.requireFamily();
    const data = await edFetch<{ comptes?: FinancialAccount[] }>(
      this.ctx,
      '/comptes/detail.awp?verbe=get',
      { method: 'POST', body: {} },
    );
    return data?.comptes ?? [];
  };

  getInvoices = async (archive = ''): Promise<SchoolDocument[]> => {
    this.requireFamily();
    const data = await edFetch<SchoolDocument[]>(
      this.ctx,
      `/factures.awp?verbe=get&archive=${encodeURIComponent(archive)}`,
      { method: 'POST', body: {} },
    );
    return Array.isArray(data) ? data : [];
  };
}
