// ============================================================
// Journal des changements de barèmes décidés par les OPCO (data/changements.json).
// Une entrée par changement de valeur chiffrée qu'un OPCO a lui-même décidé, à la date d'effet qu'il publie.
// Nos propres corrections de données n'y entrent jamais : les présenter comme une décision d'OPCO serait faux.
// L'adresse et l'extrait sont recopiés des barèmes (data/opcos), mot pour mot.
// ============================================================

import { z } from 'zod';
import changementsData from '../data/changements.json';

/** AAAA-MM-JJ, date réelle du calendrier (2026-02-30 refusée). */
const DateEffetSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'date attendue au format AAAA-MM-JJ')
  .refine((s) => {
    const d = new Date(`${s}T00:00:00Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
  }, 'date inexistante dans le calendrier');

export const ChangementOpcoSchema = z
  .object({
    /** Date d'effet publiée par l'OPCO. */
    date_effet: DateEffetSchema,
    /** Slug de l'OPCO (data/opcos). */
    opco: z.string().min(1),
    /** Identifiant de la variante de branche, null pour le barème général de l'OPCO. */
    branche: z.string().min(1).nullable(),
    /** Nom du champ de données concerné (ex. prise_en_charge_salaires). */
    champ: z.string().min(1),
    /** Valeurs lisibles, avec leur unité. */
    avant: z.string().min(1),
    apres: z.string().min(1),
    source_url: z.string().url().startsWith('https://'),
    /** Mot pour mot, 300 caractères au plus. */
    extrait: z.string().min(1).max(300),
  })
  .strict();

export type ChangementOpco = z.infer<typeof ChangementOpcoSchema>;

/** Changements validés au chargement, du plus récent au plus ancien. */
export const CHANGEMENTS_OPCO: ChangementOpco[] = z
  .array(ChangementOpcoSchema)
  .parse(changementsData)
  .sort((a, b) => b.date_effet.localeCompare(a.date_effet));
