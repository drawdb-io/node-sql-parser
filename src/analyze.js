import { exprToSQL } from './expr'
import { tableToSQL } from './tables'
import { hasVal, identifierToSql, literalToSQL, toUpper } from './util'

function analyzeToSQL(stmt) {
  const { type, table } = stmt
  const action = toUpper(type)
  const tableName = table && tableToSQL(table)
  return [action, tableName].filter(hasVal).join(' ')
}

function attachToSQL(stmt) {
  const { type, database, expr, as, schema } = stmt
  return [toUpper(type), toUpper(database), exprToSQL(expr), toUpper(as), identifierToSql(schema)].filter(hasVal).join(' ')
}

function pragmaToSQL(stmt) {
  const { schema, name, value, operator, parentheses } = stmt
  const target = [schema && identifierToSql(schema), name].filter(hasVal).join('.')
  if (!value) return `PRAGMA ${target}`
  const val = literalToSQL(value)
  return parentheses ? `PRAGMA ${target}(${val})` : `PRAGMA ${target} ${operator} ${val}`
}

export {
  attachToSQL,
  pragmaToSQL,
  analyzeToSQL,
}
