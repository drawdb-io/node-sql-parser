import {
  commonOptionConnector,
  identifierToSql,
  literalToSQL,
  getParserOpt,
  hasVal,
  toUpper,
} from './util'
import { indexTypeAndOptionToSQL } from './index-definition'
import { columnReferenceDefinitionToSQL } from './column'

function constraintDefinitionToSQL(constraintDefinition) {
  if (!constraintDefinition) return
  const {
    constraint,
    constraint_type: constraintType,
    deferrable,
    enforced,
    index,
    keyword,
    reference_definition: referenceDefinition,
    for: forColumn,
    no_inherit: noInherit,
    using_index: usingIndex,
    using_index_tablespace: usingIndexTablespace,
    with_values: withValues,
    not_for_replication: notForReplication,
    on_conflict: onConflict,
  } = constraintDefinition
  const constraintSQL = []
  const { database } = getParserOpt()
  constraintSQL.push(toUpper(keyword))
  constraintSQL.push(identifierToSql(constraint))
  let constraintTypeStr = toUpper(constraintType)
  if (database.toLowerCase() === 'sqlite' && constraintTypeStr === 'UNIQUE KEY') constraintTypeStr = 'UNIQUE'
  constraintSQL.push(constraintTypeStr)
  constraintSQL.push(database.toLowerCase() !== 'sqlite' && identifierToSql(index))
  constraintSQL.push(commonOptionConnector('USING INDEX', identifierToSql, usingIndex))
  constraintSQL.push(...indexTypeAndOptionToSQL(constraintDefinition))
  constraintSQL.push(toUpper(onConflict))
  constraintSQL.push(commonOptionConnector('USING INDEX TABLESPACE', identifierToSql, usingIndexTablespace))
  constraintSQL.push(toUpper(noInherit))
  constraintSQL.push(...columnReferenceDefinitionToSQL(referenceDefinition))
  constraintSQL.push(toUpper(notForReplication))
  constraintSQL.push(toUpper(enforced))
  constraintSQL.push(toUpper(deferrable))
  constraintSQL.push(commonOptionConnector('FOR', identifierToSql, forColumn))
  constraintSQL.push(literalToSQL(withValues))
  return constraintSQL.filter(hasVal).join(' ')
}

export {
  constraintDefinitionToSQL,
}
