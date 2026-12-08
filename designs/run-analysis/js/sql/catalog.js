// @ts-check
import { SqlError, T, DT, mkType, parseDT, typeName } from './values.js';

/**
 * Catalog and diagnostic views, computed live from the engine's state, and the system procedures.
 * `db` is the Database (engine.js); everything here reads it and changes nothing.
 */
const TYPE_IDS = { uniqueidentifier: 36, nvarchar: 231, varchar: 167, bigint: 127, datetimeoffset: 43, binary: 173, int: 56, bit: 104, varbinary: 165, tinyint: 48, char: 175, datetime2: 42, date: 40, decimal: 106, float: 62, smallint: 52, nchar: 239, datetime: 61, time: 41, real: 59, numeric: 108 };
export const TYPE_NAMES = Object.fromEntries(Object.entries(TYPE_IDS).map(([k, v]) => [v, k]));
const S = T.nvarchar, I = T.int, B = T.bigint, D = { k: 'datetime', s: 3 }, BT = T.bit, DT2 = { k: 'datetime2', s: 7 };
const SPEC = { s: S, i: I, b: B, d: D, t: BT, d2: DT2 };
/** @param {string} spec @param {()=>any[][]} rows */
const V = (spec, rows) => ({ cols: spec.split(',').map((x) => { const [name, t] = x.split(':'); return { name, t: SPEC[t] || S, alias: null }; }), rows });
const maxLen = (c) => (c.t.len === 'max' ? -1 : typeof c.t.len === 'number' ? (c.t.k.startsWith('n') ? c.t.len * 2 : c.t.len) : c.t.k === 'bigint' || c.t.k === 'datetime2' ? 8 : c.t.k === 'int' ? 4 : c.t.k === 'bit' || c.t.k === 'tinyint' ? 1 : c.t.k === 'uniqueidentifier' || c.t.k === 'datetimeoffset' ? 16 : 8);
const dt = (s) => (s ? parseDT(s, 'datetime', 3) : null);
const ms = (s) => s;

