/**
 * The dashboard has no API — its data lives as JS variable declarations
 * inside an inline <script> block, e.g.:
 *
 *   var kpiData = { revenue: 12345, channels: [...] };
 *   let perf = [...];
 *
 * These are JS object/array literals, not JSON (unquoted keys, single
 * quotes, trailing commas, etc. are all possible), so we can't just
 * JSON.parse the extracted text. Instead we:
 *
 *   1. Find `NAME =` in the HTML.
 *   2. Walk forward from the first non-whitespace character, tracking
 *      brace/bracket depth and string state, until the literal's closing
 *      character is found.
 *   3. Evaluate the extracted literal text in an isolated Function scope
 *      (not full eval — no access to outer variables) to get a real JS
 *      value.
 *
 * This is only safe because the source is a file you control and deploy
 * yourself — never point this at untrusted third-party pages.
 */

interface FindResult {
  raw: string;
  startIndex: number;
  endIndex: number;
}

function findVariableLiteral(html: string, varName: string): FindResult | null {
  // Matches `var/let/const NAME =` or a bare `NAME =` (covers `window.NAME =`
  // and plain global assignment patterns too).
  const declPattern = new RegExp(
    `(?:var|let|const)\\s+${varName}\\s*=|\\b${varName}\\s*=`,
    "m"
  );
  const match = declPattern.exec(html);
  if (!match) return null;

  let i = match.index + match[0].length;
  // Skip whitespace to the first real character of the literal.
  while (i < html.length && /\s/.test(html[i])) i++;
  if (i >= html.length) return null;

  const openChar = html[i];
  const isBracketed = openChar === "{" || openChar === "[";

  if (!isBracketed) {
    // Primitive, string, or a call/expression we don't try to bracket-match.
    // Grab up to the next top-level semicolon or newline as a best effort.
    const semiIndex = html.indexOf(";", i);
    const newlineIndex = html.indexOf("\n", i);
    const end =
      semiIndex !== -1 ? semiIndex : newlineIndex !== -1 ? newlineIndex : html.length;
    return { raw: html.slice(i, end), startIndex: i, endIndex: end };
  }

  const closeChar = openChar === "{" ? "}" : "]";
  let depth = 0;
  let inString: '"' | "'" | "`" | null = null;
  let j = i;

  for (; j < html.length; j++) {
    const ch = html[j];
    const prev = html[j - 1];

    if (inString) {
      if (ch === inString && prev !== "\\") inString = null;
      continue;
    }

    if (ch === '"' || ch === "'" || ch === "`") {
      inString = ch;
      continue;
    }

    if (ch === openChar) depth++;
    else if (ch === closeChar) {
      depth--;
      if (depth === 0) {
        j++; // include the closing character
        break;
      }
    }
  }

  if (depth !== 0) return null; // unbalanced — bail rather than guess

  return { raw: html.slice(i, j), startIndex: i, endIndex: j };
}

/**
 * Extracts and evaluates a single named variable from the dashboard HTML.
 * Returns `undefined` if the variable wasn't found or couldn't be parsed;
 * callers should treat that as "not present" and report it, not throw.
 */
export function extractVariable(
  html: string,
  varName: string
): { value?: unknown; error?: string } {
  const found = findVariableLiteral(html, varName);
  if (!found) {
    return { error: `Variable '${varName}' was not found in the page's script block.` };
  }

  try {
    // Evaluate in an isolated function scope — no closure access to this
    // module's variables, just the literal text itself.
    const evaluator = new Function(`"use strict"; return (${found.raw});`);
    const value = evaluator();
    return { value };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      error: `Found '${varName}' but failed to parse it as a JS literal: ${message}`,
    };
  }
}
