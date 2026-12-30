export function catalogPage(label: string): boolean;
export function evidenceFormatter(text: (key: string, values?: Record<string, unknown>) => string): {
  imageLabel(value: string): string;
  evidenceLocation(value: string, heading?: string): string;
  evidenceProse(value: string | null | undefined): string;
};
