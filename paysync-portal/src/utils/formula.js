// A small spreadsheet formula engine.
//
// Supports:
//   - plain numbers and text
//   - cell references like A1, B2 (column letter + 1-based row)
//   - arithmetic with + - * / and parentheses  (e.g. =A1-B1, =A1+B1-C1)
//   - range functions: SUM, AVERAGE/AVG, MIN, MAX, COUNT  (e.g. =SUM(A1:A10))
//
// A cell is a "formula" when its raw text begins with "=".

const FUNCTIONS = new Set(['SUM', 'AVERAGE', 'AVG', 'MIN', 'MAX', 'COUNT']);

/** Convert a column letter string ("A", "B", "AA") to a 0-based index. */
export function colLettersToIndex(letters) {
  let n = 0;
  const up = letters.toUpperCase();
  for (let i = 0; i < up.length; i++) {
    n = n * 26 + (up.charCodeAt(i) - 64); // 'A' -> 1
  }
  return n - 1;
}

/** Convert a 0-based column index to a letter string (0 -> "A"). */
export function indexToColLetters(index) {
  let n = index + 1;
  let s = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    s = String.fromCharCode(65 + rem) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

function getRaw(grid, r, c) {
  if (r < 0 || c < 0) return '';
  const row = grid.rows[r];
  if (!row) return '';
  const v = row[c];
  return v == null ? '' : String(v);
}

// --- Tokenizer -------------------------------------------------------------

function tokenize(expr) {
  const tokens = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if (ch === ' ' || ch === '\t') {
      i++;
      continue;
    }
    if ('+-*/(),:'.includes(ch)) {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let num = '';
      while (i < expr.length && /[0-9.]/.test(expr[i])) {
        num += expr[i++];
      }
      tokens.push({ type: 'number', value: parseFloat(num) });
      continue;
    }
    if (/[A-Za-z]/.test(ch)) {
      let word = '';
      while (i < expr.length && /[A-Za-z]/.test(expr[i])) {
        word += expr[i++];
      }
      // A cell reference is letters immediately followed by digits.
      if (/[0-9]/.test(expr[i] || '')) {
        let digits = '';
        while (i < expr.length && /[0-9]/.test(expr[i])) {
          digits += expr[i++];
        }
        tokens.push({
          type: 'cell',
          col: colLettersToIndex(word),
          row: parseInt(digits, 10) - 1,
        });
      } else if (FUNCTIONS.has(word.toUpperCase())) {
        tokens.push({ type: 'func', value: word.toUpperCase() });
      } else {
        throw new Error(`Unknown name: ${word}`);
      }
      continue;
    }
    throw new Error(`Unexpected character: ${ch}`);
  }
  return tokens;
}

// --- Parser (recursive descent) -------------------------------------------
//
// expression := term (('+' | '-') term)*
// term       := factor (('*' | '/') factor)*
// factor     := number | cellValue | func '(' args ')' | '(' expression ')' | '-' factor

function createParser(tokens, resolveCell, resolveRange) {
  let pos = 0;
  const peek = () => tokens[pos];
  const next = () => tokens[pos++];

  function parseExpression() {
    let value = parseTerm();
    while (peek() && peek().type === 'op' && (peek().value === '+' || peek().value === '-')) {
      const op = next().value;
      const rhs = parseTerm();
      value = op === '+' ? value + rhs : value - rhs;
    }
    return value;
  }

  function parseTerm() {
    let value = parseFactor();
    while (peek() && peek().type === 'op' && (peek().value === '*' || peek().value === '/')) {
      const op = next().value;
      const rhs = parseFactor();
      value = op === '*' ? value * rhs : rhs === 0 ? NaN : value / rhs;
    }
    return value;
  }

  function parseFactor() {
    const t = peek();
    if (!t) throw new Error('Unexpected end of formula');

    if (t.type === 'op' && t.value === '-') {
      next();
      return -parseFactor();
    }
    if (t.type === 'op' && t.value === '+') {
      next();
      return parseFactor();
    }
    if (t.type === 'number') {
      next();
      return t.value;
    }
    if (t.type === 'cell') {
      next();
      return resolveCell(t.row, t.col);
    }
    if (t.type === 'op' && t.value === '(') {
      next();
      const v = parseExpression();
      expectOp(')');
      return v;
    }
    if (t.type === 'func') {
      next();
      expectOp('(');
      const nums = parseArgs();
      expectOp(')');
      return applyFunction(t.value, nums);
    }
    throw new Error('Unexpected token in formula');
  }

  // Returns a flat list of numbers gathered from all arguments (ranges expand).
  function parseArgs() {
    const nums = [];
    if (peek() && peek().type === 'op' && peek().value === ')') {
      return nums;
    }
    do {
      // A range is cell ':' cell.
      if (
        peek() &&
        peek().type === 'cell' &&
        tokens[pos + 1] &&
        tokens[pos + 1].type === 'op' &&
        tokens[pos + 1].value === ':'
      ) {
        const start = next(); // cell
        next(); // ':'
        const end = next(); // cell
        if (!end || end.type !== 'cell') throw new Error('Invalid range');
        resolveRange(start, end).forEach((n) => nums.push(n));
      } else {
        nums.push(parseExpression());
      }
    } while (peek() && peek().type === 'op' && peek().value === ',' && next());
    return nums;
  }

  function applyFunction(name, nums) {
    const clean = nums.filter((n) => !Number.isNaN(n));
    switch (name) {
      case 'SUM':
        return clean.reduce((a, b) => a + b, 0);
      case 'AVERAGE':
      case 'AVG':
        return clean.length ? clean.reduce((a, b) => a + b, 0) / clean.length : 0;
      case 'MIN':
        return clean.length ? Math.min(...clean) : 0;
      case 'MAX':
        return clean.length ? Math.max(...clean) : 0;
      case 'COUNT':
        return clean.length;
      default:
        throw new Error(`Unsupported function ${name}`);
    }
  }

  function expectOp(op) {
    const t = next();
    if (!t || t.type !== 'op' || t.value !== op) {
      throw new Error(`Expected '${op}'`);
    }
  }

  return { parseExpression, done: () => pos >= tokens.length };
}

