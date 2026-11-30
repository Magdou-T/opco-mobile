// Encart du montant express (accueil) : lecture de la saisie, sans valeur de @opco/core (le module part avec l'encart,
// dans le lot initial de l'accueil ; le calcul et les données arrivent plus tard par `import()`).
import type { EntrepriseInfo } from '@opco/core';

/**
 * SIRET à envoyer à la Table SIRET-OPCO pour l'entreprise choisie : celui que l'utilisateur a saisi (14 chiffres,
 * séparateurs retirés) quand il est d'un établissement de cette entreprise, sinon celui du siège ; null sans SIRET.
 */
export function siretAInterroger(saisie: string, entreprise: EntrepriseInfo): string | null {
  const chiffres = /^[\d\s.\-]+$/.test(saisie.trim()) ? saisie.replace(/\D/g, '') : '';
  if (chiffres.length === 14 && chiffres.startsWith(entreprise.siren)) return chiffres;
  return entreprise.siege.siret || null;
}

/** IDCC saisi : un à quatre chiffres, complétés à quatre (« 573 » devient « 0573 ») ; null pour toute autre saisie. */
export function idccSaisi(saisie: string): string | null {
  const texte = saisie.trim();
  return /^\d{1,4}$/.test(texte) ? texte.padStart(4, '0') : null;
}
