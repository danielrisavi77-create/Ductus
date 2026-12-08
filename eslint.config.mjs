import { dirname, join, posix, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

// The database drivers: the pg family by package name (pg, pg/lib/...,
// pg-cursor, pg-boss) and postgres (postgres, postgres/cjs/...), or a static
// path into an installed copy of either (../../node_modules/pg, the pnpm store
// node_modules/.pnpm/pg@x/..., either slash), DAN-50, F-019. Not relative
// paths like ./pg-like, nor other packages (pgx, postgres-array). Both rules
// below use this one pattern, case-insensitively.
const PG_SPECIFIER = String.raw`^(?:pg(?:$|/|-)|postgres(?:$|/))|(?:^|[\\/])node_modules[\\/](?:\.pnpm[\\/])?(?:pg(?:$|[\\/@+-])|postgres(?:$|[\\/@+]))`;
const PG_SPECIFIER_RE = new RegExp(PG_SPECIFIER, "iu");
// A path with an empty, "." or "x/.." segment, or with backslashes, reaches the
// same file (review of #1172): node_modules//pg, node_modules/./pg,
// node_modules/x/../pg. The custom rule tests the normalized form.
// Only the node_modules part is tested on it: normalizing "./pg-like" gives
// "pg-like", which is not the package.
const PG_PATH_RE = /(?:^|\/)node_modules\/(?:\.pnpm\/)?(?:pg(?:$|[/@+-])|postgres(?:$|[/@+]))/iu;
const normalized = (specifier) => posix.normalize(specifier.replace(/\\/g, "/"));
// A query or fragment suffix ("?", "#") does not change the module that is
// loaded (DAN-448, F-033). Test what comes before the first of them as well as
// the whole text, so the cut only ever adds reports. The trimmed text is tested
// too, because no-restricted-imports trims the source before matching.
const matchesPg = (path) => PG_SPECIFIER_RE.test(path) || PG_PATH_RE.test(normalized(path));
const isPg = (specifier) =>
  [specifier, specifier.trim()].some((text) => matchesPg(text) || matchesPg(text.replace(/[?#].*$/su, "")));

// The text of a module specifier when it is a literal: a string or a template
// without interpolation, behind type-only TypeScript wrappers that disappear at
// emit time. Only type-only syntax is unwrapped; no remaining runtime
// expression is evaluated, so variables and interpolated templates give
// undefined and are not inspected.
function staticSpecifier(node) {
  let source = node;
  while (
    source?.type === "TSAsExpression" ||
    source?.type === "TSTypeAssertion" ||
    source?.type === "TSNonNullExpression" ||
    source?.type === "TSSatisfiesExpression"
  ) {
    source = source.expression;
  }
  if (source?.type === "Literal" && typeof source.value === "string") return source.value;
  if (source?.type === "TemplateLiteral" && source.expressions.length === 0) return source.quasis[0].value.cooked;
  return undefined;
}

// A module of src/server/db other than its entry: @/server/db/with-actor,
// ../../src/server/db/index (F-019). Tested on the normalized text, with and
// without a query or fragment suffix, like the driver pattern.
const DEEP_DB_RE = /(?:^@\/|(?:^|\/)src\/)server\/db\/./u;
const isDeepDb = (specifier) =>
  [specifier.trim(), specifier.trim().replace(/[?#].*$/su, "")].some((text) => DEEP_DB_RE.test(normalized(text)));

// The name of a member: x.resolve, or a literal computed one, x["resolve"].
const memberName = (node) => (node.computed ? staticSpecifier(node.property) : node.property.name);

// The variable a name refers to in the scope of node, and its first binding,
// or undefined.
function variableOf(context, node, name) {
  for (let scope = context.sourceCode.getScope(node); scope; scope = scope.upper) {
    const variable = scope.set.get(name);
    if (variable) return variable;
  }
  return undefined;
}
const binding = (context, node, name) => variableOf(context, node, name)?.defs[0];

// createRequire from node:module, under any local name, or module.createRequire.
function isCreateRequire(context, callee) {
  if (callee.type === "MemberExpression") return memberName(callee) === "createRequire";
  if (callee.type !== "Identifier") return false;
  if (callee.name === "createRequire") return true;
  const def = binding(context, callee, callee.name);
  return def?.type === "ImportBinding" && def.node.imported?.name === "createRequire";
}

// The createRequire(...) call a binding holds: a variable's initial value or
// a parameter's default.
function requireMadeBy(context, def) {
  const holder = def.type === "Parameter" ? def.name.parent : undefined;
  const init = def.type === "Variable" ? def.node.init : holder?.type === "AssignmentPattern" && holder.left === def.name ? holder.right : undefined;
  return init?.type === "CallExpression" && isCreateRequire(context, init.callee) ? init : undefined;
}

// A function that loads a module by specifier: require, module.require,
// createRequire(...) and a name any of whose bindings holds its result.
function isRequire(context, node) {
  if (node.type === "CallExpression") return isCreateRequire(context, node.callee);
  if (node.type === "MemberExpression") {
    return node.object.type === "Identifier" && node.object.name === "module" && memberName(node) === "require";
  }
  if (node.type !== "Identifier") return false;
  const defs = variableOf(context, node, node.name)?.defs ?? [];
  if (defs.length === 0) return node.name === "require";
  return defs.some((def) => requireMadeBy(context, def));
}

// A call that loads or resolves a module: the forms of isRequire, their
// .resolve, and import.meta.resolve.
function isLoaderCall(context, callee) {
  if (isRequire(context, callee)) return true;
  if (callee.type !== "MemberExpression" || memberName(callee) !== "resolve") return false;
  return callee.object.type === "MetaProperty" || isRequire(context, callee.object);
}

// Report every literal specifier that `test` matches, in the forms a file can
// name a module with: static import and export, import(), and a loader call
// (isLoaderCall) with the specifier as its first argument. `test` also gets
// the loader call, undefined for the other forms.
function specifierVisitors(context, test, messageId, { skipStatic } = {}) {
  const check = (node, call) => {
    const specifier = staticSpecifier(node);
    if (typeof specifier === "string" && test(specifier, call)) context.report({ node, messageId });
  };
  return {
    ImportExpression(node) {
      check(node.source);
    },
    CallExpression(node) {
      if (isLoaderCall(context, node.callee)) check(node.arguments[0], node);
    },
    "ImportDeclaration, ExportNamedDeclaration, ExportAllDeclaration"(node) {
      if (node.source && !skipStatic?.(node.source.value)) check(node.source);
    },
  };
}

const databaseBoundaryPlugin = {
  rules: {
    "no-restricted-dynamic-imports": {
      meta: {
        type: "problem",
        schema: [],
        messages: {
          restrictedPg: "Database access goes through src/server/db only.",
        },
      },
      create(context) {
        // Static imports and re-exports: no-restricted-imports matches the
        // trimmed text, so this rule reports only the forms it cannot see,
        // those that are the driver only after normalization.
        return specifierVisitors(context, isPg, "restrictedPg", {
          skipStatic: (specifier) => typeof specifier === "string" && PG_SPECIFIER_RE.test(specifier.trim()),
        });
      },
    },
    "db-entry-only": {
      meta: {
        type: "problem",
        schema: [],
        messages: {
          deepDb: "app/ reaches the database through @/server/db only.",
        },
      },
      create(context) {
        return specifierVisitors(context, isDeepDb, "deepDb");
      },
    },
  },
};

// DAN-927: outside src/editor, the editor is imported through its entry
// @/editor only. A specifier is read the ways a loader reads it, with the URL
// parser and with path.resolve, and reported when any reading names a module
// of the package other than its entry, or when it cannot be placed.
const REPO_ROOT = dirname(fileURLToPath(import.meta.url));
// The names of a path in the repository as Windows reads them as well: any
// letter case (folded), trailing dots and spaces and a ":stream" suffix dropped.
// Upper then lower case folds letters such as U+017F (long s) to ASCII.
const fold = (text) => text.toUpperCase().toLowerCase();
const repoNames = (path) =>
  relative(fold(REPO_ROOT), fold(path))
    .split(/[\\/]/u)
    .map((name) => name.replace(/:.*$/su, "").replace(/[. ]+$/u, ""));
function isDeepEditor(path) {
  // %5C decodes to a backslash, a separator on Windows.
  const [top, pkg, ...rest] = repoNames(resolve(path.replace(/\\/gu, "/")));
  return top === "src" && pkg === "editor" && rest.length > 0 && !(rest.length === 1 && /^index(?:\.[cm]?[jt]sx?)?$/u.test(rest[0]));
}
// A file URL as a path. Windows reads no path from a file URL without a drive
// letter or host (file:///srv/x) and throws; that URL is read as POSIX reads
// it, an absolute path, so it is placed on both platforms: leading slashes
// collapse to one (POSIX, not a UNC share) on the repository's drive. Encoded
// slashes, a drive letter after the slashes ("D:" or the legacy "D|", also
// percent-encoded, checked on the decoded path) and other failures still throw
// and stay unplaceable.
function urlPath(url) {
  try {
    return fileURLToPath(url);
  } catch (error) {
    const driveless = url.host === "" && !/^\/[a-z][:|]/iu.test(url.pathname) && !/%(?:2f|5c)/iu.test(url.pathname);
    if (process.platform !== "win32" || !driveless) throw error;
    const posix = `/${fileURLToPath(url, { windows: false }).replace(/^\/+/u, "")}`;
    if (/^\/[a-z][:|]/iu.test(posix)) throw error;
    return resolve(REPO_ROOT, posix);
  }
}
// From directory dir: as a URL (ESM, bundlers: tab, CR and LF removed,
// percent-decoded, query and hash cut) and as a file path (require,
// TypeScript), with either slash. Throws when the URL reading fails.
const readings = (dir, text) => [
  resolve(dir, text),
  resolve(dir, text.replace(/\\/g, "/")),
  urlPath(new URL(text, pathToFileURL(`${dir}/`))),
];
const PACKAGE_RE = /^(?:@[\w.-]+\/)?[\w.-]+(?:\/[\w.@+-]+)*$/u;
// The bases a bare name is read from: the repository root, the file's
// directory (new URL) and each node_modules from there up to the root, as
// Node looks for packages, so pkg/../../src/editor/x is read too.
function bareBases(dir) {
  const bases = [REPO_ROOT];
  for (let at = dir ?? REPO_ROOT; ; at = dirname(at)) {
    bases.push(join(at, "node_modules"));
    if (at === REPO_ROOT || at === dirname(at)) break;
  }
  return dir ? [...bases, dir] : bases;
}
function reachesEditor(text, dir) {
  try {
    let url;
    try {
      url = new URL(text);
    } catch {
      // No scheme: a path, the alias or a bare name.
    }
    if (url) {
      if (url.protocol !== "file:") return url.protocol !== "node:";
      // file:../x has no "//" and is read against the importing file.
      if (dir) return isDeepEditor(urlPath(new URL(text, pathToFileURL(`${dir}/`))));
      if (new URL(text, "file:///a/b/").href !== new URL(text, "file:///c/d/").href) return true;
      return isDeepEditor(urlPath(url));
    }
    let paths;
    if (/^@[\\/]/u.test(text)) {
      paths = readings(join(REPO_ROOT, "src"), `./${text.slice(2)}`);
    } else if (/^(?:\.\.?)?[\\/]|^\.\.?$/u.test(text)) {
      if (!dir) return true;
      paths = readings(dir, text);
    } else {
      if (!dir && !(PACKAGE_RE.test(text) && !/(?:^|\/)\.\.?(?:\/|$)/u.test(text))) return true;
      paths = bareBases(dir).flatMap((base) => readings(base, text));
    }
    return paths.some(isDeepEditor);
  } catch {
    return true;
  }
}
const isMeta = (node, names) =>
  node?.type === "MemberExpression" && node.object.type === "MetaProperty" && names.includes(memberName(node));
const isMember = (node, object, names) =>
  node?.type === "MemberExpression" && node.object.type === "Identifier" && node.object.name === object && names.includes(memberName(node));
const isFree = (context, node, name) => node?.type === "Identifier" && node.name === name && !binding(context, node, name);
// The directory a loader call resolves from; undefined when it is not this
// file's: a second argument, or createRequire from another base.
function loaderBase(context, call, dir) {
  if (call === undefined) return dir;
  if (call.arguments.length !== 1) return undefined;
  let callee = call.callee;
  if (callee.type === "MemberExpression" && memberName(callee) === "resolve") callee = callee.object;
  let made = callee.type === "CallExpression" ? callee : undefined;
  if (callee.type === "Identifier") {
    const variable = variableOf(context, callee, callee.name);
    const defs = variable?.defs ?? [];
    if (defs.some((def) => requireMadeBy(context, def))) {
      // Declared again, a parameter or assigned later: the base at this call
      // is not known.
      if (defs.length > 1 || defs[0].type !== "Variable" || variable.references.some((ref) => ref.isWrite() && !ref.init)) return undefined;
      made = defs[0].node.init;
    }
  }
  if (made === undefined) return dir;
  const [base, ...more] = made.arguments;
  if (more.length > 0) return undefined;
  if (isMeta(base, ["url", "filename"]) || isFree(context, base, "__filename")) return dir;
  if (isMeta(base, ["dirname"]) || isFree(context, base, "__dirname")) return dirname(dir);
  return undefined;
}

const editorBoundaryPlugin = {
  rules: {
    "entry-only": {
      meta: {
        type: "problem",
        schema: [],
        messages: {
          deepEditor: "Outside src/editor, import the editor through @/editor only; a specifier this check cannot place is reported too.",
        },
      },
      create(context) {
        const [top, pkg, ...rest] = relative(REPO_ROOT, context.filename).split(sep);
        if (top === "src" && pkg === "editor" && rest.length > 0) return {};
        const dir = dirname(context.filename);
        const test = (text, call) => reachesEditor(text, loaderBase(context, call, dir));
        const check = (node, base = dir) => {
          const text = staticSpecifier(node);
          if (typeof text === "string" && reachesEditor(text, base)) context.report({ node, messageId: "deepEditor" });
        };
        return {
          ...specifierVisitors(context, test, "deepEditor"),
          // TypeScript: import("M").X, typeof import("M"), import x = require("M").
          TSImportType(node) {
            check(node.source ?? node.argument?.literal ?? node.argument);
          },
          TSExternalModuleReference(node) {
            check(node.expression);
          },
          // declare module "M" {}, which augments the module it names.
          TSModuleDeclaration(node) {
            if (node.id.type === "Literal") check(node.id);
          },
          // /// <reference path="M" /> and types="M" include a file. Read as
          // TypeScript reads them (extractPragmas): the tag in any case, then
          // each attribute anywhere in the comment, in any case.
          Program() {
            for (const comment of context.sourceCode.getAllComments()) {
              const text = `//${comment.value}`;
              if (comment.type !== "Line" || /^\/\/\/\s*<(\S+)\s.*?\/>/imu.exec(text)?.[1].toLowerCase() !== "reference") continue;
              for (const name of ["path", "types"]) {
                const value = new RegExp(String.raw`\s${name}\s*=\s*(?:'([^']*)'|"([^"]*)")`, "imu").exec(text);
                if (value && test(value[1] ?? value[2])) context.report({ loc: comment.loc, messageId: "deepEditor" });
              }
            }
          },
          // new URL("M", import.meta.url), which bundlers follow.
          NewExpression(node) {
            if (isFree(context, node.callee, "URL") && node.arguments.length === 2 && isMeta(node.arguments[1], ["url"])) {
              check(node.arguments[0]);
            }
          },
          // Other loaders: Vitest and Jest helpers that load the real module,
          // require of the main or parent module (another base) and Vite's
          // import.meta.glob, whose "/" patterns start at the project root and
          // whose other patterns start at its base option, if any.
          "CallExpression:exit"(node) {
            const { callee } = node;
            if (isMember(callee, "vi", ["importActual", "importMock"]) || isMember(callee, "jest", ["requireActual", "requireMock", "createMockFromModule", "genMockFromModule"])) {
              check(node.arguments[0]);
            } else if (
              callee.type === "MemberExpression" &&
              memberName(callee) === "require" &&
              [["require", "main"], ["process", "mainModule"], ["module", "parent"]].some(([object, name]) => isMember(callee.object, object, [name]))
            ) {
              check(node.arguments[0], null);
            } else if (isMeta(callee, ["glob"])) {
              const [patterns, options] = node.arguments;
              let from = dir;
              if (options !== undefined) {
                const known = options.type === "ObjectExpression" && options.properties.every((p) => p.type === "Property" && !p.computed);
                const base = known ? options.properties.find((p) => (p.key.name ?? p.key.value) === "base") : undefined;
                const text = base && staticSpecifier(base.value);
                if (!known || (base && typeof text !== "string")) from = null;
                else if (base) from = text.startsWith("/") ? join(REPO_ROOT, text) : resolve(dir, text);
              }
              for (const pattern of patterns?.type === "ArrayExpression" ? patterns.elements : [patterns]) {
                const text = staticSpecifier(pattern);
                if (typeof text !== "string" || text.startsWith("!")) continue;
                const rooted = /^\/(?![\\/])/u.test(text) && reachesEditor(`.${text}`, REPO_ROOT);
                if (rooted || reachesEditor(text, from)) context.report({ node: pattern, messageId: "deepEditor" });
              }
            }
          },
        };
      },
    },
  },
};

const eslintConfig = [
  {
    ignores: [
      ".next/**",
      ".claude/worktrees/**",
      "next-env.d.ts",
      "node_modules/**",
      "public/**",
      "playwright-report/**",
      "playwright-report-login/**",
      "test-results/**",
      "test-results-login/**",
    ],
  },
  ...nextCoreWebVitals,
  ...nextTypescript,
  // Keep direct driver imports behind src/server/db (withActor, BACKEND 4.3).
  // This development guard covers literal specifiers in static imports,
  // import() and calls such as require; it does not resolve computed ones.
  // An inline directive cannot lift it unseen: tests/unit/db-boundary-forms
  // lints the repository again with directives off (F-019).
  {
    plugins: { "database-boundary": databaseBoundaryPlugin },
    rules: {
      "database-boundary/no-restricted-dynamic-imports": "error",
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              regex: PG_SPECIFIER,
              message: "Database access goes through src/server/db only.",
            },
          ],
        },
      ],
    },
  },
  {
    // Every file outside src/editor (DAN-927); an inline directive cannot lift
    // it unseen, tests/unit/editor-boundary lints again with directives off.
    plugins: { "editor-boundary": editorBoundaryPlugin },
    rules: { "editor-boundary/entry-only": "error" },
  },
  {
    // Route handlers and pages take withActor from the entry of src/server/db,
    // not from its modules (F-019).
    files: ["app/**"],
    rules: { "database-boundary/db-entry-only": "error" },
  },
  {
    // Integration tests and the full login E2E check the compose stack directly.
    // The session-GUC guard reads the driver's source text, and the pg-boss
    // contract its schema plan; neither runs a query.
    files: [
      "src/server/db/**",
      "tests/integration/**",
      "e2e/login/**",
      "tests/unit/session-guc-scope.test.ts",
      "scripts/db/pgboss-contract.mjs",
    ],
    rules: {
      "no-restricted-imports": "off",
      "database-boundary/no-restricted-dynamic-imports": "off",
    },
  },
];

export default eslintConfig;
