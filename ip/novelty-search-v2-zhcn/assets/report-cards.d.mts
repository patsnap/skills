type SourceLink = { label: string; href: string };
type Judgment = 'disclosed' | 'not_disclosed' | 'not_mentioned' | 'material_gap' | null;
type Finding = { judgment: Judgment; disclosure_type?: 'explicit' | 'implicit' | 'mixed' | null };
type CardLabels = Record<'disclosed' | 'explicit' | 'implicit' | 'mixed' | 'not_disclosed' |
  'not_mentioned' | 'material_gap' | 'points' | 'choose' | 'original' | 'decision' | 'website', string> & { missingFigure?: string };
export const cardLabels: CardLabels;
type Passage = {
  label: string;
  sourceId: string;
  segments: (string | { text: string; features: number[]; matches?: string[] })[];
};
type Drawing = { label: string; sourceId: string; anchor?: string } &
  ({ sha256: string; missingReason?: never } | { sha256?: never; missingReason: string });
interface ReaderDocument {
  anchor: string;
  publication: string;
  title: string;
  date: string;
  applicantText?: string;
  url?: string;
  features: { title: string; fact: Finding & { feature: string; reason: string }; sources: SourceLink[] }[];
  sections: { id: string; label: string; rows?: Passage[]; drawings?: Drawing[] }[];
}
export function disclosureBadge(fact: Finding, publication: string, number: number, labels?: CardLabels): string;
export function routeSteps(steps: { title: string; body: string | (string | SourceLink)[]; sources?: SourceLink[] }[]): string;
export function patentReader(doc: ReaderDocument, labels?: CardLabels): string;
