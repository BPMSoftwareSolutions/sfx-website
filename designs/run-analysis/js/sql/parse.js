// @ts-check
import { SqlError, T, mkType } from './values.js';
import { lex } from './lex.js';

const RESERVED = new Set(['SELECT', 'FROM', 'WHERE', 'GROUP', 'HAVING', 'ORDER', 'UNION', 'EXCEPT', 'INTERSECT', 'INTO', 'ON', 'JOIN', 'INNER', 'LEFT', 'RIGHT', 'FULL', 'CROSS', 'OUTER', 'WITH', 'OPTION', 'FOR', 'SET', 'VALUES', 'OFFSET', 'FETCH', 'AND', 'OR', 'NOT', 'AS', 'WHEN', 'THEN', 'ELSE', 'END', 'CASE', 'IN', 'IS', 'LIKE', 'BETWEEN', 'EXISTS', 'OUTPUT', 'GO', 'INSERT', 'UPDATE', 'DELETE', 'DECLARE', 'IF', 'WHILE', 'BEGIN', 'EXEC', 'EXECUTE', 'PRINT', 'RETURN', 'APPLY', 'TOP', 'DISTINCT', 'ALL', 'NULL', 'OVER', 'WITHIN', 'PIVOT', 'UNPIVOT', 'TABLESAMPLE', 'USING', 'WAITFOR', 'THROW', 'COMMIT', 'ROLLBACK', 'CREATE', 'DROP', 'TRUNCATE', 'RAISERROR', 'SAVE', 'BREAK', 'CONTINUE']);
const DATEPART_FNS = new Set(['dateadd', 'datediff', 'datediff_big', 'datepart', 'datename', 'datetrunc']);
const REL = new Set(['=', '<>', '!=', '<', '>', '<=', '>=', '!<', '!>']);

/** @typedef {any} Node */
class Parser {
  /** @param {string} sql @param {number} line */
  constructor(sql, line) { this.toks = lex(sql, line); this.p = 0; }
  get tok() { return this.toks[this.p]; }
  peek(k = 1) { return this.toks[Math.min(this.p + k, this.toks.length - 1)]; }
  next() { return this.toks[this.p++]; }
  isKw(w, k = 0) { const t = this.toks[Math.min(this.p + k, this.toks.length - 1)]; return t.t === 'id' && t.v.toUpperCase() === w; }
  eatKw(w) { if (this.isKw(w)) { this.p++; return true; } return false; }
  expectKw(w) { if (!this.eatKw(w)) throw this.syn(); }
  isOp(o, k = 0) { const t = this.peek(k); return t.t === 'op' && t.v === o; }
  eatOp(o) { if (this.isOp(o)) { this.p++; return true; } return false; }
  expectOp(o) { if (!this.eatOp(o)) throw this.syn(); }
  syn(near) { const t = near || this.tok; return new SqlError(102, t.t === 'eof' ? `Incorrect syntax near the end of the batch.` : `Incorrect syntax near '${t.v}'.`, { level: 15, line: t.line }); }
  /** identifier (plain or bracketed) */
  ident() { const t = this.tok; if (t.t === 'id' || t.t === 'qid') { this.p++; return t.v; } throw this.syn(); }
  /** @returns {string[]} dotted name */
  nameParts() { const parts = [this.ident()]; while (this.isOp('.')) { this.p++; if (this.isOp('.')) { parts.push(''); continue; } parts.push(this.ident()); } return parts; }
  aliasAhead() { const t = this.tok; if (t.t === 'qid') return true; if (t.t === 'id') return !RESERVED.has(t.v.toUpperCase()); return false; }
  plainName() { return (this.tok.t === 'id' && !RESERVED.has(this.tok.v.toUpperCase())) || this.tok.t === 'var'; }

