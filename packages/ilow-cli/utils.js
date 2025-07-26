import spawn from 'cross-spawn';
import { execSync } from 'child_process';

/**
 * 增强版spawnAsync
 * @param {string} command 要执行的命令
 * @param {string[]} args 参数数组
 * @param {object} [options] 选项
 * @param {boolean} [options.realtimeOutput=false] 是否实时输出到控制台
 * @param {function} [options.onStdout] stdout数据回调
 * @param {function} [options.onStderr] stderr数据回调
 * @param {object} [options.spawnOptions] spawn的原始选项
 * @returns {Promise<{code: number, signal: string, stdout: string, stderr: string}>}
 */
export async function spawnAsync(command, args, options = {}) {
  const {
    realtimeOutput = false,
    onStdout,
    onStderr,
    spawnOptions = {}
  } = options;

  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      ...spawnOptions,
      stdio: [
        'inherit', // stdin
        realtimeOutput ? 'inherit' : 'pipe', // stdout
        realtimeOutput ? 'inherit' : 'pipe'  // stderr
      ]
    });

    let stdout = '';
    let stderr = '';

    if (!realtimeOutput && child.stdout) {
      child.stdout.on('data', (data) => {
        const str = data.toString();
        stdout += str;
        if (onStdout) onStdout(str);
      });
    }

    if (!realtimeOutput && child.stderr) {
      child.stderr.on('data', (data) => {
        const str = data.toString();
        stderr += str;
        if (onStderr) onStderr(str);
      });
    }

    child.on('error', reject);

    child.on('close', (code, signal) => {
      if (code === 0) {
        resolve({ code, signal, stdout, stderr });
      } else {
        const error = new Error(`Command failed with exit code ${code}`);
        Object.assign(error, { 
          code, 
          signal, 
          stdout, 
          stderr,
          cmd: `${command} ${args.join(' ')}`
        });
        reject(error);
      }
    });
  });
}

export function hasPnpm() {
  try {
    // 检查pnpm版本
    execSync('pnpm --version', { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

export function pkgManager() {
  return hasPnpm() ? 'pnpm' : 'npm';
}