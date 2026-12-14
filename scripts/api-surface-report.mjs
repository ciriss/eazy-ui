#!/usr/bin/env node
// Measures the public API surface against the signed-off halving targets.
// Read-only: analyzes src/index.ts with the TypeScript compiler API.
import path from 'node:path';
import ts from 'typescript';

const ROOT = path.resolve(import.meta.dirname, '..');
const SRC = `${path.join(ROOT, 'src')}${path.sep}`;

const parsed = ts.getParsedCommandLineOfConfigFile(path.join(ROOT, 'tsconfig.app.json'), {}, {
  ...ts.sys,
  onUnRecoverableConfigFileDiagnostic: () => undefined,
});
const prog = ts.createProgram(parsed.fileNames, parsed.options);
const checker = prog.getTypeChecker();
const index = prog.getSourceFile(path.join(ROOT, 'src/index.ts'));
const resolve = (symbol) => (symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol);
const exportsList = checker.getExportsOfModule(checker.getSymbolAtLocation(index)).map((s) => ({ name: s.getName(), symbol: resolve(s) }));

const isSrc = (symbol) => (symbol.declarations ?? []).some((d) => d.getSourceFile().fileName.startsWith(SRC));
const isType = (symbol) => Boolean(symbol.flags & (ts.SymbolFlags.Interface | ts.SymbolFlags.TypeAlias | ts.SymbolFlags.Enum));

const values = exportsList.filter((e) => !isType(e.symbol));
const types = exportsList.filter((e) => isType(e.symbol));

const HTML_TAGS = new Set(['className', 'style']);
let ownProps = 0;
let propsTypes = 0;
let withForcedState = 0;
let withClassName = 0;
let zeroRequired = 0;
const perComponent = [];

for (const { name, symbol } of types) {
  if (!name.endsWith('Props')) continue;
  if (!isSrc(symbol)) continue;
  propsTypes += 1;
  const declaration = (symbol.declarations ?? [])[0];
  const type = checker.getTypeAtLocation(declaration);
  const apparent = checker.getApparentType(type);
  const props = apparent.getProperties().filter((p) => {
    const decl = (p.declarations ?? [])[0];
    return decl && decl.getSourceFile().fileName.startsWith(SRC);
  });
  const names = props.map((p) => p.getName());
  ownProps += names.length;
  if (names.includes('forcedState')) withForcedState += 1;
  if (names.includes('className') || names.includes('style')) withClassName += 1;
  const required = props.filter((p) => !(p.flags & ts.SymbolFlags.Optional) && !(ts.isPropertySignature((p.declarations ?? [])[0]) && (p.declarations[0]).questionToken));
  const requiredCount = props.filter((p) => {
    const decl = (p.declarations ?? [])[0];
    return decl && ts.isPropertySignature(decl) && !decl.questionToken;
  }).length;
  if (requiredCount === 0) zeroRequired += 1;
  perComponent.push({ name, props: names.length, required: requiredCount, forcedState: names.includes('forcedState') });
  void required;
}

perComponent.sort((a, b) => b.props - a.props);
const report = {
  exports: exportsList.length,
  values: values.length,
  types: types.length,
  propsTypes,
  ownProps,
  withForcedState,
  withClassName,
  zeroRequired,
  targets: { exports: 115, ownProps: 315, forcedState: 0 },
  largest: perComponent.slice(0, 12),
};
console.log(JSON.stringify(report, null, 2));