// --- Public evaluation -----------------------------------------------------

/**
 * Resolve one cell to a number, evaluating formulas recursively.
 * `visited` guards against circular references.
 */
/**
 * Parse a cell/value into a number, tolerant of currency symbols and grouping:
 * "₹5,00,000.00", "$1,000", "Rs. 250", "1 00 000" all become real numbers.
 * Returns NaN when there is no number.
 */
export function parseAmount(text) {
  if (text === null || text === undefined) return NaN;
  const cleaned = String(text)
    .replace(/[₹$€£¥]/g, '') // currency symbols
    .replace(/\b(?:rs|inr|usd|eur|gbp)\b\.?/gi, '') // currency codes
    .replace(/[,\s]/g, '') // thousands separators / spaces
    .trim();
  if (cleaned === '' || cleaned === '-' || cleaned === '.') return NaN;
  return parseFloat(cleaned);
}

/** Returns the currency symbol present in a value, or '' if none. */
export function detectCurrency(text) {
  const s = String(text ?? '');
  if (s.includes('₹') || /\b(?:inr|rs)\b/i.test(s)) return '₹';
  if (s.includes('$') || /\busd\b/i.test(s)) return '$';
  if (s.includes('€')) return '€';
  if (s.includes('£')) return '£';
  return '';
}

function cellNumber(grid, r, c, visited) {
  const raw = getRaw(grid, r, c).trim();
  if (raw === '') return 0;
  if (!raw.startsWith('=')) {
    const n = parseAmount(raw);
    return Number.isNaN(n) ? 0 : n;
  }
  const key = `${r}:${c}`;
  if (visited.has(key)) throw new Error('Circular reference');
  visited.add(key);
  const result = evalExpression(raw.slice(1), grid, visited);
  visited.delete(key);
  return result;
}

function evalExpression(expr, grid, visited) {
  const tokens = tokenize(expr);
  const resolveCell = (r, c) => cellNumber(grid, r, c, visited);
  const resolveRange = (start, end) => {
    const r1 = Math.min(start.row, end.row);
    const r2 = Math.max(start.row, end.row);
    const c1 = Math.min(start.col, end.col);
    const c2 = Math.max(start.col, end.col);
    const out = [];
    for (let r = r1; r <= r2; r++) {
      for (let c = c1; c <= c2; c++) {
        out.push(cellNumber(grid, r, c, visited));
      }
    }
    return out;
  };
  const parser = createParser(tokens, resolveCell, resolveRange);
  const value = parser.parseExpression();
  if (!parser.done()) throw new Error('Unexpected trailing tokens');
  return value;
}

/** Format a number for display (trims trailing zeros, keeps up to 4 decimals). */
export function formatNumber(n) {
  if (!Number.isFinite(n)) return '#ERR';
  if (Number.isInteger(n)) return String(n);
  return String(parseFloat(n.toFixed(4)));
}

/**
 * Compute the displayed value for a single cell.
 * Non-formula cells show their raw text; formula cells show the result or #ERR.
 */
export function displayCell(grid, r, c) {
  const raw = getRaw(grid, r, c);
  if (!raw.trim().startsWith('=')) return raw;
  try {
    return formatNumber(evalExpression(raw.trim().slice(1), grid, new Set()));
  } catch {
    return '#ERR';
  }
}

/** Sum of a whole column (used for the totals footer row). */
export function columnTotal(grid, c) {
  let total = 0;
  for (let r = 0; r < grid.rows.length; r++) {
    try {
      total += cellNumber(grid, r, c, new Set());
    } catch {
      /* ignore bad cells in the running total */
    }
  }
  return total;
}
