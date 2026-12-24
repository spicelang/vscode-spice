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
  NoLanguageServer,
  LanguageServer,
}

/**
 * Find out, whether the compiler provides the language server. Older compilers reject the 'lsp' subcommand
 *
 * @param compilerPath Path of the Spice compiler executable
 * @returns Support of the compiler
 */
export function probeCompiler(compilerPath: string): Promise<CompilerSupport> {
  return new Promise((resolve) => {
    execFile(compilerPath, ["lsp", "--help"], { timeout: PROBE_TIMEOUT_MS }, (error) => {
      if (!error) {
        resolve(CompilerSupport.LanguageServer);
        return;
      }
      // A number is the exit code of the compiler, anything else means, that it could not be started
      resolve(typeof error.code === "number" ? CompilerSupport.NoLanguageServer : CompilerSupport.NotFound);
    });
  });
}
