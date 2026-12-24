# gotul

gotul is a TypeScript tool that checks package.json files for dependency ranges that accept any version and prints a short report you can diff in CI.

Reads package.json and reports dependencies pinned to *, latest, an open-ended >= range or a moving git ref.

## Install

```sh
git clone https://github.com/gomyx/gotul
cd gotul
```

It needs Node.js 22.18 or newer, which runs TypeScript directly; the whole tool is `index.ts`.

## Usage

```sh
node index.ts sample.json
```

Pass several files at once, or `-` to read standard input. From your own code:

```ts
import { readFileSync } from "node:fs";
import { check } from "./index.ts";

for (const f of check(readFileSync("sample.json", "utf8"))) console.log(f.line, f.message);
```

## What it checks

- A dependency whose range is `*`, `x`, `latest` or empty.
- A `>=` range with no upper bound.
- A git or GitHub dependency that does not end in a commit hash.

## Options

| Option | Effect |
|---|---|
| `--json` | print one JSON object per finding |
| `--quiet` | print nothing; only set the exit status |
| `--max N` | stop after N findings |

## Example

Running it on the `sample.json` file in this repository prints:

```text
sample.json:5: dependencies.lodash is "*", which accepts any version
sample.json:6: dependencies.chalk is "latest", which accepts any version
sample.json:7: dependencies.zod has no upper bound (>=3.0.0)
sample.json:10: devDependencies.tooling points at a moving git ref
```

## Exit status

`0` when nothing is found, `1` when there are findings, `2` when a file cannot be read.

## Use in CI

Run `node index.ts <files>` as a build step. The job fails when gotul finds dependency ranges that accept any version in your package.json files, and the log shows each file and line. Add `--json` if another tool reads the output.

## Design

- Findings are sorted by line, so two runs over the same input print the same report.
- Findings go to standard output and errors to standard error.
- No network access, no configuration file and no dependencies; flags only.

## FAQ

**Does it change my files?**
No. gotul only reads its input and never writes to it.

**Can it check many files at once?**
Yes. Pass them all on the command line; the exit status covers the whole run.

## Background

A wildcard range lets npm install any future major version, including breaking ones. Lockfiles protect installs only until someone deletes or regenerates them. A git dependency on a branch name changes every time the branch moves. Caret ranges such as ^1.2.0 still allow new minor versions, but stop at the next major.

## Limitations

It reads one package.json and does not open the lockfile.

## License

MIT. See [LICENSE](LICENSE).
