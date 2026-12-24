"use strict";

import { LanguageClient } from "vscode-languageclient/node";
import vscode = require("vscode");
import { CompilerSupport, getCompilerPath, probeCompiler } from "./compiler";
import { registerFormatter } from "./formatter";
import { createLanguageClient } from "./languageClient";

let client: LanguageClient | undefined;
let formatter: vscode.Disposable | undefined;
let pendingRestart: Promise<void> = Promise.resolve();

export async function activate(ctx: vscode.ExtensionContext): Promise<void> {
  const outputChannel = vscode.window.createOutputChannel("Spice");
  ctx.subscriptions.push(outputChannel);

  ctx.subscriptions.push(vscode.commands.registerCommand("spice.restartLanguageServer", () => restart(outputChannel)));
  ctx.subscriptions.push(
    vscode.workspace.onDidChangeConfiguration((event) => {
      if (event.affectsConfiguration("spice.compilerPath")) {
        restart(outputChannel);
      }
    })
  );

  await restart(outputChannel);
}

export function deactivate(): Promise<void> {
  pendingRestart = pendingRestart.then(stop);
  return pendingRestart;
}

/**
 * (Re-)start the language support. Restarts run one after another
 */
function restart(outputChannel: vscode.OutputChannel): Promise<void> {
  pendingRestart = pendingRestart
    .then(stop)
    .then(() => start(outputChannel))
    .catch((error) => {
      outputChannel.appendLine(error instanceof Error ? error.message : String(error));
    });
  return pendingRestart;
}

/**
 * Start the language server. Without one, only format with 'spice format', which also reports a missing compiler
 */
async function start(outputChannel: vscode.OutputChannel): Promise<void> {
  const compilerPath = getCompilerPath(vscode.workspace.workspaceFolders?.[0]?.uri);
  const support = await probeCompiler(compilerPath);
  if (support !== CompilerSupport.LanguageServer) {
    if (support === CompilerSupport.NoLanguageServer) {
      outputChannel.appendLine(
        `'${compilerPath}' has no language server, so there are no diagnostics. Update Spice to get them.`
      );
    }
    formatter = registerFormatter(outputChannel, [{ language: "spice" }]);
    return;
  }

  // The server does not know documents, that are not saved to a file yet
  formatter = registerFormatter(outputChannel, [{ scheme: "untitled", language: "spice" }]);
  client = createLanguageClient(compilerPath, outputChannel);
  await client.start();
}

async function stop(): Promise<void> {
  formatter?.dispose();
  formatter = undefined;
  const runningClient = client;
  client = undefined;
  // A client, that failed to start, cannot be stopped
  if (runningClient?.needsStop()) {
    await runningClient.stop();
  }
}
