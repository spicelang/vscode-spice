// Tokenizes snippets with the TextMate engine of VS Code and checks the scopes of the tokens
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const textmate = require("vscode-textmate");
const oniguruma = require("vscode-oniguruma");

const grammarPath = path.join(__dirname, "..", "syntaxes", "spice.tmLanguage.xml");

// The keywords and builtins of the compiler: src/syntax/lexer/token.spice and src/sema/check/builtin-data.spice
const keywords = `double int short long byte char string bool dyn const signed unsigned inline public heap compose f p if else
  switch case default assert static_assert for foreach do while import break continue fallthrough return as struct
  interface union type enum operator alias unsafe nil main ext cast true false`.split(/\s+/);
const builtins = `printf sizeof alignof typeid typename len move panic syscall asm __offsetof __is_same
  __implements_interface __get_build_var __is_trivially_constructible __is_trivially_copyable
  __is_trivially_destructible __is_heap __new __placement_new __source_file __source_line __source_column
  __err_trace_buffer __stderr __frame_address __volatile_load __volatile_store`.split(/\s+/);

async function loadGrammar() {
  const wasm = fs.readFileSync(require.resolve("vscode-oniguruma/release/onig.wasm"));
  await oniguruma.loadWASM(wasm.buffer);
  const registry = new textmate.Registry({
    onigLib: Promise.resolve({
      createOnigScanner: (patterns) => new oniguruma.OnigScanner(patterns),
      createOnigString: (text) => new oniguruma.OnigString(text),
    }),
    loadGrammar: async () => textmate.parseRawGrammar(fs.readFileSync(grammarPath, "utf8"), grammarPath),
  });
  return registry.loadGrammar("source.spice");
}

const grammar = loadGrammar();

// The tokens of one line without the blank ones, as pairs of text and innermost scope. Neighbors of the same scope are one
async function tokenize(line) {
  const { tokens } = (await grammar).tokenizeLine(line, textmate.INITIAL);
  const merged = [];
  for (const token of tokens) {
    const text = line.substring(token.startIndex, token.endIndex);
    const scope = token.scopes.at(-1).replace(/\.spice$/, "");
    if (merged.length && merged.at(-1)[1] === scope) {
      merged.at(-1)[0] += text;
    } else {
      merged.push([text, scope]);
    }
  }
  return merged.filter(([text]) => text.trim());
}

test("keywords are no variables", async () => {
  for (const word of keywords) {
    const [[text, scope]] = await tokenize(word);
    assert.strictEqual(text, word);
    assert.match(scope, /^(keyword|storage)/, word);
  }
});

test("builtins", async () => {
  for (const word of builtins) {
    assert.deepStrictEqual(await tokenize(word), [[word, "support.function"]]);
  }
});

test("names may start with an underscore", async () => {
  for (const name of ["_", "_x", "__unknown", "my_var", "x1"]) {
    assert.deepStrictEqual(await tokenize(name), [[name, "variable.other"]]);
  }
});

test("number literals are one token", async () => {
  for (const literal of ["0", "42", "3s", "7l", "5u", "5us", "5ul", "0x1F", "0h1f", "0b101", "0o7", "0d9", "0xFFul", "1.5", "1.5e-3", "2.0E+10"]) {
    assert.deepStrictEqual(await tokenize(literal), [[literal, "constant.numeric"]]);
  }
});

test("a string ends at its closing quote", async () => {
  assert.deepStrictEqual(await tokenize('"a" + "b"'), [
    ['"a"', "string"],
    ["+", "keyword.operator"],
    ['"b"', "string"],
  ]);
});

test("escapes in strings", async () => {
  assert.deepStrictEqual(await tokenize('"a\\t\\"b" x'), [
    ['"a', "string"],
    ['\\t\\"', "constant.character.escape"],
    ['b"', "string"],
    ["x", "variable.other"],
  ]);
});

test("char literals", async () => {
  for (const escape of ["\\n", "\\'", "\\\\", "\\x41", "\\101", "\\0"]) {
    assert.deepStrictEqual(await tokenize(`'${escape}' 'a'`), [
      ["'", "string"],
      [escape, "constant.character.escape"],
      ["'", "string"],
      ["'a'", "string"],
    ]);
  }
  assert.deepStrictEqual(await tokenize("'ab'"), [["'ab'", "invalid"]]);
});

test("types, functions and variables are told apart", async () => {
  const scopes = Object.fromEntries(await tokenize("Vector<T> list = this.getList<int>(items[index], MAX_SIZE);"));
  assert.strictEqual(scopes.Vector, "entity.name.type");
  assert.strictEqual(scopes.T, "entity.name.type");
  assert.strictEqual(scopes.this, "variable.language");
  assert.strictEqual(scopes.getList, "entity.name.function");
  assert.strictEqual(scopes.list, "variable.other");
  assert.strictEqual(scopes.items, "variable.other");
  assert.strictEqual(scopes.index, "variable.other");
  assert.strictEqual(scopes.MAX_SIZE, "variable.other.constant");
});
