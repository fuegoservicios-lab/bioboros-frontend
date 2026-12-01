/**
 * Genera `src/types/openapi.d.ts` desde el esquema OpenAPI 3.1.0 de FastAPI (`../scripts/export_openapi.py`)
 * usando `openapi-typescript`. Corre 100% offline sin levantar servidor ni conectar a Postgres.
 *
 * Uso:
 *   npm run api:types
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const FRONTEND_DIR = path.resolve(SCRIPT_DIR, '..');
const WORKSPACE_DIR = path.resolve(FRONTEND_DIR, '..');
const EXPORTER = path.join(WORKSPACE_DIR, 'scripts', 'export_openapi.py');
const OUT_DTS = path.join(FRONTEND_DIR, 'src', 'types', 'openapi.d.ts');
const CLI_PATH = path.join(FRONTEND_DIR, 'node_modules', 'openapi-typescript', 'bin', 'cli.js');

function resolvePythonBin() {
    const candidates = [
        path.join(WORKSPACE_DIR, 'backend', 'venv-test', 'Scripts', 'python.exe'),
        path.join(WORKSPACE_DIR, 'backend', 'venv-test', 'bin', 'python'),
        process.platform === 'win32' ? 'python' : 'python3',
    ];
    for (const candidate of candidates) {
        if (!path.isAbsolute(candidate) || existsSync(candidate)) {
            return candidate;
        }
    }
    return 'python';
}

if (!existsSync(EXPORTER)) {
    throw new Error(`No se encontró export_openapi.py en ${EXPORTER}`);
}
if (!existsSync(CLI_PATH)) {
    throw new Error(`No se encontró openapi-typescript en ${CLI_PATH}. Ejecuta npm ci / npm install.`);
}

const tmpDir = mkdtempSync(path.join(os.tmpdir(), 'bioboros-openapi-'));
const tmpSchema = path.join(tmpDir, 'openapi.json');

try {
    const pyBin = resolvePythonBin();
    execFileSync(pyBin, [EXPORTER, '--out', tmpSchema, '--quiet'], {
        cwd: WORKSPACE_DIR,
        stdio: 'inherit',
    });

    execFileSync(process.execPath, [CLI_PATH, tmpSchema, '-o', OUT_DTS], {
        cwd: FRONTEND_DIR,
        stdio: 'inherit',
    });

    const raw = readFileSync(OUT_DTS, 'utf8').replace(/\r\n/g, '\n');
    const banner =
        '/* AUTO-GENERATED from FastAPI OpenAPI 3.1.0 — DO NOT EDIT. Run: npm run api:types */\n'
        + '/* eslint-disable */\n';
    const normalized = (raw.startsWith('/* AUTO-GENERATED') ? raw : banner + raw).replace(/\r\n/g, '\n');
    writeFileSync(OUT_DTS, normalized.endsWith('\n') ? normalized : normalized + '\n', 'utf8');
    process.stdout.write(`Contratos OpenAPI generados en ${path.relative(FRONTEND_DIR, OUT_DTS)}\n`);
} finally {
    rmSync(tmpDir, { recursive: true, force: true });
}
