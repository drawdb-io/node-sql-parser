import { columnDataType, columnDefinitionToSQL, columnRefToSQL, columnsToSQL } from './column'
import { grantAndRevokeToSQL, grantUserOrRoleToSQL } from './command'
import { createDefinitionToSQL, forValuesToSQL, publicationTargetToSQL } from './create'
import { indexTypeAndOptionToSQL } from './index-definition'
import { tablesToSQL, tableToSQL, tableWithOptionToSQL } from './tables'
import { exprToSQL } from './expr'
import { selectToSQL } from './select'
import { hasVal, toUpper, identifierToSql, literalToSQL } from './util'

function alterExprPartition(action, expr) {
  switch (action) {
    case 'add':
      const sql = expr.map(({ name, value }) => ['PARTITION', literalToSQL(name), 'VALUES', toUpper(value.type), `(${literalToSQL(value.expr)})`].join(' ')).join(', ')
      return `(${sql})`
    default:
      return columnsToSQL(expr)
  }
}
function alterExprToSQL(expr) {
  if (!expr) return ''
  const {
    action,
    check_option: checkOption,
    continued,
    create_definitions: createDefinition,
    if_not_exists: ifNotExists, keyword,
    if_exists: ifExists,
    old_column: oldColumn,
    prefix,
    resource,
    symbol,
    suffix,
  } = expr
  let name = ''
  let dataType = []
  switch (resource) {
    case 'column':
      dataType = [columnDefinitionToSQL(expr)]
      break
    case 'index':
      dataType = indexTypeAndOptionToSQL(expr)
      name = expr[resource]
      break
    case 'table':
    case 'schema':
      name = identifierToSql(expr[resource])
      break
    case 'aggregate':
    case 'function':
    case 'domain':
    case 'type':
      name = identifierToSql(expr[resource])
      break
    case 'algorithm':
    case 'lock':
    case 'table-option':
      name = [symbol, toUpper(expr[resource])].filter(hasVal).join(' ')
      break
    case 'constraint':
      name = identifierToSql(expr[resource])
      dataType = [createDefinitionToSQL(createDefinition)]
      break
    case 'partition':
      dataType = [alterExprPartition(action, expr.partitions)]
      break
    case 'period':
      dataType = [createDefinitionToSQL(createDefinition)]
      break
    case 'table_with_options':
      dataType = [`(${expr.options.map(tableWithOptionToSQL).join(', ')})`]
      break
    case 'key':
      name = identifierToSql(expr[resource])
      break
    case 'enum_value':
      name = literalToSQL(expr.value)
      if (expr.position) dataType = [toUpper(expr.position.keyword), literalToSQL(expr.position.value)]
      break
    case 'object':
      if (expr.object) name = typeof expr.object === 'string' ? identifierToSql(expr.object) : tableToSQL(expr.object)
      if (expr.options) dataType = [`(${expr.options.map(opt => [opt.keyword, opt.symbol, exprToSQL(opt.value)].filter(hasVal).join(' ')).join(', ')})`]
      break
    case 'partition_table':
      name = tableToSQL(expr.table)
      if (expr.for_values) dataType = [forValuesToSQL(expr.for_values)]
      break
    default:
      name = [symbol, expr[resource]].filter(val => val !== null).join(' ')
      break
  }
  const alterArray = [
    toUpper(checkOption),
    !continued && toUpper(action),
    toUpper(keyword),
    toUpper(ifNotExists),
    toUpper(ifExists),
    oldColumn && columnRefToSQL(oldColumn),
    toUpper(prefix),
    name && name.trim(),
    dataType.filter(hasVal).join(' '),
  ]
  if (suffix) {
    alterArray.push(toUpper(suffix.keyword), suffix.expr && columnRefToSQL(suffix.expr))
  }
  return alterArray.filter(hasVal).join(' ')
}

function alterTableToSQL(stmt) {
  const { type, table, if_exists, prefix, expr = [] } = stmt
  const action = toUpper(type)
  const tableName = tablesToSQL(table)
  const exprList = expr.map(exprToSQL)
  const result = [action, 'TABLE', toUpper(if_exists), literalToSQL(prefix), tableName, exprList.join(', ')]
  return result.filter(hasVal).join(' ')
}

