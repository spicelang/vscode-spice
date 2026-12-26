# Change Log
All notable changes to the Spice extension will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]
- Highlight the uses of the name at the cursor, with a compiler whose language server supports it
- Require VS Code 1.150 or newer
- Update the syntax highlighting: `union`, `static_assert`, `main`, the current builtins and all number literals. Fix strings and char literals that ran into the next ones and names that start with `_`
- Highlight types, function calls, constants and `this` differently from variables, also within brackets
- Initial release
- Format Spice files with the formatter of the Spice compiler (`spice format`). Configure the compiler path with `spice.compilerPath`
- Errors and warnings of the compiler through its language server (`spice lsp`), and the command to restart it
