import path from 'node:path';
import ts from 'typescript';
import { NEW_PRIMITIVE_META } from '../src/data/registry/new-primitives';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(__dirname, '..');
const SRC = `${path.join(ROOT, 'src')}${path.sep}`;

let cachedProgram: ts.Program | null = null;
function program() {
  if (cachedProgram) return cachedProgram;
  const parsed = ts.getParsedCommandLineOfConfigFile(path.join(ROOT, 'tsconfig.app.json'), {}, {
    ...ts.sys,
    onUnRecoverableConfigFileDiagnostic: () => undefined,
  });
  if (!parsed) throw new Error('tsconfig.app.json could not be parsed');
  cachedProgram = ts.createProgram(parsed.fileNames, parsed.options);
  return cachedProgram;
}

function unexportedReferencedTypes() {
  const prog = program();
  const checker = prog.getTypeChecker();
  const index = prog.getSourceFile(path.join(ROOT, 'src/index.ts'))!;
  const resolve = (symbol: ts.Symbol) => (symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol);
  const exported = new Set(checker.getExportsOfModule(checker.getSymbolAtLocation(index)!).map(resolve));
  const isNamedType = (symbol: ts.Symbol) =>
    Boolean(symbol.flags & (ts.SymbolFlags.Interface | ts.SymbolFlags.TypeAlias | ts.SymbolFlags.Enum)) &&
    (symbol.declarations ?? []).some((d) => d.getSourceFile().fileName.startsWith(SRC));

  const missing = new Map<string, string>();
  const seen = new Set<ts.Symbol>();
  const walkDeclaration = (declaration: ts.Node, via: string) => {
    const visit = (node: ts.Node) => {
      if (ts.isTypeReferenceNode(node) || ts.isExpressionWithTypeArguments(node) || ts.isTypeQueryNode(node)) {
        const target = ts.isTypeReferenceNode(node) ? node.typeName : ts.isTypeQueryNode(node) ? node.exprName : node.expression;
        const raw = checker.getSymbolAtLocation(target);
        const symbol = raw && resolve(raw);
        if (symbol && isNamedType(symbol) && !seen.has(symbol)) {
          seen.add(symbol);
          if (!exported.has(symbol)) missing.set(symbol.getName(), `${via} → ${symbol.getName()} (${path.relative(ROOT, symbol.declarations![0].getSourceFile().fileName)})`);
          for (const d of symbol.declarations ?? []) walkDeclaration(d, `${via} → ${symbol.getName()}`);
        }
      }
      ts.forEachChild(node, visit);
    };
    if (ts.isFunctionDeclaration(declaration) || ts.isVariableDeclaration(declaration)) {
      ts.forEachChild(declaration, (child) => {
        if (!ts.isBlock(child)) visit(child);
      });
      if (ts.isVariableDeclaration(declaration) && declaration.initializer && ts.isCallExpression(declaration.initializer)) {
        declaration.initializer.typeArguments?.forEach(visit);
        declaration.initializer.arguments.forEach((arg) => {
          if (ts.isFunctionExpression(arg) || ts.isArrowFunction(arg)) arg.parameters.forEach(visit);
        });
      }
    } else visit(declaration);
  };

  for (const symbol of exported) {
    seen.add(symbol);
    for (const declaration of symbol.declarations ?? []) {
      if (declaration.getSourceFile().fileName.startsWith(SRC)) walkDeclaration(declaration, symbol.getName());
    }
  }
  return [...missing.values()].sort();
}

