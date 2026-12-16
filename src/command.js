import { alterArgsToSQL } from './alter'
import { columnDataType, columnRefToSQL } from './column'
import { createDefinitionToSQL } from './create'
import { getParserOpt, identifierToSql, hasVal, toUpper, literalToSQL } from './util'
import { exprToSQL } from './expr'
import { tablesToSQL, tableToSQL } from './tables'
import astToSQL from './sql'
import { multipleToSQL } from './union'

function utilityToSQL(stmt) {
  return stmt.statement
}

function blockToSQL(stmt) {
  const { body, keyword } = stmt
  const statements = body.map(bodyStmt => `${astToSQL(bodyStmt)};`).join(' ')
  return ['BEGIN', toUpper(keyword), statements, 'END', toUpper(keyword)].filter(hasVal).join(' ')
}

function callToSQL(stmt) {
  const type = 'CALL'
  const storeProcessCall = exprToSQL(stmt.expr)
  return `${type} ${storeProcessCall}`
}

function dropObjectNameToSQL(objectName) {
  const fullName = [identifierToSql(objectName.db), identifierToSql(objectName.table)].filter(hasVal).join('.')
  return objectName.args ? `${fullName}(${objectName.args.map(alterArgsToSQL).join(', ')})` : fullName
}

const dropObjectKinds = new Set(['sequence', 'extension', 'domain', 'materialized view', 'function', 'routine', 'aggregate', 'collation', 'publication', 'event trigger', 'foreign table', 'server', 'role', 'user', 'group'])

function commonCmdToSQL(stmt) {
  const { type, keyword, name, prefix, suffix } = stmt
  const clauses = [toUpper(type), toUpper(keyword), toUpper(prefix)]
  const isPostgres = getParserOpt().database.toLowerCase() === 'postgresql'
  if (type === 'drop' && isPostgres && dropObjectKinds.has(keyword)) {
    clauses.push(name.map(dropObjectNameToSQL).join(', '), stmt.options && stmt.options.map(exprToSQL).filter(hasVal).join(' '))
    return clauses.filter(hasVal).join(' ')
  }
  switch (keyword) {
    case 'table':
      clauses.push(tablesToSQL(name), stmt.options && stmt.options.map(exprToSQL).filter(hasVal).join(' '))
      break
    case 'trigger':
    case 'policy':
    case 'rule':
      clauses.push([name[0].schema ? `${identifierToSql(name[0].schema)}.` : '', identifierToSql(name[0].trigger)].filter(hasVal).join(''))
      if (stmt.table) clauses.push('ON', tableToSQL(stmt.table))
      clauses.push(stmt.options && stmt.options.map(exprToSQL).filter(hasVal).join(' '))
      break
    case 'database':
    case 'schema':
    case 'procedure':
      if (Array.isArray(name)) {
        clauses.push(isPostgres ? name.map(dropObjectNameToSQL).join(', ') : tablesToSQL(name))
      } else {
        clauses.push(identifierToSql(name))
      }
      clauses.push(stmt.options && stmt.options.map(exprToSQL).filter(hasVal).join(' '))
      break
    case 'event':
      clauses.push(identifierToSql(name))
      break
    case 'function':
      clauses.push(typeof name === 'string' ? identifierToSql(name) : tablesToSQL(name))
      break
    case 'sequence':
    case 'synonym':
      clauses.push(tablesToSQL(name))
      break
    case 'view':
      clauses.push(tablesToSQL(name), stmt.options && stmt.options.map(exprToSQL).filter(hasVal).join(' '))
      break
    case 'index':
      clauses.push(columnRefToSQL(name), ...stmt.table ? ['ON', tableToSQL(stmt.table)] : [], stmt.options && stmt.options.map(exprToSQL).filter(hasVal).join(' '))
      break
    case 'type':
      clauses.push(name.map(columnRefToSQL).join(', '), stmt.options && stmt.options.map(exprToSQL).filter(hasVal).join(' '))
      break
    default:
      break
  }
  if (suffix) clauses.push(suffix.map(exprToSQL).filter(hasVal).join(' '))
  return clauses.filter(hasVal).join(' ')
}

function descToSQL(stmt) {
  const { type, table } = stmt
  const action = toUpper(type)
  const tableName = typeof table === 'string' ? identifierToSql(table) : tableToSQL(table)
  return `${action} ${tableName}`
}

function executeToSQL(stmt) {
  const { type, name, args } = stmt
  const sql = [toUpper(type)]
  const nameWithArgs = [name]
  if (args) nameWithArgs.push(`(${exprToSQL(args).join(', ')})`)
  sql.push(nameWithArgs.join(''))
  return sql.filter(hasVal).join(' ')
}

function forLoopToSQL(stmt) {
  const { type, label, target, query, stmts } = stmt
  const sql = [label, toUpper(type), target, 'IN', multipleToSQL([query]), 'LOOP', multipleToSQL(stmts), 'END LOOP', label]
  return sql.filter(hasVal).join(' ')
}

