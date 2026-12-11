import { spawn } from 'node:child_process';

const isWin = process.platform === 'win32';
const procs = [];

function start(name, cmd, args) {
  const p = spawn(cmd, args, {
    stdio: 'inherit',
    shell: isWin,
  });
  p.on('exit', (code) => {
    if (code && code !== 0) {
      console.error(`[${name}] exited with code ${code}`);
    }
  });
  procs.push(p);
}

start('api', 'node', ['server/index.js']);
start('vite', 'npx', ['vite', '--host']);

function shutdown() {
  for (const p of procs) {
    try {
      p.kill();
    } catch {}
  }
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
