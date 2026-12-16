data_type
  = t:data_type_core p:(&{ return !t.parentheses } __ LPAREN __ [0-9]+ __ (COMMA __ [0-9]+)? __ RPAREN)? {
    if (!p) return t
    const result = { ...t, length: parseInt(p[4].join(''), 10), parentheses: true }
    if (p[6]) result.scale = parseInt(p[6][2].join(''), 10)
    if (genericDataTypes.has(t)) genericDataTypes.add(result)
    return result
  }

generic_data_type_stop
  = ('NOT'i / 'NULL'i / 'DEFAULT'i / 'PRIMARY'i / 'UNIQUE'i / 'CHECK'i / 'REFERENCES'i / 'CONSTRAINT'i / 'GENERATED'i / 'COLLATE'i / 'COMMENT'i / 'AUTO_INCREMENT'i / 'AUTOINCREMENT'i / 'IDENTITY'i / 'ON'i / 'AS'i / 'KEY'i / 'CHARACTER'i / 'CHARSET'i / 'UNSIGNED'i / 'SIGNED'i / 'ZEROFILL'i / 'STORAGE'i / 'COLUMN_FORMAT'i / 'VISIBLE'i / 'INVISIBLE'i / 'ARRAY'i / 'WITH'i / 'WITHOUT'i / 'ROWGUIDCOL'i / 'SPARSE'i / 'FILESTREAM'i / 'MASKED'i / 'CLUSTERED'i / 'NONCLUSTERED'i) !ident_part

generic_data_type_word
  = !generic_data_type_stop n:ident_name !{ return reservedMap[n.toUpperCase()] === true } { return n }

generic_data_type
  = s:(generic_data_type_word __ DOT __)? n:generic_data_type_word !(__ LPAREN !(__ [0-9])) !(__ 'USING'i !ident_part) {
    const result = s ? { schema: s[0], dataType: n } : { dataType: n }
    genericDataTypes.add(result)
    return result
  }