  // ----- batch -----
  parseBatch() {
    const out = [];
    while (this.tok.t !== 'eof') { if (this.eatOp(';')) continue; out.push(this.statement()); }
    return out;
  }
  block() { // after BEGIN
    const out = [];
    while (!this.isKw('END')) { if (this.tok.t === 'eof') throw this.syn(); if (this.eatOp(';')) continue; out.push(this.statement()); }
    this.p++;
    return out;
  }
  statement() {
    const line = this.tok.line;
    const s = this.statement0();
    s.line = line;
    return s;
  }
  statement0() {
    const t = this.tok;
    if (t.t !== 'id') throw this.syn();
    const kw = t.v.toUpperCase();
    switch (kw) {
      case 'SELECT': case 'WITH': { const q = this.query(); return { k: 'query', q }; }
      case 'INSERT': return this.insert();
      case 'UPDATE': return this.update();
      case 'DELETE': return this.delete();
      case 'DECLARE': return this.declare();
      case 'SET': return this.set();
      case 'PRINT': this.p++; return { k: 'print', e: this.expr() };
      case 'IF': { this.p++; const cond = this.expr(); const then = this.statementOrBlock(); let els = null; if (this.isKw('ELSE')) { this.p++; els = this.statementOrBlock(); } return { k: 'if', cond, then, els }; }
      case 'WHILE': { this.p++; const cond = this.expr(); return { k: 'while', cond, body: this.statementOrBlock() }; }
      case 'BEGIN': {
        this.p++;
        if (this.isKw('TRAN') || this.isKw('TRANSACTION')) { this.p++; let name = null; if (this.plainName()) name = this.next().v; return { k: 'begintran', name }; }
        if (this.isKw('TRY')) { this.p++; const body = this.block(); this.expectKw('TRY'); this.expectKw('BEGIN'); this.expectKw('CATCH'); const cb = this.block(); this.expectKw('CATCH'); return { k: 'try', body, catch: cb }; }
        return { k: 'block', body: this.block() };
      }
      case 'COMMIT': { this.p++; this.eatKw('TRAN') || this.eatKw('TRANSACTION'); if (this.plainName()) this.p++; return { k: 'commit' }; }
      case 'ROLLBACK': { this.p++; this.eatKw('TRAN') || this.eatKw('TRANSACTION'); let name = null; if (this.plainName()) name = this.next().v; return { k: 'rollback', name }; }
      case 'SAVE': { this.p++; if (!this.eatKw('TRAN')) this.expectKw('TRANSACTION'); return { k: 'save', name: this.next().v }; }
      case 'THROW': { this.p++; if (this.tok.t === 'eof' || this.isOp(';') || this.isKw('END')) return { k: 'throw', rethrow: true }; const n = this.expr(); this.expectOp(','); const m = this.expr(); this.expectOp(','); const st = this.expr(); return { k: 'throw', n, m, st }; }
      case 'RAISERROR': { this.p++; this.expectOp('('); const args = [this.expr()]; while (this.eatOp(',')) args.push(this.expr()); this.expectOp(')'); if (this.eatKw('WITH')) { this.next(); while (this.eatOp(',')) this.next(); } return { k: 'raiserror', args }; }
      case 'EXEC': case 'EXECUTE': return this.exec();
      case 'CREATE': return this.create();
      case 'DROP': { this.p++; this.expectKw('TABLE'); let ifExists = false; if (this.isKw('IF')) { this.p++; this.expectKw('EXISTS'); ifExists = true; } const names = [this.nameParts()]; while (this.eatOp(',')) names.push(this.nameParts()); return { k: 'droptable', names, ifExists }; }
      case 'TRUNCATE': { this.p++; this.expectKw('TABLE'); return { k: 'truncate', name: this.nameParts() }; }
      case 'RETURN': { this.p++; let e = null; if (!(this.tok.t === 'eof' || this.isOp(';') || this.isKw('END') || (this.tok.t === 'id' && RESERVED.has(this.tok.v.toUpperCase())))) e = this.expr(); return { k: 'return', e }; }
      case 'BREAK': this.p++; return { k: 'break' };
      case 'CONTINUE': this.p++; return { k: 'continue' };
      case 'USE': this.p++; this.ident(); return { k: 'noop' };
      case 'GO': this.p++; return { k: 'noop' };
      default: throw this.syn();
    }
  }
  statementOrBlock() { if (this.isKw('BEGIN') && !this.isKw('TRAN', 1) && !this.isKw('TRANSACTION', 1) && !this.isKw('TRY', 1)) { this.p++; return this.block(); } return [this.statement()]; }

