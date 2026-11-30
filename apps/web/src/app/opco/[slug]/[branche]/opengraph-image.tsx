import { EMBEDDED_OPCOS } from '@opco/core';
import { branchesPubliees, dateDeLaNote } from '@/lib/baremes';
import { dateFr } from '@/lib/format';
import { imageDePartage, TAILLE_IMAGE, TYPE_IMAGE } from '@/lib/image-de-partage';

// Image de partage d'une page de branche : son titre et la date de vérification de la branche.
export const alt = "Barème de prise en charge 2026 d'une branche professionnelle";
export const size = TAILLE_IMAGE;
export const contentType = TYPE_IMAGE;
// Export statique : l'image est produite une fois, au build, pour les seules branches publiées.
export const dynamic = 'force-static';
export const dynamicParams = false;

const BRANCHES = branchesPubliees(EMBEDDED_OPCOS);

export function generateStaticParams() {
  return BRANCHES.map((b) => ({ slug: b.opco.slug, branche: b.variante.id }));
}

export default async function Image({ params }: { params: Promise<{ slug: string; branche: string }> }) {
  const { slug, branche } = await params;
  const b = BRANCHES.find((x) => x.opco.slug === slug && x.variante.id === branche);
  const verifie = b ? (dateDeLaNote(b.variante.note) ?? b.opco.derniere_verification ?? null) : null;
  return imageDePartage({
    surtitre: verifie ? `Barème de branche · vérifié le ${dateFr(verifie)}` : 'Barème de branche',
    titre: b?.titre ?? 'Barème de branche',
    pastille: 'Plafonds, conventions collectives, sources',
  });
}
