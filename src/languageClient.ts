"use strict";

import { LanguageClient, LanguageClientOptions, ServerOptions } from "vscode-languageclient/node";
import vscode = require("vscode");

/**
 * Create the client for the language server of the compiler ('spice lsp'). The server reports diagnostics and formats
 * documents. It only handles files on disk
 *
 * @param compilerPath Path of the Spice compiler executable
 * @param outputChannel Output channel for the logs of the server
 * @returns Client, that is not started yet
 */
export function createLanguageClient(compilerPath: string, outputChannel: vscode.OutputChannel): LanguageClient {
  const serverOptions: ServerOptions = { command: compilerPath, args: ["lsp"] };
  const clientOptions: LanguageClientOptions = {
    documentSelector: [{ scheme: "file", language: "spice" }],
    outputChannel,
  };
  return new LanguageClient("spice", "Spice Language Server", serverOptions, clientOptions);
}