/** @param {*} db @param {*} rt @returns {Map<string,{cols:any[],rows:()=>any[][]}>} */
export function virtualViews(db, rt) {
  const list = () => db.catalogList(rt.session);
  const tables = () => list().filter((o) => o.type === 'table');
  const schemaId = (n) => db.schemaId(n);
  const objRow = (o) => [o.name, o.id, schemaId(o.schema), o.type === 'table' ? 'U ' : o.type === 'procedure' ? 'P ' : o.type === 'scalar-function' ? 'FN' : 'V ', o.type === 'table' ? 'USER_TABLE' : o.type === 'procedure' ? 'SQL_STORED_PROCEDURE' : o.type === 'scalar-function' ? 'SQL_SCALAR_FUNCTION' : 'VIEW', dt(o.created), dt(o.modified), 0, 0];
  const OBJ = 'name:s,object_id:i,schema_id:i,type:s,type_desc:s,create_date:d,modify_date:d,parent_object_id:i,is_ms_shipped:t';
  const m = new Map();
  const add = (name, v) => m.set(name, v);
  add('sys.schemas', V('name:s,schema_id:i,principal_id:i', () => db.schemaNames().map((n) => [n, schemaId(n), 1])));
  add('sys.objects', V(OBJ, () => list().map(objRow)));
  add('sys.tables', V(OBJ + ',lob_data_space_id:i', () => tables().map((o) => [...objRow(o), 0])));
  add('sys.views', V(OBJ, () => []));
  add('sys.procedures', V(OBJ, () => list().filter((o) => o.type === 'procedure').map(objRow)));
  add('sys.columns', V('object_id:i,name:s,column_id:i,system_type_id:i,user_type_id:i,max_length:i,precision:i,scale:i,is_nullable:t,is_identity:t,is_computed:t', () => tables().flatMap((o) => o.cols.map((c, i) => [o.id, c.name, i + 1, TYPE_IDS[c.t.k] ?? 0, TYPE_IDS[c.t.k] ?? 0, maxLen(c), c.t.k === 'decimal' ? c.t.p : c.t.k === 'int' ? 10 : c.t.k === 'bigint' ? 19 : c.t.k === 'bit' ? 1 : 0, c.t.s ?? 0, c.nullable ? 1 : 0, c.identity ? 1 : 0, 0]))));
  add('sys.types', V('name:s,system_type_id:i,user_type_id:i,schema_id:i,max_length:i,precision:i,scale:i,is_user_defined:t', () => Object.entries(TYPE_IDS).map(([n, id]) => [n, id, id, 4, 8, 0, 0, 0])));
  const ixRows = () => tables().flatMap((o) => (o.indexes || []).map((ix, n) => ({ o, ix, id: ix.kind === 'CLUSTERED' ? 1 : 2 + n })));
  add('sys.indexes', V('object_id:i,name:s,index_id:i,type:i,type_desc:s,is_unique:t,is_primary_key:t', () => ixRows().map(({ o, ix, id }) => [o.id, ix.name, id, ix.kind === 'CLUSTERED' ? 1 : 2, ix.kind, ix.unique ? 1 : 0, ix.primary ? 1 : 0])));
  add('sys.index_columns', V('object_id:i,index_id:i,index_column_id:i,column_id:i,key_ordinal:i,is_descending_key:t,is_included_column:t', () => ixRows().flatMap(({ o, ix, id }) => ix.keys.map((k, n) => { const nm = String(k).replace(/\s+(ASC|DESC)$/i, ''); return [o.id, id, n + 1, o.cols.findIndex((c) => c.name.toLowerCase() === nm.toLowerCase()) + 1, n + 1, /\sDESC$/i.test(k) ? 1 : 0, 0]; }))));
  const fkRows = () => tables().flatMap((o) => (o.foreignKeys || []).map((f, n) => ({ o, f, id: o.id + 1 + n })));
  add('sys.foreign_keys', V('name:s,object_id:i,parent_object_id:i,referenced_object_id:i,delete_referential_action_desc:s', () => fkRows().map(({ o, f, id }) => [f.name, id, o.id, db.objectId(f.references, rt.session), f.onDelete])));
  add('sys.foreign_key_columns', V('constraint_object_id:i,constraint_column_id:i,parent_object_id:i,parent_column_id:i,referenced_object_id:i,referenced_column_id:i', () => fkRows().flatMap(({ o, f, id }) => f.columns.map((c, n) => { const ref = db.catalogList(rt.session).find((x) => x.id === db.objectId(f.references, rt.session)); return [id, n + 1, o.id, o.cols.findIndex((x) => x.name === c) + 1, ref ? ref.id : null, ref ? ref.cols.findIndex((x) => x.name === f.refColumns[n]) + 1 : null]; }))));
  add('sys.parameters', V('object_id:i,name:s,parameter_id:i,system_type_id:i,user_type_id:i,max_length:i,is_output:t', () => list().filter((o) => o.parameters).flatMap((o) => o.parameters.map((p, n) => [o.id, p.name, n + 1, TYPE_IDS[String(p.type).toLowerCase()] ?? 0, TYPE_IDS[String(p.type).toLowerCase()] ?? 0, -1, p.output ? 1 : 0]))));
  add('sys.partitions', V('object_id:i,index_id:i,partition_number:i,rows:b', () => tables().map((o) => [o.id, 1, 1, db.rowCount(o, rt.session)])));
  add('sys.sql_modules', V('object_id:i,definition:s,uses_ansi_nulls:t,uses_quoted_identifier:t', () => list().filter((o) => o.type === 'procedure' || o.type === 'scalar-function').map((o) => [o.id, db.procBody(o) ?? null, 1, 1])));
  add('sys.databases', V('name:s,database_id:i,compatibility_level:i,collation_name:s,is_read_committed_snapshot_on:t,snapshot_isolation_state_desc:s', () => [[db.name, 5, db.engine.compatibility ?? 170, db.engine.collation ?? 'SQL_Latin1_General_CP1_CI_AS', db.engine.readCommittedSnapshot ? 1 : 0, db.engine.snapshotIsolation ?? 'ON']]));
  add('sys.dm_exec_sessions', V('session_id:i,login_name:s,host_name:s,program_name:s,status:s,open_transaction_count:i,transaction_isolation_level:i,last_request_start_time:d2,login_time:d2', () => db.sessionRows()));
  add('sys.dm_exec_requests', V('session_id:i,request_id:i,status:s,command:s,wait_type:s,wait_time:i,wait_resource:s,blocking_session_id:i,start_time:d2,open_transaction_count:i,transaction_isolation_level:i,statement_text:s', () => db.requestRows(rt)));
  add('sys.dm_os_waiting_tasks', V('session_id:i,wait_duration_ms:i,wait_type:s,resource_description:s,blocking_session_id:i', () => db.waitingRows()));
  add('sys.dm_tran_locks', V('request_session_id:i,resource_type:s,resource_description:s,request_mode:s,request_status:s,resource_associated_entity_id:i', () => db.lockRows().map((l) => [l.spid, l.resource.startsWith('KEY') ? 'KEY' : 'OBJECT', l.resource.replace(/^[A-Z]+: /, ''), l.mode, l.status, l.entity])));
  add('sys.dm_tran_session_transactions', V('session_id:i,transaction_id:i,is_local:t', () => db.tranRows().map((t) => [t.spid, t.id, 1])));
  add('sys.dm_tran_active_transactions', V('transaction_id:i,name:s,transaction_begin_time:d2,transaction_type:i,transaction_state:i', () => db.tranRows().map((t) => [t.id, t.name, t.begin, 1, 2])));
  const info = (n) => `information_schema.${n}`;
  add(info('tables'), V('TABLE_CATALOG:s,TABLE_SCHEMA:s,TABLE_NAME:s,TABLE_TYPE:s', () => tables().map((o) => [db.name, o.schema, o.name, 'BASE TABLE'])));
  add(info('columns'), V('TABLE_CATALOG:s,TABLE_SCHEMA:s,TABLE_NAME:s,COLUMN_NAME:s,ORDINAL_POSITION:i,IS_NULLABLE:s,DATA_TYPE:s,CHARACTER_MAXIMUM_LENGTH:i,NUMERIC_PRECISION:i,NUMERIC_SCALE:i', () => tables().flatMap((o) => o.cols.map((c, i) => [db.name, o.schema, o.name, c.name, i + 1, c.nullable ? 'YES' : 'NO', c.t.k, c.t.len === undefined ? null : c.t.len === 'max' ? -1 : c.t.len, c.t.k === 'decimal' ? c.t.p : c.t.k === 'int' ? 10 : c.t.k === 'bigint' ? 19 : null, c.t.k === 'decimal' ? c.t.s : isIntLike(c.t) ? 0 : null]))));
  add(info('routines'), V('SPECIFIC_CATALOG:s,ROUTINE_SCHEMA:s,ROUTINE_NAME:s,ROUTINE_TYPE:s,ROUTINE_DEFINITION:s', () => list().filter((o) => o.type === 'procedure' || o.type === 'scalar-function').map((o) => [db.name, o.schema, o.name, o.type === 'procedure' ? 'PROCEDURE' : 'FUNCTION', db.procBody(o) ?? null])));
  add(info('parameters'), V('SPECIFIC_SCHEMA:s,SPECIFIC_NAME:s,ORDINAL_POSITION:i,PARAMETER_MODE:s,PARAMETER_NAME:s,DATA_TYPE:s', () => list().filter((o) => o.parameters).flatMap((o) => o.parameters.map((p, n) => [o.schema, o.name, n + 1, p.output ? 'INOUT' : 'IN', p.name, String(p.type)]))));
  return m;
}
const isIntLike = (t) => ['int', 'bigint', 'smallint', 'tinyint'].includes(t.k);

