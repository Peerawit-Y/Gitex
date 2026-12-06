import { readFileSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';

const pkgPath = 'package.json';
const original = readFileSync(pkgPath, 'utf8');
const pkg = JSON.parse(original);
pkg.name = 'gitex-flow';

try {
  writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n', 'utf8');
  execSync('npx @vscode/vsce package --no-dependencies', { stdio: 'inherit' });
} finally {
  writeFileSync(pkgPath, original, 'utf8');
}
