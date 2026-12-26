"use strict";

import vscode = require("vscode");
import { CompilerSupport, getCompilerPath, probeCompiler } from "./compiler";
import { registerFormatter } from "./formatter";
import { SpiceLanguageServer } from "./languageClient";

let server: SpiceLanguageServer | undefined;
let formatters: vscode.Disposable[] = []; // Formatters, that run 'spice format'
const formatterSchemes = new Set<string>();
let pendingRestart: Promise<void> = Promise.resolve();

export async function activate(ctx: vscode.ExtensionContext): Promise<void> {
  const outputChannel = vscode.window.createOutputChannel("Spice", {
    log: true,
  });
  ctx.subscriptions.push(outputChannel);

  ctx.subscriptions.push(
    vscode.commands.registerCommand("spice.restartLanguageServer", () =>
      restart(outputChannel),
    ),
  );
  ctx.subscriptions.push(
    vscode.workspace.onDidChangeConfiguration((event) => {
      if (event.affectsConfiguration("spice.compilerPath")) {
        restart(outputChannel);
      }
    }),
  );

  ctx.subscriptions.push(
    vscode.workspace.onDidOpenTextDocument((document) => {
      if (server) {
        registerSchemeFormatter(outputChannel, document);
      }
    }),
  );

  await restart(outputChannel);
}

export function deactivate(): Promise<void> {
  server?.abort();
  pendingRestart = pendingRestart.then(stop);
  return pendingRestart;
}

/**
 * (Re-)start the language support. Restarts run one after another
 */
function restart(outputChannel: vscode.LogOutputChannel): Promise<void> {
  server?.abort();
  pendingRestart = pendingRestart
    .then(() => stop().catch((error) => logError(outputChannel, error)))
    .then(() => start(outputChannel))
    .catch((error) => logError(outputChannel, error));
  return pendingRestart;
}

function logError(
  outputChannel: vscode.LogOutputChannel,
  error: unknown,
): void {
  outputChannel.error(error instanceof Error ? error.message : String(error));
}

/**
 * Start the language server. Without one, only format with 'spice format', which also reports a missing compiler
 */
async function start(outputChannel: vscode.LogOutputChannel): Promise<void> {
  const compilerPath = getCompilerPath(
    vscode.workspace.workspaceFolders?.[0]?.uri,
  );
  const { support, reason } = await probeCompiler(compilerPath);
  if (support !== CompilerSupport.LanguageServer) {
    if (support === CompilerSupport.NoLanguageServer) {
      outputChannel.warn(
        `'${compilerPath}' has no language server, so there are no diagnostics. Update Spice to get them.`,
      );
    } else if (support === CompilerSupport.ProbeFailed) {
      outputChannel.error(`Failed to run '${compilerPath}': ${reason}`);
    }
    formatters.push(registerFormatter(outputChannel, [{ language: "spice" }]));
    return;
  }

  const useFormatCommand = () => {
    formatters.push(registerFormatter(outputChannel, [{ language: "spice" }]));
  };
  server = new SpiceLanguageServer(
    compilerPath,
    outputChannel,
    useFormatCommand,
  );
  try {
    await server.start();
  } catch (error) {
    server = undefined;
    useFormatCommand();
    throw error;
  }
  vscode.workspace.textDocuments.forEach((document) =>
    registerSchemeFormatter(outputChannel, document),
  );
}

/**
 * The server only knows files on disk. Format documents of other schemes, e.g. unsaved ones, with 'spice format'
 */
function registerSchemeFormatter(
  outputChannel: vscode.LogOutputChannel,
  document: vscode.TextDocument,
): void {
  const scheme = document.uri.scheme;
  if (
    document.languageId !== "spice" ||
    scheme === "file" ||
    formatterSchemes.has(scheme)
  ) {
    return;
  }
  formatterSchemes.add(scheme);
  formatters.push(
    registerFormatter(outputChannel, [{ scheme, language: "spice" }]),
  );
}

async function stop(): Promise<void> {
  formatters.forEach((formatter) => formatter.dispose());
  formatters = [];
  formatterSchemes.clear();
  const runningServer = server;
  server = undefined;
  await runningServer?.stop();
}
