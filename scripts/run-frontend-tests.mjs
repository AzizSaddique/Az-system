import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';
import esbuild from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const syncedJsonPath = path.join(rootDir, 'server', 'data', 'projects.json');
const syncedProjectsRaw = fs.existsSync(syncedJsonPath)
  ? fs.readFileSync(syncedJsonPath, 'utf8')
  : '[]';

const tmpOut = path.join(os.tmpdir(), `portfolio-frontend-tests-${process.pid}.cjs`);

try {
  await esbuild.build({
    entryPoints: [path.join(rootDir, 'src', 'tests', 'portfolioProjects.test.tsx')],
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node20',
    outfile: tmpOut,
    jsx: 'automatic',
    loader: {
      '.mp4': 'empty',
      '.webp': 'empty',
      '.png': 'empty',
      '.jpg': 'empty',
      '.pdf': 'empty',
    },
    define: {
      'import.meta.env.PROD': 'false',
      'import.meta.env.DEV': 'true',
      'import.meta.env.VITE_API_URL': '"http://localhost:5000"',
      'import.meta.env': '{"PROD":false,"DEV":true,"VITE_API_URL":"http://localhost:5000"}',
      __SYNCED_SERVER_PROJECTS__: syncedProjectsRaw,
    },
  });

  execFileSync(process.execPath, [tmpOut], { stdio: 'inherit' });
} finally {
  if (fs.existsSync(tmpOut)) {
    fs.rmSync(tmpOut, { force: true });
  }
}