function raiseToSQL(stmt) {
  const { type, level, raise, using } = stmt
  const sql = [toUpper(type), toUpper(level)]
  if (raise) sql.push([literalToSQL(raise.keyword), raise.type === 'format' && raise.expr.length > 0 && ','].filter(hasVal).join(''), raise.expr.map(exprInfo => exprToSQL(exprInfo)).join(', '))
  if (using) sql.push(toUpper(using.type), toUpper(using.option), using.symbol, using.expr.map(exprInfo => exprToSQL(exprInfo)).join(', '))
  return sql.filter(hasVal).join(' ')
}

function renameToSQL(stmt) {
  const { type, table } = stmt
  const clauses = []
  const prefix = `${type && type.toUpperCase()} TABLE`
  if (table) {
    for (const tables of table) {
      const renameInfo = tables.map(tableToSQL)
      clauses.push(renameInfo.join(' TO '))
    }
  }
  return `${prefix} ${clauses.join(', ')}`
}

function useToSQL(stmt) {
  const { type, db } = stmt
  const action = toUpper(type)
  const database = identifierToSql(db)
  return `${action} ${database}`
}

function setVarToSQL(stmt) {
  const { type, expr, keyword } = stmt
  const action = toUpper(type)
  const setItems = expr.map(exprToSQL).join(', ')
  return [action, toUpper(keyword), setItems].filter(hasVal).join(' ')
}

function pgLock(stmt) {
  const { lock_mode: lockMode, nowait } = stmt
  const lockInfo = []
  if (lockMode) {
    const { mode } = lockMode
    lockInfo.push(mode.toUpperCase())
  }
  if (nowait) lockInfo.push(nowait.toUpperCase())
  return lockInfo
}

function lockUnlockToSQL(stmt) {
  const { type, keyword, tables } = stmt
  const result = [type.toUpperCase(), toUpper(keyword)]
  if (type.toUpperCase() === 'UNLOCK') return result.join(' ')
  const tableStmt = []
  for (const tableInfo of tables) {
    const { table, lock_type: lockType } = tableInfo
    const tableInfoTemp = [tableToSQL(table)]
    if (lockType) {
      const lockKeyList = ['prefix', 'type', 'suffix']
      tableInfoTemp.push(lockKeyList.map(key => toUpper(lockType[key])).filter(hasVal).join(' '))
    }
    tableStmt.push(tableInfoTemp.join(' '))
  }
  result.push(tableStmt.join(', '), ...pgLock(stmt))
  return result.filter(hasVal).join(' ')
}

function deallocateToSQL(stmt) {
  const { type, keyword, expr } = stmt
  return [toUpper(type), toUpper(keyword), exprToSQL(expr)].filter(hasVal).join(' ')
}

function declareToSQL(stmt) {
  const { type, declare, symbol } = stmt
  const result = [toUpper(type)]
  const info = declare.map(dec => {
    const { at, name, as, constant, datatype, not_null, prefix, definition, definition_type, keyword } = dec
    const declareInfo = [[at, typeof name === 'string' ? name : tableToSQL(name)].filter(hasVal).join(''), toUpper(as), toUpper(constant)]
    switch (keyword) {
      case 'variable':
        declareInfo.push(columnDataType(datatype), exprToSQL(dec.collate), toUpper(not_null))
        if (definition) declareInfo.push(toUpper(definition.keyword), exprToSQL(definition.value))
        break
      case 'cursor':
        declareInfo.push(toUpper(prefix))
        break
      case 'table':
        declareInfo.push(toUpper(prefix), `(${definition.map(createDefinitionToSQL).join(', ')})`)
        break
      case 'global temporary table':
        declareInfo.unshift(toUpper(prefix))
        if (definition_type === 'subquery') {
          declareInfo.push(`(${astToSQL(definition)})`)
        } else if (definition_type === 'columns') {
          declareInfo.push(`(${definition.map(createDefinitionToSQL).join(', ')})`)
        }
        // Add DB2-specific options
        if (dec.definition_only) declareInfo.push(toUpper(dec.definition_only))
        if (dec.with_data) declareInfo.push('WITH', toUpper(dec.with_data))
        if (dec.with_replace) declareInfo.push('WITH', toUpper(dec.with_replace))
        if (dec.on_commit) declareInfo.push('ON COMMIT', toUpper(dec.on_commit))
        if (dec.on_rollback) declareInfo.push('ON ROLLBACK', toUpper(dec.on_rollback))
        if (dec.not_logged) declareInfo.push(toUpper(dec.not_logged))
        if (dec.in_tablespace) declareInfo.push('IN', dec.in_tablespace)
        break
      default:
        break
    }
    return declareInfo.filter(hasVal).join(' ')
  }).join(`${symbol || ''} `)
  result.push(info)
  return result.join(' ')
}

