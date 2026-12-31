declare module '*checks/lib.mjs' {
  export function contrastRatio(foreground: string, background: string): number | null;
}

declare module '*checks/cascade.mjs' {
  export function iterateRules(css: string): Array<{
    selector: string;
    body: string;
    index: number;
    line: number;
  }>;
}
