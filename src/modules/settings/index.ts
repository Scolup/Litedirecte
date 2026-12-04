// © 2026 typeof (Scolup) | Licensed under AGPL 3.0
import { edFetch } from '../../core/fetch';
import { EdUnsupportedModuleError } from '../../core/errors';
import { isFamilyAccount, postOptions, requireCurrentAccount } from '../../core/request';
import { readResource } from '../../core/cache';
import type { EdContext } from '../../core/context';

/** `{segment}` of the `Préférences/{segment}/{name}/id_{id}` path (docs: settings). */
const PREFERENCE_SEGMENTS: Record<string, string> = {
  '1': 'Familles_1',
  '2': 'Familles_2',
  F: 'Familles_1',
  E: 'Elèves',
  A: 'Personnels',
  P: 'Professeurs',
  T: 'entreprise',
};

export interface SettingsOptions {
  mockMode?: boolean;
  /** Skip the cache, fetch from the network, and write the result through. */
  force?: boolean;
}

export interface UpdateSettingsData {
  email?: string;
  portable?: string;
  questionSecrete?: string;
  reponse?: string;
  nouveauMotDePasse?: string;
  identifiant?: string;
}

/**
 * Settings namespace (no module check: EcoleDirecte exposes no verified module code for it).
 *
 * @example
 * ```ts
 * const settings = await ld.settings.getSettings();
 * ```
 */
export class SettingsNamespace {
  constructor(private ctx: EdContext) {}

  /**
   * Fetch the login's personal settings.
   *
   * @example
   * ```ts
   * const settings = await ld.settings.getSettings();
   * ```
   */
  getSettings = async (options: SettingsOptions = {}): Promise<any> => {
    const account = requireCurrentAccount(this.ctx);
    const endpoint = `/logins/${account.idLogin}.awp?verbe=get`;
    return readResource<any>(this.ctx, 'settings', endpoint, {
      accountId: account.id,
      suffix: 'list',
      mockMode: options.mockMode,
      force: options.force,
    });
  };

  getFamilyContactDetails = async (options: SettingsOptions = {}): Promise<unknown> => {
    const account = requireCurrentAccount(this.ctx);
    if (!isFamilyAccount(account)) {
      throw new EdUnsupportedModuleError(
        'Contact details require a family account',
        'FAMILY_DETAILS',
      );
    }
    return readResource(this.ctx, 'settings', '/famillecoordonnees.awp?verbe=get', {
      ...options,
      accountId: account.id,
      suffix: 'family.contact',
    });
  };

  /**
   * Update personal settings (email, phone, password, ...).
   *
   * @example
   * ```ts
   * await ld.settings.updateSettings({ email: 'new@example.com' });
   * ```
   */
  updateSettings = async (
    data: UpdateSettingsData,
    options: SettingsOptions = {},
  ): Promise<any> => {
    const account = requireCurrentAccount(this.ctx);
    const payload: Record<string, string> = {
      identifiant: account.identifiant,
      ...data,
    };
    if (data.nouveauMotDePasse) {
      payload.confirmationMotDePasse = data.nouveauMotDePasse;
    }
    const endpoint = `/logins/${account.idLogin}.awp?verbe=put`;
    return edFetch<any>(this.ctx, endpoint, postOptions(payload, { mockMode: options.mockMode }));
  };

  /**
   * Toggle visual accessibility preferences.
   *
   * @example
   * ```ts
   * await ld.settings.updateAccessibility(true);
   * ```
   */
  updateAccessibility = async (
    enabled: boolean,
    options: SettingsOptions = {},
  ): Promise<{ success: boolean }> => {
    const account = requireCurrentAccount(this.ctx);
    const segment = PREFERENCE_SEGMENTS[account.typeCompte] ?? 'Elèves';

    return edFetch<{ success: boolean }>(
      this.ctx,
      `/parametreIndividuel.awp?verbe=put`,
      postOptions(
        {
          path: `Préférences/${segment}/accessibiliteVisuelle/id_${account.id}`,
          value: enabled ? '1' : '0',
        },
        { mockMode: options.mockMode },
      ),
    );
  };
}
