// Undefined names: type-checks the screens (src/ui, plain JavaScript) with TypeScript and fails only on
// "Cannot find name" (TS2304) and "Did you mean" (TS2552), the errors a typo or a deleted helper leaves behind.
// Every other type complaint is ignored: the screens are not typed. Bare globals live in checks/globals.d.ts.
//   node checks/names.mjs
import ts from 'typescript';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const files = [];
(function walk(d) { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) walk(p); else if (/\.js$/.test(f.name)) files.push(p); } })(path.join(root, 'src/ui'));
files.push(path.join(root, 'src/main.js'), path.join(root, 'checks/globals.d.ts'));
const program = ts.createProgram(files, {
  allowJs: true, checkJs: true, noEmit: true, target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.Bundler, allowImportingTsExtensions: true, skipLibCheck: true,
  lib: ['lib.es2022.d.ts', 'lib.dom.d.ts', 'lib.dom.iterable.d.ts'], types: [], strict: false, noImplicitAny: false,
});
const WANT = new Set([2304, 2552]);
const bad = ts.getPreEmitDiagnostics(program).filter((d) => WANT.has(d.code) && d.file && d.file.fileName.includes('/src/ui/') || WANT.has(d.code) && d.file && d.file.fileName.endsWith('/src/main.js'));
for (const d of bad) {
  const { line, character } = d.file.getLineAndCharacterOfPosition(d.start);
  console.log(`${path.relative(root, d.file.fileName)}:${line + 1}:${character + 1} ${ts.flattenDiagnosticMessageText(d.messageText, ' ')}`);
}
console.log(bad.length ? `names: ${bad.length} undefined name(s)` : `names: ok (${files.length - 1} files)`);
process.exit(bad.length ? 1 : 0);
