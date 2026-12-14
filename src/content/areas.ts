/**
 * The site's three application areas and their pages, as the ad platforms are told of them. The names are fixed on
 * purpose: Meta's reports and custom conversions are built on them, so renaming one starts a new series there.
 * The area names are the same words as the enquiry form's "area of interest" (src/content/enquiry.ts, INTERESTS),
 * so a page viewed and an enquiry sent about it read alike.
 */

export type Area = 'Façade & Cladding' | 'Advanced Flooring' | 'Wall Panels'

const AREAS: { root: string; area: Area }[] = [
  { root: '/facade-cladding', area: 'Façade & Cladding' },
  { root: '/advanced-flooring', area: 'Advanced Flooring' },
  { root: '/wall-panels', area: 'Wall Panels' },
]

/** every application page: the three areas' own pages and the nine systems and applications under them */
const PAGES: Record<string, string> = {
  '/facade-cladding': 'Façade & Cladding',
  '/facade-cladding/unitized-thin-concrete-facade': 'Unitized Thin Concrete Façade',
  '/facade-cladding/rainscreen-cladding': 'Rainscreen Cladding',
  '/facade-cladding/stud-frame-cladding': 'Stud Frame Cladding',
  '/advanced-flooring': 'Advanced Flooring',
  '/advanced-flooring/data-ai-centres': 'Data & AI Centres',
  '/advanced-flooring/automated-warehouse': 'Automated Warehouse',
  '/advanced-flooring/semiconductor-plant': 'Semiconductor Plant',
  '/wall-panels': 'Wall Panels',
  '/wall-panels/affordable-housing': 'Affordable housing',
  '/wall-panels/industrial-building': 'Industrial building',
  '/wall-panels/frame-structure': 'Frame structure',
}

const bare = (path: string) => path.replace(/\/+$/, '') || '/'

/** the area a page belongs to, if it is one of the application pages */
export function areaOf(path: string): Area | undefined {
  const p = bare(path)
  return PAGES[p] ? AREAS.find((a) => p === a.root || p.startsWith(a.root + '/'))?.area : undefined
}

/** an application page's name and area, or nothing for any other page */
export function applicationOf(path: string): { name: string; area: Area } | undefined {
  const p = bare(path)
  const area = areaOf(p)
  return area ? { name: PAGES[p], area } : undefined
}