/** system procedures: return result sets as {columns:[{name,type}], rows} */
export function systemProc(db, name, args, rt) {
  const rs = (spec, rows) => { const v = V(spec, () => rows); return { columns: v.cols.map((c) => ({ name: c.name, type: typeName(c.t) })), rows, cols: v.cols }; };
  const target = (a) => { const t = db.findTable(String(a).replace(/[[\]]/g, '').split('.'), rt.session); if (!t) throw new SqlError(15009, `The object '${a}' does not exist in database '${db.name}' or is invalid for this operation.`); return t; };
  switch (name) {
    case 'sp_who2': case 'sp_who': return [rs('SPID:s,Status:s,Login:s,HostName:s,BlkBy:s,DBName:s,Command:s,CPUTime:i,DiskIO:i,LastBatch:s,ProgramName:s', db.whoRows(rt))];
    case 'sp_help': {
      const a = args[0]; if (a === null || a === undefined) return [rs('Name:s,Owner:s,Object_type:s', db.catalogList(rt.session).map((o) => [o.name, o.schema, o.type === 'table' ? 'user table' : o.type === 'procedure' ? 'stored procedure' : 'scalar function']))];
      const t = target(a); const o = db.catalogList(rt.session).find((x) => x.key === t.key) || t;
      const sets = [rs('Name:s,Owner:s,Type:s,Created_datetime:d', [[t.name, t.schema, 'user table', dt(o.created)]])];
      sets.push(rs('Column_name:s,Type:s,Computed:s,Length:i,Prec:s,Scale:s,Nullable:s,TrimTrailingBlanks:s,FixedLenNullInSource:s,Collation:s', t.cols.map((c) => [c.name, c.t.k, 'no', maxLen(c), c.t.k === 'int' ? '10   ' : c.t.k === 'bigint' ? '19   ' : '     ', c.t.k === 'decimal' ? String(c.t.s).padEnd(5) : '     ', c.nullable ? 'yes' : 'no', 'no', 'no', /char/.test(c.t.k) ? 'SQL_Latin1_General_CP1_CI_AS' : null])));
      const idc = t.cols.find((c) => c.identity);
      sets.push(rs('Identity:s,Seed:i,Increment:i,Not For Replication:i', idc ? [[idc.name, idc.seed ?? 1, idc.inc ?? 1, 0]] : [['No identity column defined.', null, null, null]]));
      sets.push(rs('index_name:s,index_description:s,index_keys:s', (t.indexes || []).map((ix) => [ix.name, `${ix.kind.toLowerCase()}${ix.unique ? ', unique' : ''}${ix.primary ? ', primary key' : ''} located on PRIMARY`, ix.keys.join(', ')])));
      if ((t.fks || []).length) sets.push(rs('constraint_type:s,constraint_name:s,delete_action:s,constraint_keys:s', t.fks.map((f) => ['FOREIGN KEY', f.name, f.onDelete === 'NO_ACTION' ? 'No Action' : f.onDelete, `${f.columns.join(', ')} -> ${f.references} (${f.refColumns.join(', ')})`])));
      return sets;
    }
    case 'sp_helptext': {
      const o = db.findObject(String(args[0]).replace(/[[\]]/g, ''), rt.session);
      if (!o) throw new SqlError(15009, `The object '${args[0]}' does not exist in database '${db.name}' or is invalid for this operation.`);
      const body = db.procBody(o);
      if (body == null) throw new SqlError(50000, `The definition of object '${o.schema}.${o.name}' is not available in this design: it is kept by its digest (sha256 ${o.definition ? o.definition.sha256 : 'unknown'}).`);
      return [rs('Text:s', body.split(/\r?\n/).map((l) => [l + '\n']))];
    }
    case 'sp_columns': {
      const t = target(args[0]);
      return [rs('TABLE_QUALIFIER:s,TABLE_OWNER:s,TABLE_NAME:s,COLUMN_NAME:s,DATA_TYPE:i,TYPE_NAME:s,PRECISION:i,LENGTH:i,SCALE:i,RADIX:i,NULLABLE:i,REMARKS:s,COLUMN_DEF:s,ORDINAL_POSITION:i,IS_NULLABLE:s', t.cols.map((c, i) => [db.name, t.schema, t.name, c.name, TYPE_IDS[c.t.k] ?? 0, c.t.k + (c.identity ? ' identity' : ''), c.t.len === 'max' ? 2147483647 : c.t.len ?? (c.t.k === 'int' ? 10 : 0), maxLen(c), c.t.s ?? 0, 10, c.nullable ? 1 : 0, null, null, i + 1, c.nullable ? 'YES' : 'NO']))];
    }
    case 'sp_lock': return [rs('spid:i,dbid:i,ObjId:i,IndId:i,Type:s,Resource:s,Mode:s,Status:s', db.lockRows().map((l) => [l.spid, 5, 0, 0, l.resource.startsWith('KEY') ? 'KEY' : 'TAB', l.resource.replace(/^[A-Z]+: /, ''), l.mode, l.status]))];
    default: return null;
  }
}
export const SYSTEM_PROCS = new Set(['sp_who2', 'sp_who', 'sp_help', 'sp_helptext', 'sp_columns', 'sp_lock']);
export { mkType, DT, ms };
