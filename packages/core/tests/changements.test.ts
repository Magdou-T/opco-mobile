// Journal des changements de barèmes décidés par les OPCO (data/changements.json).
import { describe, it, expect } from 'vitest';
import { CHANGEMENTS_OPCO, ChangementOpcoSchema, type ChangementOpco } from '../src/changements';
import { EMBEDDED_OPCOS } from '../src/data';

/** Toutes les chaînes d'un objet de données, à toute profondeur. */
function chaines(valeur: unknown): string[] {
  if (typeof valeur === 'string') return [valeur];
  if (Array.isArray(valeur)) return valeur.flatMap(chaines);
  if (valeur && typeof valeur === 'object') return Object.values(valeur).flatMap(chaines);
  return [];
}

const valide: ChangementOpco = {
  date_effet: '2026-10-21',
  opco: 'akto',
  branche: 'hcr',
  champ: 'prise_en_charge_salaires',
  avant: 'Non prise en charge',
  apres: '14 €/h',
  source_url: 'https://www.akto.fr/regles-de-prise-en-charge-hotels-cafes-restaurants/',
  extrait: 'La rémunération est prise en charge.',
};

describe('journal des changements décidés par les OPCO', () => {
  it('chaque changement est valide, pointe vers un OPCO et une branche existants', () => {
    for (const c of CHANGEMENTS_OPCO) {
      expect(ChangementOpcoSchema.safeParse(c).success).toBe(true);
      const o = EMBEDDED_OPCOS.find((x) => x.slug === c.opco);
      expect(o).toBeDefined();
      if (c.branche) expect(o!.variantes_branche?.some((v) => v.id === c.branche)).toBe(true);
    }
  });

  it('trié du plus récent au plus ancien', () => {
    const d = CHANGEMENTS_OPCO.map((c) => c.date_effet);
    expect(d).toEqual([...d].sort().reverse());
  });

  it("le champ, l'adresse et l'extrait viennent des données de l'OPCO (rien d'inventé)", () => {
    for (const c of CHANGEMENTS_OPCO) {
      const o = EMBEDDED_OPCOS.find((x) => x.slug === c.opco)!;
      const cible: object = c.branche ? o.variantes_branche!.find((v) => v.id === c.branche)! : o;
      expect(Object.keys(cible), `${c.opco} ${c.branche} : champ ${c.champ}`).toContain(c.champ);
      const textes = chaines(o);
      expect(textes, `${c.opco} : adresse ${c.source_url}`).toContain(c.source_url);
      expect(textes.some((t) => t.includes(c.extrait)), `${c.opco} : extrait introuvable mot pour mot`).toBe(true);
    }
  });

  it('le schéma refuse une date mal formée, une adresse non https et un extrait trop long', () => {
    expect(ChangementOpcoSchema.safeParse(valide).success).toBe(true);
    expect(ChangementOpcoSchema.safeParse({ ...valide, branche: null }).success).toBe(true);
    expect(ChangementOpcoSchema.safeParse({ ...valide, date_effet: '21/10/2026' }).success).toBe(false);
    expect(ChangementOpcoSchema.safeParse({ ...valide, date_effet: '2026-02-30' }).success).toBe(false);
    expect(ChangementOpcoSchema.safeParse({ ...valide, source_url: 'http://www.akto.fr/' }).success).toBe(false);
    expect(ChangementOpcoSchema.safeParse({ ...valide, extrait: 'x'.repeat(301) }).success).toBe(false);
    expect(ChangementOpcoSchema.safeParse({ ...valide, avant: '' }).success).toBe(false);
    expect(ChangementOpcoSchema.safeParse({ ...valide, inconnu: 1 }).success).toBe(false);
  });
});
