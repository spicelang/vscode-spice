"use strict";

import { ChildProcess, spawn } from "child_process";
import {
  CloseAction,
  LanguageClient,
  LanguageClientOptions,
  ServerOptions,
  State,
} from "vscode-languageclient/node";
import vscode = require("vscode");

const START_TIMEOUT_MS = 10000;

/**
 * The language server of the compiler ('spice lsp') and its client. The server reports diagnostics and formats
 * documents. It only handles files on disk
 */
export class SpiceLanguageServer {
  private readonly client: LanguageClient;
  private process: ChildProcess | undefined;
  private started = false;
  private stopped = false;
  private failStart: (error: Error) => void = () => {};

  /**
   * @param compilerPath Path of the Spice compiler executable
   * @param outputChannel Output channel for the logs of the server
   * @param onGiveUp Called, if the server crashes too often to be restarted again
   */
  constructor(
    compilerPath: string,
    outputChannel: vscode.LogOutputChannel,
    onGiveUp: () => void,
  ) {
    // Spawn the process here, to be able to kill it, if it does not answer
    const serverOptions: ServerOptions = () => this.spawnServer(compilerPath);
    const clientOptions: LanguageClientOptions = {
      documentSelector: [{ scheme: "file", language: "spice" }],
      outputChannel,
      initializationFailedHandler: () => false,
      errorHandler: {
        error: (error, message, count) =>
          defaultErrorHandler.error(error, message, count),
        closed: async () => {
          // Do not restart a server, that was stopped or never came up
          if (this.stopped || !this.started) {
            return { action: CloseAction.DoNotRestart, handled: true };
          }
          const result = await defaultErrorHandler.closed();
          if (result.action === CloseAction.DoNotRestart) {
            onGiveUp();
          }
          return result;
        },
      },
    };
    this.client = new LanguageClient(
      "spice",
      "Spice Language Server",
      serverOptions,
      clientOptions,
    );
    const defaultErrorHandler = this.client.createDefaultErrorHandler();
  }

  /**
   * Start the server. Fails, if it exits or does not answer in time
   */
  async start(): Promise<void> {
    const failure = new Promise<never>(
      (_resolve, reject) => (this.failStart = reject),
    );
    await Promise.race([this.client.start(), failure]);
    this.started = true;
  }

  /**
   * Kill a server, that is still starting, so that nobody has to wait for it
   */
  abort(): void {
    this.stopped = true;
    if (!this.client.isRunning()) {
      this.kill();
    }
  }

  async stop(): Promise<void> {
    this.stopped = true;
    try {
      if (this.client.isRunning()) {
        await this.client.stop();
      }
    } finally {
      this.kill();
    }
  }

  private kill(): void {
    this.process?.kill("SIGKILL");
  }

  private spawnServer(compilerPath: string): Promise<ChildProcess> {
    if (this.stopped) {
      return Promise.reject(new Error("The language server was stopped"));
    }
    const server = spawn(compilerPath, ["lsp"]);
    this.process = server;

    // Also applies to restarts after a crash
    const deadline = setTimeout(() => {
      this.failStart(
        new Error(
          `The language server did not answer within ${START_TIMEOUT_MS / 1000} s`,
        ),
      );
      server.kill("SIGKILL");
    }, START_TIMEOUT_MS);
    const listener = this.client.onDidChangeState((event) => {
      if (event.newState === State.Running) {
        settle();
      }
    });
    const settle = () => {
      clearTimeout(deadline);
      listener.dispose();
    };
    server.on("error", (error) => {
      settle();
      this.failStart(error);
    });
    server.on("exit", (code, signal) => {
      settle();
      this.failStart(
        new Error(
          `The language server exited during startup (${signal ?? `exit code ${code}`})`,
        ),
      );
    });
    return Promise.resolve(server);
  }
}