function doToSQL(stmt) {
  const { type, language, body } = stmt
  const result = [toUpper(type)]

  // Build body: symbol + DECLARE? + BEGIN? + statements + END? + symbol
  const bodyParts = typeof body.raw === 'string' ? [`${body.symbol}${body.raw}${body.symbol}`] : [
    body.symbol,
    body.declare && declareToSQL(body.declare),
    toUpper(body.begin),
    multipleToSQL(body.expr),
    toUpper(body.end),
    body.symbol,
  ]
  result.push(bodyParts.filter(hasVal).join(' '))

  // Language clause (normalized to after body)
  if (language) {
    result.push(toUpper(language.prefix), language.value)
  }

  return result.filter(hasVal).join(' ')
}

function ifToSQL(stmt) {
  const {
    boolean_expr: boolExpr,
    else_expr: elseExpr,
    elseif_expr: elseifExpr,
    if_expr: ifExpr,
    prefix,
    go,
    semicolons,
    suffix,
    type,
  } = stmt
  const result = [toUpper(type), exprToSQL(boolExpr), literalToSQL(prefix), `${astToSQL(ifExpr.ast || ifExpr)}${semicolons[0]}`, toUpper(go)]
  if (elseifExpr) {
    result.push(
      elseifExpr.map(
        elseif => [toUpper(elseif.type), exprToSQL(elseif.boolean_expr), 'THEN', astToSQL(elseif.then.ast || elseif.then), elseif.semicolon].filter(hasVal).join(' '),
      ).join(' '),
    )
  }
  if (elseExpr) result.push('ELSE', `${astToSQL(elseExpr.ast || elseExpr)}${semicolons[1]}`)
  result.push(literalToSQL(suffix))
  return result.filter(hasVal).join(' ')
}

function copyToSQL(stmt) {
  const { type, table, columns, direction, source, options, data: rows } = stmt
  const sql = [toUpper(type), tableToSQL(table)]
  if (columns) sql.push(`(${columns.map(columnRefToSQL).join(', ')})`)
  sql.push(toUpper(direction))
  if (source.type === 'origin') sql.push(toUpper(source.value))
  else if (source.type === 'program') sql.push('PROGRAM', literalToSQL(source.value))
  else sql.push(literalToSQL(source))
  if (options) {
    const optionsSQL = options.value.map(option => {
      const { keyword, value } = option
      if (!value) return toUpper(keyword)
      if (value.type === 'columns') return `${toUpper(keyword)} (${value.value.map(columnRefToSQL).join(', ')})`
      return [toUpper(keyword), typeof value === 'string' ? toUpper(value) : literalToSQL(value)].join(' ')
    })
    sql.push(options.parentheses ? `WITH (${optionsSQL.join(', ')})` : optionsSQL.join(' '))
  }
  const result = sql.filter(hasVal).join(' ')
  return typeof rows === 'string' ? `${result};\n${rows}\\.` : result
}

function refreshToSQL(stmt) {
  const { type, keyword, concurrently, table, with_data: withData } = stmt
  return [toUpper(type), toUpper(keyword), toUpper(concurrently), tableToSQL(table), toUpper(withData)].filter(hasVal).join(' ')
}

function grantUserOrRoleToSQL(stmt) {
  const { name, host } = stmt
  const result = [literalToSQL(name)]
  if (host) result.push('@', literalToSQL(host))
  return result.join('')
}

function grantAndRevokeToSQL(stmt) {
  const { type, grant_option_for, keyword, objects, on, to_from, user_or_roles, with: withOpt } = stmt
  const result = [toUpper(type), literalToSQL(grant_option_for)]
  const objStr = objects.map(obj => {
    const { priv, columns } = obj
    const privSQL = [exprToSQL(priv)]
    if (columns) privSQL.push(`(${columns.map(columnRefToSQL).join(', ')})`)
    return privSQL.join(' ')
  }).join(', ')
  result.push(objStr)
  if (on) {
    result.push('ON')
    switch (keyword) {
      case 'priv':
        result.push(
          literalToSQL(on.object_type),
          on.priv_level.map(privLevel => [
            [identifierToSql(privLevel.prefix), identifierToSql(privLevel.name)].filter(hasVal).join('.'),
            privLevel.args && `(${privLevel.args.map(alterArgsToSQL).join(', ')})`,
          ].filter(hasVal).join('')).join(', '),
        )
        break
      case 'proxy':
        result.push(grantUserOrRoleToSQL(on))
        break
    }
  }
  result.push(toUpper(to_from), user_or_roles.map(grantUserOrRoleToSQL).join(', '))
  result.push(literalToSQL(withOpt))
  if (stmt.granted_by) result.push('GRANTED BY', grantUserOrRoleToSQL(stmt.granted_by))
  result.push(toUpper(stmt.suffix))
  return result.filter(hasVal).join(' ')
}

export {
  blockToSQL,
  utilityToSQL,
  copyToSQL,
  refreshToSQL,
  callToSQL,
  commonCmdToSQL,
  deallocateToSQL,
  declareToSQL,
  descToSQL,
  doToSQL,
  executeToSQL,
  forLoopToSQL,
  grantAndRevokeToSQL,
  grantUserOrRoleToSQL,
  ifToSQL,
  raiseToSQL,
  renameToSQL,
  useToSQL,
  setVarToSQL,
  lockUnlockToSQL,
}
