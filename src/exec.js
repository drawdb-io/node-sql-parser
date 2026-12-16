import { exprToSQL } from './expr'
import { tableToSQL } from './tables'
import { hasVal, toUpper } from './util'

function execVariablesToSQL(stmt) {
  const { name, output, value } = stmt
  const result = name ? [`@${name}`, '=', exprToSQL(value)] : [exprToSQL(value)]
  result.push(toUpper(output))
  return result.filter(hasVal).join(' ')
}

function execToSQL(stmt) {
  const { expr, keyword, module, parameters } = stmt
  const result = [
    toUpper(keyword),
    expr && `(${exprToSQL(expr)})`,
    module && tableToSQL(module),
    (parameters || []).map(execVariablesToSQL).filter(hasVal).join(', '),
  ]
  return result.filter(hasVal).join(' ')
}

export {
  execToSQL,
}