  declare() {
    this.p++;
    const vars = [];
    do {
      const name = this.next(); if (name.t !== 'var') throw this.syn(name);
      this.eatKw('AS');
      const type = this.type(); let init = null;
      if (this.eatOp('=')) init = this.expr();
      vars.push({ name: name.v, type, init });
    } while (this.eatOp(','));
    return { k: 'declare', vars };
  }
  type() {
    const name = this.ident(); let len, s;
    if (this.isOp('(')) { this.p++; if (this.isKw('MAX')) { this.p++; len = 'max'; } else { len = Number(this.next().v); if (this.eatOp(',')) s = Number(this.next().v); } this.expectOp(')'); }
    return mkType(name, len, s);
  }
  set() {
    this.p++;
    if (this.tok.t === 'var') {
      const name = this.next().v; const op = this.next().v;
      if (!['=', '+=', '-=', '*=', '/='].includes(op)) throw this.syn();
      return { k: 'setvar', name, op, e: this.expr() };
    }
    const opt = this.ident().toUpperCase();
    if (opt === 'TRANSACTION') { this.expectKw('ISOLATION'); this.expectKw('LEVEL'); const w = []; while (this.tok.t === 'id' && !RESERVED.has(this.tok.v.toUpperCase())) w.push(this.next().v.toUpperCase()); return { k: 'setopt', opt: 'ISOLATION', v: w.join(' ') }; }
    if (opt === 'STATISTICS') { const what = this.ident().toUpperCase(); return { k: 'setopt', opt: 'STATISTICS ' + what, v: this.ident().toUpperCase() }; }
    if (opt === 'LOCK_TIMEOUT') { const neg = this.eatOp('-'); return { k: 'setopt', opt, v: (neg ? -1 : 1) * Number(this.next().v) }; }
    const v = this.tok.t === 'num' ? this.next().v : this.ident().toUpperCase();
    return { k: 'setopt', opt, v };
  }
  exec() {
    this.p++;
    if (this.isOp('(')) { this.p++; const e = this.expr(); this.expectOp(')'); return { k: 'execsql', e }; }
    let ret = null;
    if (this.tok.t === 'var' && this.isOp('=', 1)) { ret = this.next().v; this.p++; }
    const name = this.nameParts(); const args = [];
    while (!(this.tok.t === 'eof' || this.isOp(';') || (this.tok.t === 'id' && RESERVED.has(this.tok.v.toUpperCase()) && !this.isKw('NULL')))) {
      let pname = null;
      if (this.tok.t === 'var' && this.isOp('=', 1)) { pname = this.next().v; this.p++; }
      let out = false; const e = this.expr();
      if (this.isKw('OUTPUT') || this.isKw('OUT')) { this.p++; out = true; }
      args.push({ name: pname, e, out });
      if (!this.eatOp(',')) break;
    }
    return { k: 'exec', name, args, ret };
  }
  create() {
    this.p++;
    if (!this.isKw('TABLE')) throw this.syn();
    this.p++;
    const name = this.nameParts(); this.expectOp('(');
    const cols = [], pk = [];
    do {
      if (this.isKw('CONSTRAINT') || this.isKw('PRIMARY')) {
        if (this.eatKw('CONSTRAINT')) this.ident();
        if (this.eatKw('PRIMARY')) { this.expectKw('KEY'); this.eatKw('CLUSTERED') || this.eatKw('NONCLUSTERED'); this.expectOp('('); do { pk.push(this.ident()); this.eatKw('ASC') || this.eatKw('DESC'); } while (this.eatOp(',')); this.expectOp(')'); }
        else if (this.eatKw('UNIQUE')) { this.expectOp('('); do { this.ident(); } while (this.eatOp(',')); this.expectOp(')'); }
        continue;
      }
      const cname = this.ident(); const type = this.type(); const col = { name: cname, type, nullable: true, identity: false };
      for (;;) {
        if (this.eatKw('NOT')) { this.expectKw('NULL'); col.nullable = false; }
        else if (this.eatKw('NULL')) col.nullable = true;
        else if (this.eatKw('IDENTITY')) { col.identity = true; if (this.eatOp('(')) { col.seed = Number(this.next().v); this.expectOp(','); col.inc = Number(this.next().v); this.expectOp(')'); } }
        else if (this.eatKw('PRIMARY')) { this.expectKw('KEY'); pk.push(cname); col.nullable = false; }
        else if (this.eatKw('UNIQUE')) { /* ignored */ }
        else if (this.eatKw('DEFAULT')) { col.default = this.primary(); }
        else if (this.eatKw('CONSTRAINT')) this.ident();
        else break;
      }
      cols.push(col);
    } while (this.eatOp(','));
    this.expectOp(')');
    return { k: 'createtable', name, cols, pk };
  }
  insert() {
    this.p++; this.eatKw('INTO');
    const table = this.nameParts(); let cols = null;
    if (this.isOp('(') && !this.isKw('SELECT', 1)) { this.p++; cols = []; do cols.push(this.ident()); while (this.eatOp(',')); this.expectOp(')'); }
    const output = this.outputClause();
    if (this.isKw('DEFAULT')) { this.p++; this.expectKw('VALUES'); return { k: 'insert', table, cols, defaults: true, output }; }
    if (this.isKw('VALUES')) {
      this.p++; const rows = [];
      do { this.expectOp('('); const r = [this.expr()]; while (this.eatOp(',')) r.push(this.expr()); this.expectOp(')'); rows.push(r); } while (this.eatOp(','));
      return { k: 'insert', table, cols, rows, output };
    }
    return { k: 'insert', table, cols, q: this.query(), output };
  }
  outputClause() {
    if (!this.isKw('OUTPUT')) return null;
    this.p++; const items = this.selectItems(); let into = null;
    if (this.eatKw('INTO')) into = this.nameParts();
    return { items, into };
  }
  update() {
    this.p++;
    const target = this.nameParts(); this.hints();
    this.expectKw('SET'); const sets = [];
    do {
      if (this.tok.t === 'var') { const v = this.next().v; this.expectOp('='); sets.push({ var: v, e: this.expr() }); continue; }
      const parts = this.nameParts(); const op = this.next().v; if (!['=', '+=', '-=', '*=', '/='].includes(op)) throw this.syn();
      sets.push({ col: parts[parts.length - 1], op, e: this.expr() });
    } while (this.eatOp(','));
    const output = this.outputClause();
    let from = null, where = null;
    if (this.eatKw('FROM')) from = this.fromList();
    if (this.eatKw('WHERE')) where = this.expr();
    this.optionClause();
    return { k: 'update', target, sets, from, where, output };
  }
  delete() {
    this.p++; this.eatKw('FROM'); const target = this.nameParts(); this.hints(); const output = this.outputClause();
    let from = null, where = null;
    if (this.eatKw('FROM')) from = this.fromList();
    if (this.eatKw('WHERE')) where = this.expr();
    this.optionClause();
    return { k: 'delete', target, from, where, output };
  }
  optionClause() { if (this.isKw('OPTION')) { this.p++; this.expectOp('('); let d = 1; while (d) { const t = this.next(); if (t.t === 'eof') throw this.syn(t); if (t.v === '(' && t.t === 'op') d++; if (t.v === ')' && t.t === 'op') d--; } } }
  hints() { const h = []; if (this.isKw('WITH') && this.isOp('(', 1)) { this.p += 2; do h.push(this.ident().toUpperCase()); while (this.eatOp(',')); this.expectOp(')'); } return h; }

