#!/usr/bin/env node
/**
 * Zero-dependency parallel command runner for independent check/verify phases.
 * Buffers each child's output so logs stay legible and prints per-task timings.
 */
import { spawn } from 'node:child_process';

const commands = process.argv.slice(2);
if (commands.length === 0) {
  console.error('Usage: node scripts/run-parallel.mjs "<cmd1>" "<cmd2>" ...');
  process.exit(1);
}

function runOne(command) {
  return new Promise((resolve) => {
    const started = performance.now();
    const child = spawn(command, { shell: true, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => { stdout += chunk.toString(); });
    child.stderr.on('data', (chunk) => { stderr += chunk.toString(); });
    child.on('close', (code, signal) => {
      resolve({
        command,
        code: code ?? (signal ? 1 : 0),
        durationMs: performance.now() - started,
        stdout,
        stderr,
      });
    });
  });
}

const startedAll = performance.now();
const results = await Promise.all(commands.map(runOne));
let failed = false;

for (const result of results) {
  const status = result.code === 0 ? 'PASS' : 'FAIL';
  const secs = (result.durationMs / 1000).toFixed(2);
  console.log(`\n=== ${status} (${secs}s) ${result.command} ===`);
  if (result.stdout.trim()) process.stdout.write(`${result.stdout.trimEnd()}\n`);
  if (result.stderr.trim()) process.stderr.write(`${result.stderr.trimEnd()}\n`);
  if (result.code !== 0) failed = true;
}

console.log(`\nParallel batch (${commands.length} tasks) finished in ${((performance.now() - startedAll) / 1000).toFixed(2)}s.`);
if (failed) process.exit(1);
