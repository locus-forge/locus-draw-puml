import type { DiagramSource, SourceDiagnostic } from '@locus-forge/locus-draw/source';

export interface SourceLocation { line: number; column: number }
export type SourceLocations = Record<string, SourceLocation>;
export type LocatedSourceDiagnostic = SourceDiagnostic & SourceLocation & {
  severity: 'error' | 'warning';
  sourcePath: string;
};
export interface PlantumlSourceResult {
  source: Readonly<DiagramSource>;
  diagnostics: LocatedSourceDiagnostic[];
  locations: SourceLocations;
}