  // ----- queries -----
  query() {
    const ctes = [];
    if (this.eatKw('WITH')) {
      do {
        const name = this.ident(); let cols = null;
        if (this.eatOp('(')) { cols = []; do cols.push(this.ident()); while (this.eatOp(',')); this.expectOp(')'); }
        this.expectKw('AS'); this.expectOp('('); const q = this.query(); this.expectOp(')');
        ctes.push({ name, cols, q });
      } while (this.eatOp(','));
    }
    let body = this.queryPrimary();
    for (;;) {
      let op = null;
      if (this.isKw('UNION')) op = 'union'; else if (this.isKw('EXCEPT')) op = 'except'; else if (this.isKw('INTERSECT')) op = 'intersect'; else break;
      this.p++; const all = this.eatKw('ALL');
      body = { k: 'setop', op, all, l: body, r: this.queryPrimary() };
    }
    let order = null, offset = null, fetch = null;
    if (this.isKw('ORDER')) { this.p++; this.expectKw('BY'); order = this.orderList(); }
    if (this.isKw('OFFSET')) { this.p++; offset = this.expr(); if (!this.eatKw('ROWS')) this.expectKw('ROW'); if (this.eatKw('FETCH')) { if (!this.eatKw('NEXT')) this.expectKw('FIRST'); fetch = this.expr(); if (!this.eatKw('ROWS')) this.expectKw('ROW'); this.expectKw('ONLY'); } }
    this.optionClause();
    return { k: 'query', ctes, body, order, offset, fetch };
  }
  orderList() { const o = []; do { const e = this.expr(); let desc = false; if (this.eatKw('DESC')) desc = true; else this.eatKw('ASC'); o.push({ e, desc }); } while (this.eatOp(',')); return o; }
  queryPrimary() {
    if (this.isOp('(')) { this.p++; const q = this.query(); this.expectOp(')'); return { k: 'paren', q }; }
    return this.selectCore();
  }
  selectItems() {
    const items = [];
    do {
      if (this.isOp('*')) { this.p++; items.push({ star: true }); continue; }
      if ((this.tok.t === 'id' || this.tok.t === 'qid') && this.isOp('.', 1) && this.isOp('*', 2)) { const q = this.next().v; this.p += 2; items.push({ star: true, qual: q }); continue; }
      if (this.tok.t === 'var' && (this.isOp('=', 1) || this.isOp('+=', 1))) { const name = this.next().v; const op = this.next().v; items.push({ assign: name, op, e: this.expr() }); continue; }
      if ((this.tok.t === 'id' || this.tok.t === 'qid' || this.tok.t === 'str') && this.isOp('=', 1) && !RESERVED.has(this.tok.v.toUpperCase())) { const alias = this.next().v; this.p++; items.push({ e: this.expr(), alias }); continue; }
      const e = this.expr(); let alias = null;
      if (this.eatKw('AS')) alias = this.tok.t === 'str' ? this.next().v : this.ident(); else if (this.aliasAhead()) alias = this.ident();
      items.push({ e, alias });
    } while (this.eatOp(','));
    return items;
  }
  selectCore() {
    this.expectKw('SELECT');
    let distinct = false; if (this.eatKw('DISTINCT')) distinct = true; else this.eatKw('ALL');
    let top = null;
    if (this.eatKw('TOP')) { let e; if (this.eatOp('(')) { e = this.expr(); this.expectOp(')'); } else e = this.primary(); top = { e, percent: this.eatKw('PERCENT') }; }
    const items = this.selectItems();
    let into = null; if (this.eatKw('INTO')) into = this.nameParts();
    let from = null, where = null, group = null, having = null;
    if (this.eatKw('FROM')) from = this.fromList();
    if (this.eatKw('WHERE')) where = this.expr();
    if (this.isKw('GROUP')) { this.p++; this.expectKw('BY'); group = []; do group.push(this.expr()); while (this.eatOp(',')); }
    if (this.eatKw('HAVING')) having = this.expr();
    return { k: 'select', distinct, top, items, into, from, where, group, having };
  }
  fromList() {
    let t = this.tableSource();
    while (this.eatOp(',')) t = { k: 'join', jt: 'cross', l: t, r: this.tableSource(), on: null };
    return t;
  }
  tableSource() {
    let l = this.tablePrimary();
    for (;;) {
      let jt = null;
      if (this.isKw('INNER') || this.isKw('JOIN')) { this.eatKw('INNER'); this.expectKw('JOIN'); jt = 'inner'; }
      else if (this.isKw('LEFT') || this.isKw('RIGHT') || this.isKw('FULL')) { jt = this.next().v.toLowerCase(); this.eatKw('OUTER'); this.expectKw('JOIN'); }
      else if (this.isKw('CROSS')) { this.p++; if (this.eatKw('APPLY')) { l = { k: 'join', jt: 'applyc', l, r: this.tablePrimary(), on: null }; continue; } this.expectKw('JOIN'); jt = 'cross'; }
      else if (this.isKw('OUTER') && this.isKw('APPLY', 1)) { this.p += 2; l = { k: 'join', jt: 'applyo', l, r: this.tablePrimary(), on: null }; continue; }
      else break;
      const r = this.tablePrimary(); let on = null;
      if (jt !== 'cross') { this.expectKw('ON'); on = this.expr(); }
      l = { k: 'join', jt, l, r, on };
    }
    return l;
  }
  derivedAlias(node) {
    if (this.eatKw('AS')) node.alias = this.ident(); else if (this.aliasAhead() && !this.isKw('WITH')) node.alias = this.ident();
    if (this.isOp('(') && node.alias) { this.p++; node.cols = []; do node.cols.push(this.ident()); while (this.eatOp(',')); this.expectOp(')'); }
    return node;
  }
  tablePrimary() {
    if (this.isOp('(')) {
      this.p++;
      if (this.isKw('SELECT') || this.isKw('WITH')) { const q = this.query(); this.expectOp(')'); return this.derivedAlias({ k: 'derived', q, alias: null, cols: null }); }
      if (this.isKw('VALUES')) { this.p++; const rows = []; do { this.expectOp('('); const r = [this.expr()]; while (this.eatOp(',')) r.push(this.expr()); this.expectOp(')'); rows.push(r); } while (this.eatOp(',')); this.expectOp(')'); return this.derivedAlias({ k: 'values', rows, alias: null, cols: null }); }
      const t = this.tableSource(); this.expectOp(')'); return t;
    }
    const parts = this.nameParts();
    if (this.isOp('(')) {
      this.p++; const args = []; if (!this.isOp(')')) { do args.push(this.expr()); while (this.eatOp(',')); } this.expectOp(')');
      const node = { k: 'func', name: parts.join('.').toLowerCase(), args, alias: null, cols: null, with: null };
      if (this.isKw('WITH') && this.isOp('(', 1)) {
        this.p += 2; node.with = [];
        do { const name = this.ident(); const type = this.type(); let path = null, asJson = false; if (this.tok.t === 'str') path = this.next().v; if (this.eatKw('AS')) { this.expectKw('JSON'); asJson = true; } node.with.push({ name, type, path, asJson }); } while (this.eatOp(','));
        this.expectOp(')');
      }
      return this.derivedAlias(node);
    }
    const node = { k: 'table', parts, alias: null, hints: /** @type {string[]} */ ([]) };
    if (this.eatKw('AS')) node.alias = this.ident(); else if (this.aliasAhead() && !this.isKw('WITH')) node.alias = this.ident();
    node.hints = this.hints();
    return node;
  }

