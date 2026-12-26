"use strict";

import { execFile } from "child_process";
import vscode = require("vscode");

const DEFAULT_COMPILER_PATH = "spice";
const PROBE_TIMEOUT_MS = 10000;

/**
 * Get the path of the Spice compiler from the settings
 *
 * @param uri URI of the document to work on. Needed to honor the settings of its folder in multi-root workspaces
 * @returns Path of the compiler executable
 */
export function getCompilerPath(uri?: vscode.Uri): string {
  const configuredPath = vscode.workspace
    .getConfiguration("spice", uri)
    .get<string>("compilerPath", DEFAULT_COMPILER_PATH)
    .trim();
  return configuredPath.length > 0 ? configuredPath : DEFAULT_COMPILER_PATH;
}

/**
 * What the extension can do with the compiler
 */
export enum CompilerSupport {
  NotFound,
  ProbeFailed,
  NoLanguageServer,
  LanguageServer,
}

export interface ProbeResult {
  support: CompilerSupport;
  reason?: string; // Set, if the probe failed
}

/**
 * Find out, whether the compiler provides the language server. Older compilers reject the 'lsp' subcommand
 *
 * @param compilerPath Path of the Spice compiler executable
 * @returns Support of the compiler
 */
export function probeCompiler(compilerPath: string): Promise<ProbeResult> {
  // SIGKILL, as a process can ignore the default signal, which would leave the probe pending
  const options = { timeout: PROBE_TIMEOUT_MS, killSignal: "SIGKILL" as const };
  return new Promise((resolve) => {
    execFile(compilerPath, ["lsp", "--help"], options, (error) => {
      if (!error) {
        resolve({ support: CompilerSupport.LanguageServer });
      } else if (error.killed) {
        const reason = `It did not finish within ${PROBE_TIMEOUT_MS / 1000} s`;
        resolve({ support: CompilerSupport.ProbeFailed, reason });
      } else if (typeof error.code === "number") {
        resolve({ support: CompilerSupport.NoLanguageServer });
      } else if (error.code === "ENOENT") {
        resolve({ support: CompilerSupport.NotFound });
      } else {
        resolve({
          support: CompilerSupport.ProbeFailed,
          reason: error.message,
        });
      }
    });
  });
}
