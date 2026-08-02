import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const viteBin = path.join(__dirname, 'node_modules', 'vite', 'bin', 'vite.js');

const server = spawn(process.execPath, ['server.js'], { cwd: __dirname, stdio: 'inherit' });
const vite = spawn(process.execPath, [viteBin], { cwd: __dirname, stdio: 'inherit' });

let closing = false;
function killAll() {
  if (closing) return;
  closing = true;
  server.kill();
  vite.kill();
  process.exit(0);
}

process.on('SIGINT', killAll);
process.on('SIGTERM', killAll);
server.on('exit', killAll);
vite.on('exit', killAll);

console.log('Auto Bill dev: server on http://localhost:5174, web on http://localhost:5173');