function apiSurfaceMetrics() {
  const prog = program();
  const checker = prog.getTypeChecker();
  const index = prog.getSourceFile(path.join(ROOT, 'src/index.ts'))!;
  const resolve = (symbol: ts.Symbol) => (symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol);
  const exportsList = checker.getExportsOfModule(checker.getSymbolAtLocation(index)!).map((s) => ({ name: s.getName(), symbol: resolve(s) }));
  const isSrc = (symbol: ts.Symbol) => (symbol.declarations ?? []).some((d) => d.getSourceFile().fileName.startsWith(SRC));
  const isType = (symbol: ts.Symbol) => Boolean(symbol.flags & (ts.SymbolFlags.Interface | ts.SymbolFlags.TypeAlias | ts.SymbolFlags.Enum));

  // Keep the existing API budget intact and account for the two new families separately.
  const expansion = new Set(NEW_PRIMITIVE_META
    .filter(meta => meta.category === 'CREATIVE' || meta.category === 'GENERAL')
    .map(meta => path.join(SRC, 'components', `${meta.name}.tsx`)));
  const artwork = new Set([
    'FlipClock',
  ].map(name => path.join(SRC, 'components', `${name}.tsx`)));
  const utilities = new Set([
    'ImageCropper', 'TimeRange', 'FileTree', 'MultiSelect', 'SplitPane', 'PasswordField', 'CodeBlock', 'Rating',
  ].map(name => path.join(SRC, 'components', `${name}.tsx`)));
  // New public modules have their own reviewed limits. A new component
  // cannot consume any spare allowance in another family.
  const limits = new Map<string, number>([
    ['ImagePalette', 4],
    ['GradientEditor', 4],
    ['FocalPoint', 6],
    ['AspectRatioPicker', 6],
    ['SketchPad', 5],
    ['CopyButton', 4],
    ['SearchField', 7],
    ['DatePicker', 6],
    ['Heatmap', 5],
    ['Sparkline', 6],
    ['SuggestionRow', 6],
    ['CitationChip', 6],
    ['AttachmentTray', 6],
    ['VoiceMeter', 6],
    ['Stepper', 7],
    ['Drawer', 9],
    ['MemoryNote', 7],
    ['TokenMeter', 4],
    ['SelectList', 5],
  ]);
  const additions = new Map<string, { exports: number; ownProps: number }>();
  const practical = { exports: 0, ownProps: 0 };
  const art = { exports: 0, ownProps: 0 };
  const base = { exports: 0, ownProps: 0 };
  const added = { exports: 0, ownProps: 0 };
  let withForcedState = 0;
  let withClassName = 0;
  for (const { name, symbol } of exportsList) {
    const files = symbol.declarations?.map(decl => decl.getSourceFile().fileName) ?? [];
    const candidate = files.map(file => path.basename(file, '.tsx')).find(id => limits.has(id));
    if (candidate && !additions.has(candidate)) additions.set(candidate, { exports: 0, ownProps: 0 });
    const group = candidate ? additions.get(candidate)!
      : files.some(file => utilities.has(file)) ? practical
      : files.some(file => artwork.has(file)) ? art
      : files.some(file => expansion.has(file)) ? added : base;
    group.exports += 1;
    if (!isType(symbol) || !name.endsWith('Props') || !isSrc(symbol)) continue;
    const declaration = (symbol.declarations ?? [])[0];
    if (!declaration) continue;
    const props = checker.getApparentType(checker.getTypeAtLocation(declaration)).getProperties().filter((p) => {
      const decl = (p.declarations ?? [])[0];
      return decl && decl.getSourceFile().fileName.startsWith(SRC);
    });
    const names = props.map((p) => p.getName());
    group.ownProps += names.length;
    if (names.includes('forcedState')) withForcedState += 1;
    if (names.includes('className') || names.includes('style')) withClassName += 1;
  }
  return { base, added, art, practical, additions, limits, withForcedState, withClassName };
}

describe('public API surface', () => {
  it('exports every type that an exported symbol references', () => {
    expect(unexportedReferencedTypes()).toEqual([]);
  }, 15_000);

  it('stays within the consolidated API surface budget', () => {
    const metrics = apiSurfaceMetrics();
    expect(metrics.base.exports).toBeLessThanOrEqual(115);
    expect(metrics.base.ownProps).toBeLessThanOrEqual(315);
    expect(metrics.added.exports).toBeLessThanOrEqual(36);
    expect(metrics.added.ownProps).toBeLessThanOrEqual(96);
    expect(metrics.art.exports).toBeLessThanOrEqual(14);
    expect(metrics.art.ownProps).toBeLessThanOrEqual(19);
    expect(metrics.practical.exports).toBeLessThanOrEqual(18);
    expect(metrics.practical.ownProps).toBeLessThanOrEqual(48);
    for (const [component, limit] of metrics.limits) {
      const current = metrics.additions.get(component);
      expect(current, component).toBeDefined();
      expect(current!.ownProps, component).toBeGreaterThan(0);
      expect(current!.ownProps, component).toBeLessThanOrEqual(limit);
      expect(current!.exports, component).toBeLessThanOrEqual(4);
    }
    expect(metrics.withForcedState).toBe(0);
    expect(metrics.withClassName).toBe(0);
  }, 15_000);
});
