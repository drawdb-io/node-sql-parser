import { alterArgsToSQL } from './alter'
import { columnRefToSQL } from './column'
import { hasVal, identifierToSql, literalToSQL, toUpper } from './util'

function commentOptionToSQL(stmt) {
  const { name, type } = stmt
  const fullName = name && name.table && [identifierToSql(name.db), identifierToSql(name.table)].filter(hasVal).join('.')
  switch (type) {
    case 'table':
    case 'view':
    case 'materialized view':
      const fullTableName = [identifierToSql(name.db), identifierToSql(name.table)].filter(hasVal).join('.')
      return `${toUpper(type)} ${fullTableName}`
    case 'column':
      return `COLUMN ${columnRefToSQL(name)}`
    case 'constraint':
    case 'trigger':
    case 'policy':
    case 'rule':
      return [toUpper(type), identifierToSql(name), 'ON', stmt.on_domain && 'DOMAIN', [identifierToSql(stmt.on.db), identifierToSql(stmt.on.table)].filter(hasVal).join('.')].filter(hasVal).join(' ')
    case 'function':
    case 'procedure':
    case 'aggregate':
    case 'routine':
      return [toUpper(type), ' ', fullName, stmt.args && `(${stmt.args.map(alterArgsToSQL).join(', ')})`].filter(hasVal).join('')
    default:
      if (fullName) return `${toUpper(type)} ${fullName}`
      return `${toUpper(type)} ${literalToSQL(name)}`
  }
}

function commentIsExprToSQL(stmt) {
  const { keyword, expr } = stmt
  return [toUpper(keyword), literalToSQL(expr)].filter(hasVal).join(' ')
}

function commentOnToSQL(stmt) {
  const { expr, keyword, target, type } = stmt
  const result = [
    toUpper(type),
    toUpper(keyword),
    commentOptionToSQL(target),
    commentIsExprToSQL(expr),
  ]
  return result.filter(hasVal).join(' ')
}

export {
  commentOnToSQL,
}
