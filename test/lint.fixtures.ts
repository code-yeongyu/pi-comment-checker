import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";

// Run with the development check, not the Node-only npm consumer suite.
const rejected = [
	["typescript(no-explicit-any)", "export type Value = any;"],
	["typescript(no-non-null-assertion)", "export const read = (x?: string) => x!;"],
	["typescript(consistent-type-imports)", 'import { Stats } from "node:fs"; export type FileStats = Stats;'],
	["eslint(prefer-const)", "let count = 1; export { count };"],
	["eslint(eqeqeq)", "export const zero = (n: number) => n == 0;"],
	["eslint(no-var)", "export var count = 1;"],
	["eslint(no-debugger)", "debugger;"],
	["eslint(no-self-compare)", "export const same = (n: number) => n === n;"],
	["eslint(no-unused-vars)", "export function read(unused: number, n: number) { return n; }"],
	[
		"eslint(no-duplicate-imports)",
		'import { join } from "node:path"; import { sep } from "node:path"; export { join, sep };',
	],
	["eslint(array-callback-return)", "export const values = [1].map(() => {});"],
	["eslint(no-restricted-syntax)", "let x; export const y = (x = 4); export { x };"],
	["eslint(no-restricted-syntax)", "export function clear(x: { a?: number }) { delete x.a; }"],
	["eslint(no-restricted-syntax)", "export enum Mode { Read }"],
	["typescript(ban-ts-comment)", "// @ts-ignore\nexport const n = 1;"],
	["typescript(ban-ts-comment)", "// @ts-expect-error: wrong type\nexport const n: number = false;"],
	["typescript(no-empty-object-type)", "export type Empty = {};"],
	["typescript(no-floating-promises)", "Promise.resolve(1);"],
	["vitest(no-focused-tests)", 'import { it } from "vitest"; it.only("focused", () => {});'],
	["vitest(no-disabled-tests)", 'import { it } from "vitest"; it.skip("disabled", () => {});'],
] as const;

const accepted = [
	'import { readFile } from "fs"; export { readFile };',
	'export const size = (s: string) => s["length"];',
	"export const control = /\\x01/;",
	"export interface Empty {}",
	"export const missing = (s?: string) => s == null;",
];

function lint(input: string) {
	return spawnSync(
		"bun",
		[
			"lint",
			"--no-script",
			"--type-aware",
			"--deny-warnings",
			"--format=json",
			"--stdin",
			"--stdin-filename",
			"test/fixture.test.ts",
		],
		{ input, encoding: "utf8", timeout: 10_000 },
	);
}

for (const [rule, input] of rejected) {
	const result = lint(input);
	assert.equal(result.status, 1, `Expected ${rule} for ${input}: ${result.stderr}`);
	const report: { diagnostics: { code: string; severity: string }[] } = JSON.parse(result.stdout);
	assert.ok(
		report.diagnostics.some(({ code, severity }) => code === rule && severity === "error"),
		`Missing ${rule} for ${input}: ${result.stdout}`,
	);
}

for (const input of accepted) {
	const result = lint(input);
	assert.equal(result.status, 0, `${input}: ${result.stdout}${result.stderr}`);
}

const formatted = spawnSync("bun", ["fmt", "--no-script", "--stdin-filepath", "src/fixture.ts"], {
	input: `import { join } from "node:path";
import { readFile } from "node:fs";
export function read(){return 'ok'}`,
	encoding: "utf8",
	timeout: 10_000,
});
assert.equal(formatted.status, 0, formatted.stderr);
assert.equal(
	formatted.stdout,
	`import { readFile } from "node:fs";
import { join } from "node:path";
export function read() {
\treturn "ok";
}
`,
);

console.log(`Bun fixtures passed: ${rejected.length} rejected, ${accepted.length} accepted, 1 formatted.`);