  // ----- expressions -----
  expr() { return this.or(); }
  or() { let l = this.and(); while (this.eatKw('OR')) l = { k: 'or', l, r: this.and() }; return l; }
  and() { let l = this.not(); while (this.eatKw('AND')) l = { k: 'and', l, r: this.not() }; return l; }
  not() { if (this.eatKw('NOT')) return { k: 'not', e: this.not() }; return this.pred(); }
  pred() {
    let l = this.add();
    for (;;) {
      const t = this.tok;
      if (t.t === 'op' && REL.has(t.v)) {
        this.p++;
        if (this.isKw('ANY') || this.isKw('SOME') || this.isKw('ALL')) { const quant = this.next().v.toUpperCase(); this.expectOp('('); const q = this.query(); this.expectOp(')'); l = { k: 'quant', op: t.v, quant: quant === 'ALL' ? 'all' : 'any', l, q }; continue; }
        l = { k: 'cmp', op: t.v, l, r: this.add() }; continue;
      }
      if (this.isKw('IS')) { this.p++; const neg = this.eatKw('NOT'); this.expectKw('NULL'); l = { k: 'isnull', e: l, neg }; continue; }
      let neg = false;
      if (this.isKw('NOT') && (this.isKw('IN', 1) || this.isKw('BETWEEN', 1) || this.isKw('LIKE', 1))) { this.p++; neg = true; }
      if (this.isKw('IN')) {
        this.p++; this.expectOp('(');
        if (this.isKw('SELECT') || this.isKw('WITH')) { const q = this.query(); this.expectOp(')'); l = { k: 'insub', e: l, q, neg }; continue; }
        const list = [this.expr()]; while (this.eatOp(',')) list.push(this.expr()); this.expectOp(')'); l = { k: 'in', e: l, list, neg }; continue;
      }
      if (this.isKw('BETWEEN')) { this.p++; const lo = this.add(); this.expectKw('AND'); const hi = this.add(); l = { k: 'between', e: l, lo, hi, neg }; continue; }
      if (this.isKw('LIKE')) { this.p++; const pat = this.add(); let esc = null; if (this.eatKw('ESCAPE')) esc = this.add(); l = { k: 'like', e: l, pat, esc, neg }; continue; }
      if (neg) throw this.syn();
      return l;
    }
  }
  add() {
    let l = this.mul();
    for (;;) { const t = this.tok; if (t.t === 'op' && (t.v === '+' || t.v === '-' || t.v === '&' || t.v === '|' || t.v === '^')) { this.p++; l = { k: 'bin', op: t.v, l, r: this.mul() }; } else return l; }
  }
  mul() {
    let l = this.unary();
    for (;;) { const t = this.tok; if (t.t === 'op' && (t.v === '*' || t.v === '/' || t.v === '%')) { this.p++; l = { k: 'bin', op: t.v, l, r: this.unary() }; } else return l; }
  }
  unary() {
    if (this.eatOp('-')) { const e = this.unary(); if (e.k === 'lit' && typeof e.v === 'number') return { k: 'lit', v: -e.v, t: e.t }; return { k: 'neg', e }; }
    if (this.eatOp('+')) return this.unary();
    if (this.eatOp('~')) return { k: 'bnot', e: this.unary() };
    return this.postfix();
  }
  postfix() {
    let e = this.primary();
    for (;;) {
      if (this.isKw('AT') && this.isKw('TIME', 1)) { this.p += 2; this.expectKw('ZONE'); e = { k: 'attz', e, tz: this.primary() }; continue; }
      if (this.isKw('COLLATE')) { this.p++; this.ident(); continue; }
      return e;
    }
  }
  primary() {
    const t = this.tok;
    switch (t.t) {
      case 'num': {
        this.p++;
        if (t.raw === 'hex') return { k: 'lit', v: { hex: t.v }, t: T.bin };
        if (/[.eE]/.test(t.v)) { if (/[eE]/.test(t.v)) return { k: 'lit', v: Number(t.v), t: T.float }; const [a, b = ''] = t.v.split('.'); return { k: 'lit', v: Number(t.v), t: { k: 'decimal', p: (a + b).length || 1, s: b.length } }; }
        const n = Number(t.v); return { k: 'lit', v: n, t: Math.abs(n) <= 2147483647 ? T.int : T.bigint };
      }
      case 'str': this.p++; return { k: 'lit', v: t.v, t: { k: 'varchar', len: Math.max(t.v.length, 1) } };
      case 'nstr': this.p++; return { k: 'lit', v: t.v, t: { k: 'nvarchar', len: Math.max(t.v.length, 1) } };
      case 'var': this.p++; return { k: 'var', name: t.v };
      case 'op':
        if (t.v === '(') {
          this.p++;
          if (this.isKw('SELECT') || this.isKw('WITH')) { const q = this.query(); this.expectOp(')'); return { k: 'sub', q }; }
          const e = this.expr(); this.expectOp(')'); return e;
        }
        throw this.syn();
      case 'qid': return this.nameOrCall();
      case 'id': {
        const kw = t.v.toUpperCase();
        switch (kw) {
          case 'NULL': this.p++; return { k: 'lit', v: null, t: T.nul };
          case 'CASE': return this.caseExpr();
          case 'CAST': case 'TRY_CAST': { this.p++; this.expectOp('('); const e = this.expr(); this.expectKw('AS'); const type = this.type(); this.expectOp(')'); return { k: 'cast', e, type, try: kw === 'TRY_CAST' }; }
          case 'CONVERT': case 'TRY_CONVERT': { this.p++; this.expectOp('('); const type = this.type(); this.expectOp(','); const e = this.expr(); let style = null; if (this.eatOp(',')) style = this.expr(); this.expectOp(')'); return { k: 'convert', e, type, style, try: kw === 'TRY_CONVERT' }; }
          case 'EXISTS': { this.p++; this.expectOp('('); const q = this.query(); this.expectOp(')'); return { k: 'exists', q }; }
          default: return this.nameOrCall();
        }
      }
      default: throw this.syn();
    }
  }
  caseExpr() {
    this.p++; let operand = null;
    if (!this.isKw('WHEN')) operand = this.expr();
    const whens = [];
    while (this.eatKw('WHEN')) { const w = this.expr(); this.expectKw('THEN'); whens.push({ w, t: this.expr() }); }
    let els = null; if (this.eatKw('ELSE')) els = this.expr();
    this.expectKw('END');
    return { k: 'case', operand, whens, els };
  }
  nameOrCall() {
    const first = this.tok;
    const parts = [this.ident()];
    while (this.isOp('.') && (this.peek().t === 'id' || this.peek().t === 'qid')) { this.p++; parts.push(this.ident()); }
    if (!this.isOp('(')) {
      if (parts.length === 1 && first.t === 'id' && /^(CURRENT_TIMESTAMP|CURRENT_USER|SESSION_USER|USER)$/i.test(parts[0])) return { k: 'fn', name: parts[0].toLowerCase(), args: [] };
      return { k: 'col', parts };
    }
    this.p++;
    const name = parts.join('.').toLowerCase();
    const node = { k: 'fn', name, args: [], distinct: false, star: false, over: null, within: null };
    if (!this.isOp(')')) {
      if (this.isOp('*') && this.isOp(')', 1)) { this.p++; node.star = true; }
      else {
        if (this.eatKw('DISTINCT')) node.distinct = true; else this.eatKw('ALL');
        let i = 0;
        do {
          if (i === 0 && DATEPART_FNS.has(name) && this.tok.t === 'id' && this.isOp(',', 1)) node.args.push({ k: 'lit', v: this.next().v.toLowerCase(), t: T.varchar });
          else node.args.push(this.expr());
          i++;
        } while (this.eatOp(','));
      }
    }
    this.expectOp(')');
    if (this.isKw('WITHIN') && this.isKw('GROUP', 1)) { this.p += 2; this.expectOp('('); this.expectKw('ORDER'); this.expectKw('BY'); node.within = this.orderList(); this.expectOp(')'); }
    if (this.isKw('OVER')) {
      this.p++; this.expectOp('('); const over = { part: [], order: [], frame: null };
      if (this.eatKw('PARTITION')) { this.expectKw('BY'); do over.part.push(this.expr()); while (this.eatOp(',')); }
      if (this.eatKw('ORDER')) { this.expectKw('BY'); over.order = this.orderList(); }
      if (this.isKw('ROWS') || this.isKw('RANGE')) {
        const type = this.next().v.toLowerCase(); let lo, hi;
        if (this.eatKw('BETWEEN')) { lo = this.bound(); this.expectKw('AND'); hi = this.bound(); } else { lo = this.bound(); hi = { k: 'current' }; }
        over.frame = { type, lo, hi };
      }
      this.expectOp(')'); node.over = over;
    }
    return node;
  }
  bound() {
    if (this.eatKw('UNBOUNDED')) { if (this.eatKw('PRECEDING')) return { k: 'unbounded', dir: -1 }; this.expectKw('FOLLOWING'); return { k: 'unbounded', dir: 1 }; }
    if (this.eatKw('CURRENT')) { this.expectKw('ROW'); return { k: 'current' }; }
    const n = Number(this.next().v); if (this.eatKw('PRECEDING')) return { k: 'n', n: -n }; this.expectKw('FOLLOWING'); return { k: 'n', n };
  }
}

