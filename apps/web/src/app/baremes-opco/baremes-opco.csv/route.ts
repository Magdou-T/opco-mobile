import { EMBEDDED_OPCOS } from '@opco/core';
import { csvDesBaremes } from '@/lib/baremes';

export const dynamic = 'force-static';

/** /baremes-opco/baremes-opco.csv : les barèmes des OPCO et des branches en données ouvertes (Licence Ouverte 2.0 d'Etalab). */
export function GET() {
  return new Response(csvDesBaremes(EMBEDDED_OPCOS, new Date()), { headers: { 'Content-Type': 'text/csv; charset=utf-8' } });
}
