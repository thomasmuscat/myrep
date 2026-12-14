/**
 * Brouillon d'inscription conservé en mémoire entre l'étape 1 et l'étape 2.
 *
 * Auparavant l'e-mail et le MOT DE PASSE transitaient par les paramètres de
 * navigation : sur le web ils apparaissaient en clair dans l'URL et l'historique
 * du navigateur. Ce module ne persiste rien sur le disque.
 */
export interface RegistrationDraft {
  name: string;
  email: string;
  password: string;
}

let draft: RegistrationDraft | null = null;

export const setRegistrationDraft = (value: RegistrationDraft) => {
  draft = value;
};

export const getRegistrationDraft = (): RegistrationDraft | null => draft;

export const clearRegistrationDraft = () => {
  draft = null;
};