function alterViewToSQL(stmt) {
  const { type, columns, attributes, select, view, with: withExpr } = stmt
  const action = toUpper(type)
  const viewName = tableToSQL(view)
  const result = [action, 'VIEW', viewName]
  if (columns) result.push(`(${columns.map(columnRefToSQL).join(', ')})`)
  if (attributes) result.push(`WITH ${attributes.map(toUpper).join(', ')}`)
  result.push('AS', selectToSQL(select))
  if (withExpr) result.push(toUpper(withExpr))
  return result.filter(hasVal).join(' ')
}
function alterArgsToSQL(arg) {
  const defaultSQL = arg.default && [toUpper(arg.default.keyword), exprToSQL(arg.default.value)].join(' ')
  return [toUpper(arg.mode), arg.name, columnDataType(arg.type), defaultSQL].filter(hasVal).join(' ')
}

function alterSchemaToSQL(stmt) {
  const { expr, keyword, schema, type } = stmt
  const result = [toUpper(type), toUpper(keyword), identifierToSql(schema), alterExprToSQL(expr)]
  return result.filter(hasVal).join(' ')
}

function alterDomainTypeToSQL(stmt) {
  const { expr, keyword, name, type, if_exists: ifExists } = stmt
  const result = [
    toUpper(type),
    toUpper(keyword),
    toUpper(ifExists),
    [identifierToSql(name.schema), identifierToSql(name.name)].filter(hasVal).join('.'),
    alterExprToSQL(expr),
  ]
  return result.filter(hasVal).join(' ')
}

function alterFunctionToSQL(stmt) {
  const { args, expr, keyword, name, type } = stmt
  const result = [
    toUpper(type),
    toUpper(keyword),
    [
      [identifierToSql(name.schema), identifierToSql(name.name)].filter(hasVal).join('.'),
      args && `(${args.expr ? args.expr.map(alterArgsToSQL).join(', ') : ''})`,
    ].filter(hasVal).join(''),
    alterExprToSQL(expr),
  ]
  return result.filter(hasVal).join(' ')
}

function alterAggregateToSQL(stmt) {
  const { args, expr, keyword, name, type } = stmt
  const { expr: argsExpr, orderby } = args
  const result = [
    toUpper(type),
    toUpper(keyword),
    [
      [identifierToSql(name.schema), identifierToSql(name.name)].filter(hasVal).join('.'),
      `(${argsExpr.map(alterArgsToSQL).join(', ')}${orderby ? [' ORDER', 'BY', orderby.map(alterArgsToSQL).join(', ')].join(' ') : ''})`,
    ].filter(hasVal).join(''),
    alterExprToSQL(expr),
  ]
  return result.filter(hasVal).join(' ')
}

function alterSequenceToSQL(stmt) {
  const { type, keyword, sequence, if_exists, expr = [] } = stmt
  const action = toUpper(type)
  const sequenceName = tablesToSQL(sequence)
  const exprList = expr.map(createDefinitionToSQL)
  const result = [action, toUpper(keyword), toUpper(if_exists), sequenceName, exprList.join(', ')]
  return result.filter(hasVal).join(' ')
}

function alterDefaultPrivilegesToSQL(stmt) {
  const { type, keyword, for: forRole, in_schema: inSchema, expr } = stmt
  const result = [toUpper(type), toUpper(keyword)]
  if (forRole) result.push(toUpper(forRole.keyword), forRole.value.map(grantUserOrRoleToSQL).join(', '))
  if (inSchema) result.push('IN SCHEMA', inSchema.map(name => identifierToSql(name)).join(', '))
  result.push(grantAndRevokeToSQL(expr))
  return result.filter(hasVal).join(' ')
}

function alterPublicationToSQL(stmt) {
  const { type, keyword, name, expr } = stmt
  const action = expr.target ? [toUpper(expr.action), publicationTargetToSQL(expr.target)].join(' ') : alterExprToSQL(expr)
  return [toUpper(type), toUpper(keyword), identifierToSql(name), action].filter(hasVal).join(' ')
}

function alterToSQL(stmt) {
  const { keyword = 'table' } = stmt
  switch (keyword) {
    case 'publication':
      return alterPublicationToSQL(stmt)
    case 'default privileges':
      return alterDefaultPrivilegesToSQL(stmt)
    case 'aggregate':
      return alterAggregateToSQL(stmt)
    case 'table':
      return alterTableToSQL(stmt)
    case 'schema':
      return alterSchemaToSQL(stmt)
    case 'sequence':
      return alterSequenceToSQL(stmt)
    case 'domain':
    case 'type':
    case 'index':
      return alterDomainTypeToSQL(stmt)
    case 'function':
      return alterFunctionToSQL(stmt)
    case 'view':
      return alterViewToSQL(stmt)
  }
}

export {
  alterArgsToSQL,
  alterToSQL,
  alterExprToSQL,
}