/** @param {string} sql @param {number} [line] */
export function parseBatch(sql, line = 1) { return new Parser(sql, line).parseBatch(); }

/** SQL text of an expression, for plans and column names. @param {Node} e @returns {string} */
export function exprSql(e) {
  if (!e) return '';
  switch (e.k) {
    case 'lit': return e.v === null ? 'NULL' : typeof e.v === 'string' ? (e.t && e.t.k === 'nvarchar' ? "N'" : "'") + e.v.replace(/'/g, "''") + "'" : typeof e.v === 'object' ? e.v.hex : String(e.v);
    case 'col': return e.parts.map((p) => (/^[A-Za-z_]\w*$/.test(p) ? p : `[${p}]`)).join('.');
    case 'var': return e.name;
    case 'bin': return `(${exprSql(e.l)} ${e.op} ${exprSql(e.r)})`;
    case 'cmp': return `${exprSql(e.l)} ${e.op} ${exprSql(e.r)}`;
    case 'and': return `${exprSql(e.l)} AND ${exprSql(e.r)}`;
    case 'or': return `(${exprSql(e.l)} OR ${exprSql(e.r)})`;
    case 'not': return `NOT ${exprSql(e.e)}`;
    case 'neg': return `-${exprSql(e.e)}`;
    case 'isnull': return `${exprSql(e.e)} IS ${e.neg ? 'NOT ' : ''}NULL`;
    case 'in': return `${exprSql(e.e)} ${e.neg ? 'NOT ' : ''}IN (${e.list.map(exprSql).join(', ')})`;
    case 'insub': return `${exprSql(e.e)} ${e.neg ? 'NOT ' : ''}IN (subquery)`;
    case 'between': return `${exprSql(e.e)} ${e.neg ? 'NOT ' : ''}BETWEEN ${exprSql(e.lo)} AND ${exprSql(e.hi)}`;
    case 'like': return `${exprSql(e.e)} ${e.neg ? 'NOT ' : ''}LIKE ${exprSql(e.pat)}`;
    case 'exists': return 'EXISTS (subquery)';
    case 'sub': return '(subquery)';
    case 'case': return 'CASE ' + (e.operand ? exprSql(e.operand) + ' ' : '') + e.whens.map((w) => `WHEN ${exprSql(w.w)} THEN ${exprSql(w.t)}`).join(' ') + (e.els ? ` ELSE ${exprSql(e.els)}` : '') + ' END';
    case 'cast': return `CAST(${exprSql(e.e)} AS ${e.type.k})`;
    case 'convert': return `CONVERT(${e.type.k}, ${exprSql(e.e)})`;
    case 'fn': return `${e.name}(${e.star ? '*' : (e.distinct ? 'DISTINCT ' : '') + e.args.map(exprSql).join(', ')})`;
    case 'attz': return `${exprSql(e.e)} AT TIME ZONE ${exprSql(e.tz)}`;
    default: return e.k;
  }
}
