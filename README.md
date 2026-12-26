<p align="center">
  <img alt="Spice Logo" src="https://github.com/spicelang/spice/raw/main/docs/docs/static/avatar.png" height="220" />
  <h3 align="center">Spice for Visual Studio Code</h3>
  <p align="center">Visual Studio Code language extension for the Spice programming language.</p>
  <p align="center">
    <a target="_blank" href="https://github.com/spicelang/vscode-spice/releases/latest"><img src="https://img.shields.io/github/v/release/spicelang/vscode-spice?include_prereleases"></a>
    <a target="_blank" href="./.github/workflows/ci.yml"><img src="https://github.com/spicelang/vscode-spice/actions/workflows/ci.yml/badge.svg"></a>
	<a target="_blank" href="./.github/workflows/codeql-analysis.yml"><img src="https://github.com/spicelang/vscode-spice/actions/workflows/codeql-analysis.yml/badge.svg"></a>
    <a target="_blank" href="https://makeapullrequest.com"><img src="https://img.shields.io/badge/PRs-welcome-brightgreen.svg"></a>
    <a target="_blank" href="./LICENSE.md"><img src="https://img.shields.io/github/license/spicelang/vscode-spice"></a>
  </p>
</p>

---

This VS Code Spice extension provides language support for the [Spice programming language](https://www.spicelang.com).

## Features
- Syntax highlighting
- Errors and warnings of the compiler
- Highlighting of the uses of the name at the cursor
- Snippet support
- Formatting with the formatter of the Spice compiler (`spice format`)

## Language server
The extension starts the language server of the Spice compiler (`spice lsp`). It reports the errors and warnings of the
compiler when you open or save a file. With a compiler that supports it, it also highlights the declaration and the uses
of the name at the cursor in the same file.

After updating the compiler, run the command "Spice: Restart Language Server".

## Formatting
The extension formats Spice files with the "Format Document" command (<kbd>Shift</kbd>+<kbd>Alt</kbd>+<kbd>F</kbd>). To
format on save, enable it for Spice files in your `settings.json`:

```json
"[spice]": {
    "editor.formatOnSave": true
}
```

## Compiler
The extension needs a Spice compiler. If it is not on your `PATH`, set the path to it:

| Setting              | Default | Description                           |
|----------------------|---------|---------------------------------------|
| `spice.compilerPath` | `spice` | Path to the Spice compiler executable |

A compiler without the language server is only used for formatting with `spice format`. So is one, whose language server
fails to start.

There is one language server for the whole window. In a workspace with several folders, it runs the compiler that is set
for the first folder, also for the files of the other folders.

## Contribute to the project
If you want to contribute to this project, please ensure you comply with the [contribution guidelines](https://github.com/spicelang/vscode-spice/blob/main/CONTRIBUTING.md).

## Code of Conduct
This project follows our [Code of Conduct](https://github.com/spicelang/vscode-spice/blob/main/CODE_OF_CONDUCT.md). If you encounter a conduct-related issue, please mail [contact@chillibits.com](mailto:contact@chillibits.com).

## License
The project is licensed under the [MIT software license](https://github.com/spicelang/vscode-spice/blob/main/LICENSE) and provided/distributed by ChilliBits.

© ChilliBits 2021-2023