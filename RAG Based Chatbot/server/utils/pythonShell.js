const { spawn } = require('child_process');
const path = require('path');

/**
 * Standardized Python Utility Helper
 */
class PythonShell {
    static async run(scriptName, args = [], inputJson = null, timeoutMs = 60000) {
        return new Promise((resolve, reject) => {
            const scriptPath = path.join(__dirname, '../python_engine', scriptName);
            const pythonCommand = process.env.PYTHON_PATH || (process.platform === 'win32' ? 'python' : 'python3');

            console.log(`[PythonShell] Spawning: ${pythonCommand} ${scriptName} with ${args.length} args`);

            const child = spawn(pythonCommand, [scriptPath, ...args]);

            let stdoutData = "";
            let stderrData = "";

            const timeout = setTimeout(() => {
                child.kill();
                reject(new Error(`Python script ${scriptName} timed out after ${timeoutMs / 1000}s`));
            }, timeoutMs);

            child.stdout.on('data', (data) => {
                stdoutData += data.toString();
            });

            child.stderr.on('data', (data) => {
                stderrData += data.toString();
                // Optionally log stderr in real-time for debugging
                // console.error(`[Python Stderr - ${scriptName}]: ${data}`);
            });

            child.on('error', (err) => {
                clearTimeout(timeout);
                reject(err);
            });

            child.on('close', (code) => {
                clearTimeout(timeout);
                if (code !== 0) {
                    reject(new Error(`Python script ${scriptName} exited with code ${code}. Stderr: ${stderrData}`));
                } else {
                    resolve(stdoutData.trim());
                }
            });

            if (inputJson) {
                child.stdin.write(JSON.stringify(inputJson));
                child.stdin.end();
            }
        });
    }
}

module.exports = PythonShell;
