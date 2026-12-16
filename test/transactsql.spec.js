const { expect } = require('chai')
const { tableHintToSQL } = require('../src/tables')
const Parser = require('../src/parser').default

describe('transactsql', () => {
  const parser = new Parser();
  const tsqlOpt = { database: 'transactsql' }

  function getParsedSql(sql, opt = tsqlOpt) {
    const ast = parser.astify(sql, opt);
    return parser.sqlify(ast, opt);
  }

  it('should support select top n', () => {
    let sql = 'select top 3 * from tableA'
    expect(getParsedSql(sql)).to.equal('SELECT TOP 3 * FROM [tableA]')
    sql = `SELECT DISTINCT TOP 2 FirstName, LastName FROM Students WHERE GraduationYear = 2003 ORDER BY GradePointAverage DESC;`
    expect(getParsedSql(sql)).to.equal('SELECT DISTINCT TOP 2 [FirstName], [LastName] FROM [Students] WHERE [GraduationYear] = 2003 ORDER BY [GradePointAverage] DESC')
  })

  it('should support select top n percent', () => {
    let sql = 'select top 3 percent * from tableA'
    expect(getParsedSql(sql)).to.equal('SELECT TOP 3 PERCENT * FROM [tableA]')
    sql = 'SELECT TOP (10) PERCENT * FROM myTable'
    expect(getParsedSql(sql)).to.equal('SELECT TOP (10) PERCENT * FROM [myTable]')
    sql = 'SELECT TOP 10 * FROM myTable;'
    expect(getParsedSql(sql)).to.equal('SELECT TOP 10 * FROM [myTable]')
  })

  it('should support select OPTION query hints', () => {
    // Argument-less hints
    let sql = 'SELECT col FROM myTable OPTION (RECOMPILE)'
    expect(getParsedSql(sql)).to.equal('SELECT [col] FROM [myTable] OPTION (RECOMPILE)')
    sql = 'SELECT col FROM myTable OPTION (FORCE ORDER)'
    expect(getParsedSql(sql)).to.equal('SELECT [col] FROM [myTable] OPTION (FORCE ORDER)')
    sql = 'SELECT col FROM myTable OPTION (LOOP JOIN)'
    expect(getParsedSql(sql)).to.equal('SELECT [col] FROM [myTable] OPTION (LOOP JOIN)')
    sql = 'SELECT col FROM myTable OPTION (HASH JOIN)'
    expect(getParsedSql(sql)).to.equal('SELECT [col] FROM [myTable] OPTION (HASH JOIN)')
    sql = 'SELECT col FROM myTable OPTION (MERGE JOIN)'
    expect(getParsedSql(sql)).to.equal('SELECT [col] FROM [myTable] OPTION (MERGE JOIN)')
    sql = 'SELECT col FROM myTable OPTION (OPTIMIZE FOR UNKNOWN)'
    expect(getParsedSql(sql)).to.equal('SELECT [col] FROM [myTable] OPTION (OPTIMIZE FOR UNKNOWN)')

    // KEEPFIXED PLAN must be parsed before KEEP PLAN; verify both variants.
    sql = 'SELECT col FROM myTable OPTION (KEEPFIXED PLAN)'
    expect(getParsedSql(sql)).to.equal('SELECT [col] FROM [myTable] OPTION (KEEPFIXED PLAN)')
    sql = 'SELECT col FROM myTable OPTION (KEEP PLAN)'
    expect(getParsedSql(sql)).to.equal('SELECT [col] FROM [myTable] OPTION (KEEP PLAN)')

    // Numeric-argument hints
    sql = 'SELECT col FROM myTable OPTION (MAXDOP 8)'
    expect(getParsedSql(sql)).to.equal('SELECT [col] FROM [myTable] OPTION (MAXDOP 8)')
    sql = 'SELECT col FROM myTable OPTION (MAXRECURSION 100)'
    expect(getParsedSql(sql)).to.equal('SELECT [col] FROM [myTable] OPTION (MAXRECURSION 100)')
    sql = 'SELECT col FROM myTable OPTION (FAST 10)'
    expect(getParsedSql(sql)).to.equal('SELECT [col] FROM [myTable] OPTION (FAST 10)')

    // Multiple hints in a single OPTION clause
    sql = 'SELECT col FROM myTable OPTION (RECOMPILE, MAXDOP 4)'
    expect(getParsedSql(sql)).to.equal('SELECT [col] FROM [myTable] OPTION (RECOMPILE, MAXDOP 4)')
    sql = 'SELECT col FROM myTable ORDER BY col OPTION (RECOMPILE, MAXDOP 8, FORCE ORDER)'
    expect(getParsedSql(sql)).to.equal('SELECT [col] FROM [myTable] ORDER BY [col] ASC OPTION (RECOMPILE, MAXDOP 8, FORCE ORDER)')

    // OPTION must appear after ORDER BY
    sql = 'SELECT TOP 10 col FROM myTable ORDER BY col OPTION (MAXRECURSION 0)'
    expect(getParsedSql(sql)).to.equal('SELECT TOP 10 [col] FROM [myTable] ORDER BY [col] ASC OPTION (MAXRECURSION 0)')

    // Case-insensitive input is normalized to canonical upper-case form
    sql = 'select col from myTable option (recompile, maxdop 2)'
    expect(getParsedSql(sql)).to.equal('SELECT [col] FROM [myTable] OPTION (RECOMPILE, MAXDOP 2)')
  })

  it('should support select top n with ties', () => {
    let sql = 'SELECT TOP 10 WITH TIES col FROM myTable ORDER BY col'
    expect(getParsedSql(sql)).to.equal('SELECT TOP 10 WITH TIES [col] FROM [myTable] ORDER BY [col] ASC')
    sql = 'SELECT TOP (10) WITH TIES col FROM myTable ORDER BY col'
    expect(getParsedSql(sql)).to.equal('SELECT TOP (10) WITH TIES [col] FROM [myTable] ORDER BY [col] ASC')
    sql = 'SELECT TOP 5 PERCENT WITH TIES col FROM myTable ORDER BY col'
    expect(getParsedSql(sql)).to.equal('SELECT TOP 5 PERCENT WITH TIES [col] FROM [myTable] ORDER BY [col] ASC')
  })

  it('should support select count', () => {
    let sql = 'select count(*);'
    expect(getParsedSql(sql)).to.equal('SELECT COUNT(*)')
    sql = 'SELECT COUNT(DISTINCT foo);'
    expect(getParsedSql(sql)).to.equal('SELECT COUNT(DISTINCT [foo])')
    sql = 'SELECT COUNT(*) as foo;'
    expect(getParsedSql(sql)).to.equal('SELECT COUNT(*) AS [foo]')
  })

  it('should support comment before', () => {
    const sql = `-- +migrate Up
    CREATE TABLE test (
      id BIGINT NOT NULL PRIMARY KEY IDENTITY(1, 1)
    );`
    expect(getParsedSql(sql)).to.equal('CREATE TABLE [test] ([id] BIGINT NOT NULL IDENTITY(1, 1) PRIMARY KEY)')
  })

  it('should support nested block comments', () => {
    const sql = "select col /* /* */ /* */ */ FROM tbl"
    expect(getParsedSql(sql)).to.equal('SELECT [col] FROM [tbl]')
  })

  it('should properly escape column aliases that contain special characters', () => {
    const sql = `select column_name as [Column Name] from table_name`
    expect(getParsedSql(sql)).to.equal('SELECT [column_name] AS [Column Name] FROM [table_name]')
  })

  it('should support exec stmt', () => {
    const sql = `EXEC msdb.dbo.sp_delete_database_backuphistory @database_name = N'Test'
    GO`
    expect(getParsedSql(sql)).to.equal("EXEC [msdb].[dbo].[sp_delete_database_backuphistory] @database_name = N'Test' GO")
  })

  it('should support GO after a statement terminated by a semicolon', () => {
    let sql = 'CREATE TABLE a (id int);\nGO\nCREATE TABLE b (id int);\nGO\n'
    expect(getParsedSql(sql)).to.equal('CREATE TABLE [a] ([id] INT) GO CREATE TABLE [b] ([id] INT) GO')
    sql = "CREATE TABLE a (id int);\nGO\n\nEXEC sys.sp_addextendedproperty @name=N'MS_Description', @value=N'x';\nGO"
    expect(getParsedSql(sql)).to.equal("CREATE TABLE [a] ([id] INT) GO EXEC [sys].[sp_addextendedproperty] @name = N'MS_Description', @value = N'x' GO")
    sql = 'SELECT 1\nGO\nSELECT 2'
    expect(getParsedSql(sql)).to.equal('SELECT 1 GO SELECT 2')
  })

  it('should support alias, user-defined and foreign data type names', () => {
    const sql = 'CREATE TABLE t ([a] BOOLEAN NOT NULL DEFAULT 0, b TIMESTAMPTZ, c dbo.Phone, d [dbo].[Phone] NULL, e NUMBER(10,2), f VARCHAR2(40), g [int] IDENTITY(1,1) NOT NULL, h DATETIME2(3))'
    expect(getParsedSql(sql)).to.equal('CREATE TABLE [t] ([a] BOOLEAN NOT NULL DEFAULT 0, [b] TIMESTAMPTZ, [c] dbo.Phone, [d] dbo.Phone NULL, [e] NUMBER(10, 2), [f] VARCHAR2(40), [g] INT NOT NULL IDENTITY(1, 1), [h] DATETIME2(3))')
    expect(getParsedSql('CREATE TABLE t (a BIT(10,2), b MONEY(10,2), c SMALLMONEY(10,2), d FLOAT(10,2), e DATETIMEOFFSET(10,2))')).to.equal('CREATE TABLE [t] ([a] BIT(10, 2), [b] MONEY(10, 2), [c] SMALLMONEY(10, 2), [d] FLOAT(10, 2), [e] DATETIMEOFFSET(10, 2))')
    const ast = parser.astify('CREATE TABLE t (c [dbo].[Phone])', tsqlOpt)
    expect(ast.create_definitions[0].definition).to.eql({ dataType: 'Phone', schema: 'dbo' })
  })

  it('should support create [or alter] view', () => {
    let sql = 'CREATE OR ALTER VIEW [v_left] AS\nSELECT\n  [child].[id] AS [child_id],\n  [parent].[code]\nFROM [child]\nLEFT JOIN [parent] ON [child].[p0] = [parent].[id]\nWHERE [child].[id] = 5;'
    expect(getParsedSql(sql)).to.equal('CREATE OR ALTER VIEW [v_left] AS SELECT [child].[id] AS [child_id], [parent].[code] FROM [child] LEFT JOIN [parent] ON [child].[p0] = [parent].[id] WHERE [child].[id] = 5')
    sql = 'CREATE VIEW [dbo].[ActiveCustomers] (a, b) WITH SCHEMABINDING AS SELECT CustomerID, Name FROM dbo.Customers WHERE IsActive = 1 WITH CHECK OPTION'
    expect(getParsedSql(sql)).to.equal('CREATE VIEW [dbo].[ActiveCustomers] ([a], [b]) WITH SCHEMABINDING AS SELECT [CustomerID], [Name] FROM [dbo].[Customers] WHERE [IsActive] = 1 WITH CHECK OPTION')
    const ast = parser.astify('CREATE VIEW v AS SELECT 1', tsqlOpt)
    expect(ast.type).to.equal('create')
    expect(ast.keyword).to.equal('view')
  })

  it('should support a table with no columns', () => {
    expect(getParsedSql('CREATE TABLE [empty_table] (\n\n);')).to.equal('CREATE TABLE [empty_table] ()')
    expect(getParsedSql('CREATE TABLE dbo.t ()')).to.equal('CREATE TABLE [dbo].[t] ()')
  })

  it('should support execute stmt without parameters', () => {
    const sql = `EXECUTE sys.sp_who`
    expect(getParsedSql(sql)).to.equal("EXECUTE [sys].[sp_who]")
  })

  it('should support over in aggregation function', () => {
    let sql = `select sum(order_rate) over(
      order by quarter_time
      rows between 4 preceding and 1 preceding -- window frame
    ) as new_sum from t
    `
    expect(getParsedSql(sql)).to.equal("SELECT SUM([order_rate]) OVER (ORDER BY [quarter_time] ASC ROWS BETWEEN 4 PRECEDING AND 1 PRECEDING) AS [new_sum] FROM [t]")
    sql = 'SELECT syscolumns.name, ROW_NUMBER() OVER(PARTITION BY id ORDER BY colid) rowNo from sysColumns'
    expect(getParsedSql(sql)).to.equal("SELECT [syscolumns].[name], ROW_NUMBER() OVER (PARTITION BY [id] ORDER BY [colid] ASC) AS [rowNo] FROM [sysColumns]")
  })

  it('should support status as column or table name, left and right as function name', () => {
    let sql = 'select * from status where 1=1'
    expect(getParsedSql(sql)).to.equal("SELECT * FROM [status] WHERE 1 = 1")
    sql = 'select status from test where 1=1'
    expect(getParsedSql(sql)).to.equal("SELECT [status] FROM [test] WHERE 1 = 1")
    sql = "select LEFT('test',2) ,RIGHT('test', 2) from [test]"
    expect(getParsedSql(sql)).to.equal("SELECT LEFT('test', 2), RIGHT('test', 2) FROM [test]")
  })

  it('should support distinct without parentheses', () => {
    const sql = 'select count(DISTINCT ISNULL([email],-1)) from demo'
    expect(getParsedSql(sql)).to.equal("SELECT COUNT(DISTINCT ISNULL([email], -1)) FROM [demo]")
  })

  it('should support drop table if exists', () => {
    const sql = 'DROP TABLE IF EXISTS event_log'
    expect(getParsedSql(sql)).to.equal("DROP TABLE IF EXISTS [event_log]")
  })

  it('should support left join', () => {
    const sql = `select
    trpriv_seq, trpriv_titulo, trpriv_id, trprivc_data
    from termos_privacidade
    left join termos_privacidade_versoes on (trprivv_trpriv_id = trpriv_id and trprivv_unidg_id is null and trprivv_inicio <= '2022-08-16T15:00:04.832Z' and (trprivv_fim >= '2022-08-16T15:00:04.832Z' or trprivv_fim is null))
    left join termos_privacidade_consentimentos on (trprivc_trprivv_id = trprivv_id and trpriv_individual = 0 and trprivc_pes_id = 'null')
    where 1 = 1 AND trprivv_id is not null   AND 1 = 2
    order by 1,2`

    const ast = parser.astify(sql, tsqlOpt)
    expect(ast.from[1].join).to.equal('LEFT JOIN')
    expect(parser.sqlify(ast, tsqlOpt)).to.equal("SELECT [trpriv_seq], [trpriv_titulo], [trpriv_id], [trprivc_data] FROM [termos_privacidade] LEFT JOIN [termos_privacidade_versoes] ON ([trprivv_trpriv_id] = [trpriv_id] AND [trprivv_unidg_id] IS NULL AND [trprivv_inicio] <= '2022-08-16T15:00:04.832Z' AND ([trprivv_fim] >= '2022-08-16T15:00:04.832Z' OR [trprivv_fim] IS NULL)) LEFT JOIN [termos_privacidade_consentimentos] ON ([trprivc_trprivv_id] = [trprivv_id] AND [trpriv_individual] = 0 AND [trprivc_pes_id] = 'null') WHERE 1 = 1 AND [trprivv_id] IS NOT NULL AND 1 = 2 ORDER BY 1 ASC, 2 ASC")
  })

  it('should support inner join without inner', () => {
    const sql = `WITH t1 AS
    (SELECT date_sold,
            amount_sold AS cake_sold
      FROM desserts
      WHERE product = 'Cake' ),
        t2 AS
      (SELECT date_sold,
              isnull(amount_sold, 0) AS pie_sold
      FROM desserts
      WHERE product = 'Pie' ),
        t3 AS
      (SELECT t1.date_sold,
              t1.cake_sold,
              t2.pie_sold
      FROM t1
      JOIN t2 ON t1.date_sold = t2.date_sold)
    SELECT date_sold,
          ABS(CAST(cake_sold AS BIGINT) - CAST(pie_sold AS BIGINT)) AS difference,
          CASE
              WHEN cake_sold > pie_sold THEN 'Cake'
              ELSE 'Pie'
          END AS sold_more
    FROM t3`
    expect(getParsedSql(sql)).to.equal("WITH [t1] AS (SELECT [date_sold], [amount_sold] AS [cake_sold] FROM [desserts] WHERE [product] = 'Cake'), [t2] AS (SELECT [date_sold], isnull([amount_sold], 0) AS [pie_sold] FROM [desserts] WHERE [product] = 'Pie'), [t3] AS (SELECT [t1].[date_sold], [t1].[cake_sold], [t2].[pie_sold] FROM [t1] JOIN [t2] ON [t1].[date_sold] = [t2].[date_sold]) SELECT [date_sold], ABS(CAST([cake_sold] AS BIGINT) - CAST([pie_sold] AS BIGINT)) AS [difference], CASE WHEN [cake_sold] > [pie_sold] THEN 'Cake' ELSE 'Pie' END AS [sold_more] FROM [t3]")
  })

  it('should support table schema', () => {
    let sql = `INSERT INTO source.dbo.movie (genre_id, title, release_date)
    VALUES (@param1, @param2, @param3), (@param1, @param2, @param3);`
    expect(getParsedSql(sql)).to.equal("INSERT INTO [source].[dbo].[movie] (genre_id, title, release_date) VALUES ([@param1],[@param2],[@param3]), ([@param1],[@param2],[@param3])")
    sql = `INSERT INTO server.db.owner.movie (genre_id, title, release_date)
    VALUES (@param1, @param2, @param3), (@param1, @param2, @param3);`
    expect(getParsedSql(sql)).to.equal("INSERT INTO [server].[db].[owner].[movie] (genre_id, title, release_date) VALUES ([@param1],[@param2],[@param3]), ([@param1],[@param2],[@param3])")
  })

  it('should support full-qualified form in column', () => {
    let sql = 'SELECT dbo.movie.id FROM dbo.movie'
    expect(getParsedSql(sql)).to.equal('SELECT [dbo].[movie].[id] FROM [dbo].[movie]')
    sql = 'SELECT source.dbo.movie.id FROM source.dbo.movie'
    expect(getParsedSql(sql)).to.equal('SELECT [source].[dbo].[movie].[id] FROM [source].[dbo].[movie]')
    sql = 'SELECT * FROM source.dbo.movie WHERE source.dbo.movie.genre_id = 1'
    expect(getParsedSql(sql)).to.equal('SELECT * FROM [source].[dbo].[movie] WHERE [source].[dbo].[movie].[genre_id] = 1')
    sql = 'SELECT TOP 1000 [production].[categories].[category_name], COUNT([production].[products].[product_id]) AS [product_count]\n' +
            'FROM [production].[products]\n' +
            'INNER JOIN [production].[categories] ON [production].[products].[category_id] = [production].[categories].[category_id]\n' +
            'GROUP BY [production].[categories].[category_name]'
    expect(getParsedSql(sql)).to.be.equal("SELECT TOP 1000 [production].[categories].[category_name], COUNT([production].[products].[product_id]) AS [product_count] FROM [production].[products] INNER JOIN [production].[categories] ON [production].[products].[category_id] = [production].[categories].[category_id] GROUP BY [production].[categories].[category_name]")
  })

  it('should support with clause', () => {
    const sql = `WITH mycte (a, b, c) AS
    (SELECT DISTINCT z.a, z.b, z.c FROM mytable)
  SELECT a from mycte`
    expect(getParsedSql(sql)).to.equal("WITH [mycte]([a], [b], [c]) AS (SELECT DISTINCT [z].[a], [z].[b], [z].[c] FROM [mytable]) SELECT [a] FROM [mycte]")
  })

  describe('table hint', () => {
    it('should support table hint', () => {
      let sql = "SELECT title FROM dbo.movie WITH (nolock) WHERE release_date >= '01/01/2021';"
      expect(getParsedSql(sql)).to.equal("SELECT [title] FROM [dbo].[movie] WITH (NOLOCK) WHERE [release_date] >= '01/01/2021'")
      sql = "select title FROM dbo.MyTable WITH (FORCESEEK (MyIndex (col1, col2, col3))) WHERE [release_date] >= '01/01/2021'"
      expect(getParsedSql(sql)).to.equal("SELECT [title] FROM [dbo].[MyTable] WITH (FORCESEEK ([MyIndex] ([col1], [col2], [col3]))) WHERE [release_date] >= '01/01/2021'")
      sql = "select title FROM dbo.MyTable WITH (NOEXPAND INDEX (MyIndex, MyIndex2)) WHERE [release_date] >= '01/01/2021'"
      expect(getParsedSql(sql)).to.equal("SELECT [title] FROM [dbo].[MyTable] WITH (NOEXPAND INDEX ([MyIndex], [MyIndex2])) WHERE [release_date] >= '01/01/2021'")
      sql = "select title FROM dbo.MyTable WITH (INDEX = MyIndex) WHERE [release_date] >= '01/01/2021'"
      expect(getParsedSql(sql)).to.equal("SELECT [title] FROM [dbo].[MyTable] WITH (INDEX = [MyIndex]) WHERE [release_date] >= '01/01/2021'")
      sql = `SELECT
      '' AS InetSalePaymentBroker,
       null AS InetSalePaymentDate,
        '' AS SenderMersisNo,
      '' AS SenderIsletmeMerkezi,
      '' AS SenderTicaretSicilNo,
  NULL AS isExport,
      NULL AS IhracKayitKodu

      FROM LG_001_01_INVOICE INV
        LEFT OUTER JOIN LG_001_CLCARD AS CLIENT ON (CLIENT.LOGICALREF = INV.CLIENTREF)
      LEFT OUTER JOIN LG_001_01_STFICHE AS STFICHE (nolock)  ON (INV.FICHENO = STFICHE.INVNO)
        WHERE
        INV.TRCODE IN (3,6,7,8,9, 13)
        AND INV.DATE_ BETWEEN Convert(datetime,'',102) AND Convert(datetime,'',102)`
      expect(getParsedSql(sql)).to.equal("SELECT '' AS [InetSalePaymentBroker], NULL AS [InetSalePaymentDate], '' AS [SenderMersisNo], '' AS [SenderIsletmeMerkezi], '' AS [SenderTicaretSicilNo], NULL AS [isExport], NULL AS [IhracKayitKodu] FROM [LG_001_01_INVOICE] AS [INV] LEFT OUTER JOIN [LG_001_CLCARD] AS [CLIENT] ON ([CLIENT].[LOGICALREF] = [INV].[CLIENTREF]) LEFT OUTER JOIN [LG_001_01_STFICHE] AS [STFICHE] (NOLOCK) ON ([INV].[FICHENO] = [STFICHE].[INVNO]) WHERE [INV].[TRCODE] IN (3, 6, 7, 8, 9, 13) AND [INV].[DATE_] BETWEEN Convert([datetime], '', 102) AND Convert([datetime], '', 102)")
      sql = "select title FROM dbo.MyTable WITH (spatial_window_max_cells = 12) WHERE [release_date] >= '01/01/2021'"
      expect(getParsedSql(sql)).to.equal("SELECT [title] FROM [dbo].[MyTable] WITH (SPATIAL_WINDOW_MAX_CELLS = 12) WHERE [release_date] >= '01/01/2021'")
      expect(tableHintToSQL()).to.be.undefined
    })
  })

  it('should support type as column name', () => {
    let sql = `ALTER TABLE test ADD
    [type] varchar(255) NOT NULL DEFAULT ('default');`
    expect(getParsedSql(sql)).to.equal("ALTER TABLE [test] ADD [type] VARCHAR(255) NOT NULL DEFAULT ('default')")
    sql = `SELECT tipo, [120232] AS 'INTERNAL_FIELD'
    FROM (
         SELECT 'Realizado' AS tipo,  'DESIRED_VALUE' AS [120232]
         FROM docs                -- <<  Replace docs with any table of yours
         WHERE doc_id = '1'
    ) AS result`
    expect(getParsedSql(sql)).to.equal("SELECT [tipo], [120232] AS [INTERNAL_FIELD] FROM (SELECT 'Realizado' AS [tipo], 'DESIRED_VALUE' AS [120232] FROM [docs] WHERE [doc_id] = '1') AS [result]")
  })

  it('should support create table', () => {
    const sql = `CREATE TABLE [test] (
      [id] [bigint] IDENTITY(1,1) NOT NULL,
      [session_id] [int] NOT NULL,
    PRIMARY KEY CLUSTERED
    (
      [id] ASC
    ) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, FILLFACTOR = 90, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) on [PRIMARY]
    ) ON [PRIMARY] TEXTIMAGE_ON [PRIMARY]`
    expect(getParsedSql(sql)).to.equal(`CREATE TABLE [test] ([id] BIGINT NOT NULL IDENTITY(1, 1), [session_id] INT NOT NULL, PRIMARY KEY CLUSTERED ([id] ASC) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, FILLFACTOR = 90, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]) ON [PRIMARY] TEXTIMAGE_ON [PRIMARY]`)
  })

  it('should support foreign key references in create table', () => {
    const sql = `CREATE TABLE [T] (
      [Id] INT NOT NULL,
      CONSTRAINT [FK_T_P] FOREIGN KEY ([Id]) REFERENCES [P] ([Id])
    )`
    expect(getParsedSql(sql)).to.equal('CREATE TABLE [T] ([Id] INT NOT NULL, CONSTRAINT [FK_T_P] FOREIGN KEY ([Id]) REFERENCES [P] ([Id]))')
  })

  it('should support alter table', () => {
    const sql = `ALTER TABLE [Class]
    ADD CONSTRAINT [chk_quizId_or_QuizLink]
    CHECK (
        ([quizId] IS NOT NULL AND [QuizLink] IS NULL) OR
        ([quizId] IS NULL AND [QuizLink] IS NOT NULL)
    );`
    expect(getParsedSql(sql)).to.equal(`ALTER TABLE [Class] ADD CONSTRAINT [chk_quizId_or_QuizLink] CHECK (([quizId] IS NOT NULL AND [QuizLink] IS NULL) OR ([quizId] IS NULL AND [QuizLink] IS NOT NULL))`)
  })

  it('should support foreign key references in alter table', () => {
    const sql = `ALTER TABLE [ADRABC]
    ADD CONSTRAINT [FK_ADRABC_ADRESSEN]
    FOREIGN KEY ([ROWADRESSEN]) REFERENCES [ADRESSEN] ([ROWADRESSEN])
    ON UPDATE NO ACTION
    ON DELETE CASCADE`
    expect(getParsedSql(sql)).to.equal('ALTER TABLE [ADRABC] ADD CONSTRAINT [FK_ADRABC_ADRESSEN] FOREIGN KEY ([ROWADRESSEN]) REFERENCES [ADRESSEN] ([ROWADRESSEN]) ON UPDATE NO ACTION ON DELETE CASCADE')
  })

  it('should reject aliases in references targets', () => {
    const sql = 'CREATE TABLE [T] ([Id] INT, FOREIGN KEY ([Id]) REFERENCES [P] AS [Alias] ([Id]))'
    expect(() => parser.astify(sql, tsqlOpt)).to.throw()
  })

  it('should reject table hints in references targets', () => {
    const sql = 'CREATE TABLE [T] ([Id] INT, FOREIGN KEY ([Id]) REFERENCES [P] WITH (NOLOCK) ([Id]))'
    expect(() => parser.astify(sql, tsqlOpt)).to.throw()
  })

  it('should support pviot and unpviot clause', () => {
    let sql = `SELECT VendorID, [250] AS Emp1, [251] AS Emp2, [256] AS Emp3, [257] AS Emp4, [260] AS Emp5
    FROM
    (SELECT PurchaseOrderID, EmployeeID, VendorID  FROM Purchasing.PurchaseOrderHeader) p
    PIVOT  (  COUNT (PurchaseOrderID)  FOR EmployeeID IN  ( [250], [251], [256], [257], [260] )  ) AS pvt
    ORDER BY pvt.VendorID `
    expect(getParsedSql(sql)).to.be.equal('SELECT [VendorID], [250] AS [Emp1], [251] AS [Emp2], [256] AS [Emp3], [257] AS [Emp4], [260] AS [Emp5] FROM (SELECT [PurchaseOrderID], [EmployeeID], [VendorID] FROM [Purchasing].[PurchaseOrderHeader]) AS [p] PIVOT(COUNT([PurchaseOrderID]) FOR [EmployeeID] IN ([250], [251], [256], [257], [260])) AS [pvt] ORDER BY [pvt].[VendorID] ASC')
    sql =  `SELECT VendorID, [250] AS Emp1, [251] AS Emp2, [256] AS Emp3, [257] AS Emp4, [260] AS Emp5
    FROM
    (SELECT PurchaseOrderID, EmployeeID, VendorID  FROM Purchasing.PurchaseOrderHeader) p
    UNPIVOT  ( pvt.VendorID FOR EmployeeID IN  ( [250], [251], [256], [257], [260] )  ) AS pvt
    ORDER BY pvt.VendorID `
    expect(getParsedSql(sql)).to.be.equal('SELECT [VendorID], [250] AS [Emp1], [251] AS [Emp2], [256] AS [Emp3], [257] AS [Emp4], [260] AS [Emp5] FROM (SELECT [PurchaseOrderID], [EmployeeID], [VendorID] FROM [Purchasing].[PurchaseOrderHeader]) AS [p] UNPIVOT([pvt].[VendorID] FOR [EmployeeID] IN ([250], [251], [256], [257], [260])) AS [pvt] ORDER BY [pvt].[VendorID] ASC')
  })

  it('should support with clause before update stmt', () => {
    const sql = `WITH rank_update AS (
      SELECT
          [rank],
          ROW_NUMBER() OVER (
              PARTITION BY class_id
              ORDER BY section_id, [rank] ASC, [segment_id], [id]
          ) AS row_rank
      FROM
          [class_segment_class]
      WHERE
          [section_id] IS NOT NULL
    )
    UPDATE [rank_update]
    SET [rank] = [row_rank];`
    expect(getParsedSql(sql)).to.be.equal('WITH [rank_update] AS (SELECT [rank], ROW_NUMBER() OVER (PARTITION BY [class_id] ORDER BY [section_id] ASC, [rank] ASC, [segment_id] ASC, [id] ASC) AS [row_rank] FROM [class_segment_class] WHERE [section_id] IS NOT NULL) UPDATE [rank_update] SET [rank] = [row_rank]')
  })
  it('should support alter view', () => {
    let sql = `ALTER VIEW [dbo].[reporting_class]
    AS
    SELECT
      [ClassHexID],
      [DepartmentID] AS class_source
    FROM [Class]
    WHERE [Class].[active] = 1`
    expect(getParsedSql(sql)).to.be.equal('ALTER VIEW [dbo].[reporting_class] AS SELECT [ClassHexID], [DepartmentID] AS [class_source] FROM [Class] WHERE [Class].[active] = 1')
    sql = 'ALTER VIEW [dbo].[reporting_class] (id, active) with ENCRYPTION, SCHEMABINDING AS SELECT [ClassHexID], [DepartmentID] AS class_source FROM [Class] WHERE [Class].[active] = 1 with check option'
    expect(getParsedSql(sql)).to.be.equal('ALTER VIEW [dbo].[reporting_class] ([id], [active]) WITH ENCRYPTION, SCHEMABINDING AS SELECT [ClassHexID], [DepartmentID] AS [class_source] FROM [Class] WHERE [Class].[active] = 1 WITH CHECK OPTION')
  })
  it('should support cast datatime2', () => {
    const sql = "INSERT [dbo].[testtable] ([NodeID], [Timestamp], [ResponseTime], [PercentLoss], [Availability], [Weight]) VALUES (2, CAST(N'2023-04-11T22:17:13.0864249' AS DateTime2), 0, 0, 100, 120)"
    expect(getParsedSql(sql)).to.be.equal("INSERT INTO [dbo].[testtable] (NodeID, Timestamp, ResponseTime, PercentLoss, Availability, Weight) VALUES (2,CAST(N'2023-04-11T22:17:13.0864249' AS DATETIME2),0,0,100,120)")
  })
  it('should support hex string', () => {
    const sql = 'INSERT INTO [dbo].[mytable]([value]) values( 0x11 );'
    expect(getParsedSql(sql)).to.be.equal('INSERT INTO [dbo].[mytable] (value) VALUES (0x11)')
  })
  it('should support for xml / json', () => {
    const base = `SELECT Cust.CustomerID,
        OrderHeader.CustomerID,
        OrderHeader.SalesOrderID,
        OrderHeader.Status
    FROM Sales.Customer Cust
    INNER JOIN Sales.SalesOrderHeader OrderHeader
    ON Cust.CustomerID = OrderHeader.CustomerID`
    let sql = [base, 'for xml auto'].join('\n')
    const sqlfiyBase = "SELECT [Cust].[CustomerID], [OrderHeader].[CustomerID], [OrderHeader].[SalesOrderID], [OrderHeader].[Status] FROM [Sales].[Customer] AS [Cust] INNER JOIN [Sales].[SalesOrderHeader] AS [OrderHeader] ON [Cust].[CustomerID] = [OrderHeader].[CustomerID]"
    expect(getParsedSql(sql)).to.be.equal(`${sqlfiyBase} FOR XML AUTO`)
    sql = [base, 'for xml path'].join('\n')
    expect(getParsedSql(sql)).to.be.equal(`${sqlfiyBase} FOR XML PATH`)
    sql = [base, 'for xml path(rowName)'].join('\n')
    expect(getParsedSql(sql)).to.be.equal(`${sqlfiyBase} FOR XML PATH([rowName])`)
    sql = [base, 'for xml path(\'\')'].join('\n')
    expect(getParsedSql(sql)).to.be.equal(`${sqlfiyBase} FOR XML PATH('')`)
    sql = 'SELECT column_name FROM table_name FOR XML PATH';
    expect(getParsedSql(sql)).to.be.equal(`SELECT [column_name] FROM [table_name] FOR XML PATH`)
    sql = 'SELECT column_name FROM table_name FOR JSON PATH';
    expect(getParsedSql(sql)).to.be.equal(`SELECT [column_name] FROM [table_name] FOR JSON PATH`)

  })
  it('should support cross and outer apply', () => {
    const applies = ['cross', 'outer']
    for (const apply of applies) {
      const sql = `SELECT SampleParentTable.SampleColumn, SUB.SampleColumn FROM SampleParentTable ${apply} APPLY (SELECT TOP 1 SampleColumn FROM SampleChildTable) SUB`
      expect(getParsedSql(sql)).to.be.equal(`SELECT [SampleParentTable].[SampleColumn], [SUB].[SampleColumn] FROM [SampleParentTable] ${apply.toUpperCase()} APPLY (SELECT TOP 1 [SampleColumn] FROM [SampleChildTable]) AS [SUB]`)
    }
  })
  it('should support temporal table', () => {
    const temporalTableOptions = [
      'AS OF PROCTIME()',
      "from '2021-01-01 00:00:00.0000000' to '2022-01-01 00:00:00.0000000'",
      "BETWEEN '2021-01-01 00:00:00.0000000' AND '2022-01-01 00:00:00.0000000'",
      "contained in ('2021-01-01 00:00:00.0000000', '2022-01-01 00:00:00.0000000')"
    ]
    for (const opt of temporalTableOptions) {
      const sql = `SELECT
        node_1.cnt AS cnt,
        node_6.wua_server_env_raw AS wua_server_env_raw
      FROM
        view_soc_246_node_1 AS node_1
      LEFT JOIN dimension_soc_246_node_6 FOR SYSTEM_TIME ${opt} AS node_6
      ON node_1.id = node_6.wua_server_env_raw;
    `
      expect(getParsedSql(sql)).to.be.equal(`SELECT [node_1].[cnt] AS [cnt], [node_6].[wua_server_env_raw] AS [wua_server_env_raw] FROM [view_soc_246_node_1] AS [node_1] LEFT JOIN [dimension_soc_246_node_6] FOR SYSTEM_TIME ${opt.toUpperCase()} AS [node_6] ON [node_1].[id] = [node_6].[wua_server_env_raw]`);
    }
  })
  it('should support set statements', () => {
    let sql = 'SET NOCOUNT ON;'
    expect(getParsedSql(sql)).to.be.equal('SET NOCOUNT ON')
    sql = 'SET DATEFORMAT dmy;'
    expect(getParsedSql(sql)).to.be.equal('SET DATEFORMAT dmy')
    sql = 'SET STATISTICS IO OFF'
    expect(getParsedSql(sql)).to.be.equal('SET STATISTICS IO OFF')
    sql = 'SET TRANSACTION ISOLATION LEVEL READ UNCOMMITTED'
    expect(getParsedSql(sql)).to.be.equal('SET TRANSACTION ISOLATION LEVEL READ UNCOMMITTED')
  })
  it('should support update from statements', () => {
    let sql = "UPDATE CustomerDataImports SET CustomerStateImport='FL'"
    expect(getParsedSql(sql)).to.be.equal("UPDATE [CustomerDataImports] SET [CustomerStateImport] = 'FL'")
    sql = "UPDATE CustomerDataImports SET CustomerStateImport='FL' FROM CustomerDataImports AS t0"
    expect(getParsedSql(sql)).to.be.equal("UPDATE [CustomerDataImports] SET [CustomerStateImport] = 'FL' FROM [CustomerDataImports] AS [t0]")
    sql = "UPDATE CustomerDataImports SET [CustomerStateImport]='FL' FROM CustomerDataImports AS t0"
    expect(getParsedSql(sql)).to.be.equal("UPDATE [CustomerDataImports] SET [CustomerStateImport] = 'FL' FROM [CustomerDataImports] AS [t0]")
    sql = "UPDATE CustomerDataImports SET [CustomerStateImport] = 'FL' FROM CustomerDataImports AS t0 WHERE t0.SICCodeImport = 654"
    expect(getParsedSql(sql)).to.be.equal("UPDATE [CustomerDataImports] SET [CustomerStateImport] = 'FL' FROM [CustomerDataImports] AS [t0] WHERE [t0].[SICCodeImport] = 654")
    sql = "UPDATE CustomerDataImports SET [CustomerStateImport] = 'FL' WHERE t0.SICCodeImport = 654"
    expect(getParsedSql(sql)).to.be.equal("UPDATE [CustomerDataImports] SET [CustomerStateImport] = 'FL' WHERE [t0].[SICCodeImport] = 654")
    sql = "UPDATE CustomerDataImports SET CustomerStateImport='FL' FROM CustomerDataImports AS t0 INNER JOIN LookupEntity AS t1 ON t0.CustomerStateImport = t1.LookupValue1 WHERE t0.SheetName = 'Somethings'"
    expect(getParsedSql(sql)).to.be.equal("UPDATE [CustomerDataImports] SET [CustomerStateImport] = 'FL' FROM [CustomerDataImports] AS [t0] INNER JOIN [LookupEntity] AS [t1] ON [t0].[CustomerStateImport] = [t1].[LookupValue1] WHERE [t0].[SheetName] = 'Somethings'")
  })
  describe('if else', () => {
    it('should support if only statement', () => {
      const sql = `IF EXISTS(SELECT 1 from sys.views where name='MyView' and type='v')
          DROP view MyView;
        GO`
      expect(getParsedSql(sql)).to.be.equal("IF EXISTS(SELECT 1 FROM [sys].[views] WHERE [name] = 'MyView' AND [type] = 'v') DROP VIEW [MyView]; GO")
    })
    it('should support if else statement', () => {
      const sql = `IF DATENAME(weekday, GETDATE()) IN (N'Saturday', N'Sunday')
                        SELECT 'Weekend';
                  ELSE
                        SELECT 'Weekday';`
      expect(getParsedSql(sql)).to.be.equal("IF DATENAME([weekday], GETDATE()) IN (N'Saturday', N'Sunday') SELECT 'Weekend'; ELSE SELECT 'Weekday';")
    })
  })
  describe('from values', () => {
    it('should support from values', () => {
      const sql = `select * from (values (0, 0), (1, null), (null, 2), (3, 4)) as t(a,b)`
      expect(getParsedSql(sql)).to.be.equal("SELECT * FROM (VALUES (0,0), (1,NULL), (NULL,2), (3,4)) AS [t(a, b)]")
    })
  })
  const SQL_LIST = [
    {
      title: 'select from temp table',
      sql: [
        'SELECT * FROM #TempLocationCol',
        'SELECT * FROM [#TempLocationCol]'
      ]
    },
    {
      title: 'select into clause',
      sql: [
        'SELECT * INTO #temp_table FROM tableName',
        'SELECT * INTO [#temp_table] FROM [tableName]'
      ]
    },
    {
      title: 'convert function',
      sql: [
        'SELECT	a.username FROM	users a WHERE	a.end_time = CONVERT(VARCHAR,getdate(),23)',
        'SELECT [a].[username] FROM [users] AS [a] WHERE [a].[end_time] = CONVERT([VARCHAR], getdate(), 23)',
      ]
    },
    {
      title: 'column as chinese name',
      sql: [
        'SELECT	a.username 姓名 FROM	users a',
        'SELECT [a].[username] AS [姓名] FROM [users] AS [a]'
      ]
    },
    {
      title: 'double quoted table mentions',
      sql: [
        'SELECT	a.username FROM	"users" a',
        'SELECT [a].[username] FROM [users] AS [a]'
      ]
    },
    {
      title: 'string_agg function',
      sql: [
        "SELECT STRING_AGG(DISTINCT column_name, ',') AS aggregated_values FROM table_name;",
        "SELECT STRING_AGG(DISTINCT [column_name], ',') AS [aggregated_values] FROM [table_name]"
      ]
    },
    {
      title: 'fetch and offset',
      sql: [
        'SELECT * FROM transactions ORDER BY created_at OFFSET 20 ROWS FETCH NEXT 10 ROWS ONLY',
        'SELECT * FROM [transactions] ORDER BY [created_at] ASC OFFSET 20 ROWS FETCH NEXT 10 ROWS ONLY'
      ]
    },
    {
      title: 'subquery with alias in identifiers',
      sql: [
        'SELECT * FROM (SELECT * FROM [dummy_table]) AS [dummy_table_alias]',
        'SELECT * FROM (SELECT * FROM [dummy_table]) AS [dummy_table_alias]'
      ]
    },
    {
      title: 'varchar max',
      sql: [
        'CREATE TABLE [visits] ([url] varchar(max));',
        'CREATE TABLE [visits] ([url] VARCHAR(max))'
      ]
    },
    {
      title: 'varbinary max',
      sql: [
        'CREATE TABLE [visits] ([url] varbinary(max));',
        'CREATE TABLE [visits] ([url] VARBINARY(max))'
      ]
    },
    {
      title: 'table-valued function in from clause',
      sql: [
        "select * from dbo.fn_name(N'000')",
        "SELECT * FROM dbo.fn_name(N'000')"
      ]
    },
    {
      title: 'alter table add contraint default expr',
      sql: [
        'ALTER TABLE [dbo].[Employee] ADD CONSTRAINT [Employee_IsActive]  DEFAULT ((1)) FOR [IsActive]',
        'ALTER TABLE [dbo].[Employee] ADD CONSTRAINT [Employee_IsActive] DEFAULT ((1)) FOR [IsActive]'
      ]
    },
    {
      title: 'alter table add contraint default expr with values',
      sql: [
        'ALTER TABLE [dbo].[Employee] ADD CONSTRAINT [Employee_IsActive]  DEFAULT ((1)) FOR [IsActive] WITH VALUES',
        'ALTER TABLE [dbo].[Employee] ADD CONSTRAINT [Employee_IsActive] DEFAULT ((1)) FOR [IsActive] WITH VALUES'
      ]
    },
    {
      title: 'function within group',
      sql: [
        'SELECT mh.*, PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY daily_reach) OVER (PARTITION BY mh.ig_user_id) AS median_per_user FROM tableName',
        'SELECT [mh].*, PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY [daily_reach] ASC) OVER (PARTITION BY [mh].[ig_user_id]) AS [median_per_user] FROM [tableName]'
      ]
    },
    {
      title: 'ntext type',
      sql: [
        'CREATE TABLE [dbo].[Ordine]([NoteInvioEmail][ntext])',
        'CREATE TABLE [dbo].[Ordine] ([NoteInvioEmail] NTEXT)'
      ]
    },
    {
      title: 'Latin-1 Supplement as part of column name',
      sql: [
        `SELECT YEAR(DateTime) AS Year, FLOOR(Thickness_Avg/100.0) * 100 AS Thickness_Group_µm, COUNT(DISTINCT Coil_ID) AS Coil_Count
        FROM ValuesHSM_ExitIMS_PG WHERE Coil_ID IS NOT NULL GROUP BY YEAR(DateTime), FLOOR(Thickness_Avg/100.0) * 100
        ORDER BY Year, Thickness_Group_µm`,
        'SELECT YEAR([DateTime]) AS [Year], FLOOR([Thickness_Avg] / 100.0) * 100 AS [Thickness_Group_µm], COUNT(DISTINCT [Coil_ID]) AS [Coil_Count] FROM [ValuesHSM_ExitIMS_PG] WHERE [Coil_ID] IS NOT NULL GROUP BY YEAR([DateTime]), FLOOR([Thickness_Avg] / 100.0) * 100 ORDER BY [Year] ASC, [Thickness_Group_µm] ASC'
      ]
    },
  ]
  SQL_LIST.forEach(sqlInfo => {
    const { title, sql } = sqlInfo
    it(`should support ${title}`, () => {
      expect(getParsedSql(sql[0], tsqlOpt)).to.equal(sql[1])
    })
  })

  it('should support double-quoted data type names', () => {
    const sql = 'CREATE TABLE "Employees" ("EmployeeID" "int" IDENTITY (1, 1) NOT NULL, "Photo" "image" NULL, "Notes" "ntext" NULL, "Name" "nvarchar" (20))'
    expect(getParsedSql(sql)).to.equal('CREATE TABLE [Employees] ([EmployeeID] INT NOT NULL IDENTITY(1, 1), [Photo] image NULL, [Notes] NTEXT NULL, [Name] nvarchar(20))')
  })

  it('should support named and clustered inline column constraints', () => {
    const sql = 'CREATE TABLE t (id int NOT NULL IDENTITY(1,1) NOT FOR REPLICATION CONSTRAINT [PK_t] PRIMARY KEY CLUSTERED, code int CONSTRAINT UQ_code UNIQUE NONCLUSTERED, active bit NOT NULL CONSTRAINT [DF_t_active] DEFAULT ((1)), parent int CONSTRAINT FK_parent FOREIGN KEY REFERENCES t(id) ON DELETE NO ACTION)'
    const ast = parser.astify(sql, tsqlOpt)
    const [id, code, active, parent] = ast.create_definitions
    expect(id.primary_key).to.equal('primary key')
    expect(id.primary_key_options).to.eql({ constraint: { keyword: 'constraint', constraint: 'PK_t' }, index_type: 'clustered' })
    expect(code.unique).to.equal('unique')
    expect(active.default_val.constraint.constraint).to.equal('DF_t_active')
    expect(parent.reference_definition.constraint.constraint).to.equal('FK_parent')
    expect(getParsedSql(sql)).to.equal('CREATE TABLE [t] ([id] INT NOT NULL IDENTITY(1, 1) NOT FOR REPLICATION CONSTRAINT [PK_t] PRIMARY KEY CLUSTERED, [code] INT CONSTRAINT [UQ_code] UNIQUE NONCLUSTERED, [active] BIT NOT NULL CONSTRAINT [DF_t_active] DEFAULT (1), [parent] INT CONSTRAINT [FK_parent] FOREIGN KEY REFERENCES [t] ([id]) ON DELETE NO ACTION)')
  })

  it('should support column flags and persisted computed columns', () => {
    const sql = "CREATE TABLE t ([Guid] [uniqueidentifier] ROWGUIDCOL NOT NULL, d varbinary(max) FILESTREAM NULL, s int SPARSE NULL, [Ref] AS ('C' + CONVERT([varchar](10), [id])) PERSISTED NOT NULL)"
    expect(getParsedSql(sql)).to.equal("CREATE TABLE [t] ([Guid] UNIQUEIDENTIFIER ROWGUIDCOL NOT NULL, [d] VARBINARY(max) FILESTREAM NULL, [s] INT SPARSE NULL, [Ref] AS ('C' + CONVERT(varchar(10), [id])) PERSISTED NOT NULL)")
  })

  it('should support WITH CHECK and NOCHECK on ALTER TABLE constraints', () => {
    let sql = 'ALTER TABLE [dbo].[Orders]  WITH CHECK ADD  CONSTRAINT [FK_Orders_Customers] FOREIGN KEY([CustomerID])\nREFERENCES [dbo].[Customers] ([CustomerID])\nON DELETE CASCADE'
    const ast = parser.astify(sql, tsqlOpt)
    expect(ast.type).to.equal('alter')
    expect(ast.expr[0].action).to.equal('add')
    expect(ast.expr[0].create_definitions.constraint_type).to.equal('FOREIGN KEY')
    expect(getParsedSql(sql)).to.equal('ALTER TABLE [dbo].[Orders] WITH CHECK ADD CONSTRAINT [FK_Orders_Customers] FOREIGN KEY ([CustomerID]) REFERENCES [dbo].[Customers] ([CustomerID]) ON DELETE CASCADE')
    sql = 'ALTER TABLE o WITH NOCHECK ADD CONSTRAINT ck CHECK (a > 0)'
    expect(getParsedSql(sql)).to.equal('ALTER TABLE [o] WITH NOCHECK ADD CONSTRAINT [ck] CHECK ([a] > 0)')
    sql = 'ALTER TABLE [dbo].[Orders] CHECK CONSTRAINT [FK_Orders_Customers]'
    expect(parser.astify(sql, tsqlOpt).type).to.equal('alter')
    expect(getParsedSql(sql)).to.equal('ALTER TABLE [dbo].[Orders] CHECK CONSTRAINT [FK_Orders_Customers]')
    expect(getParsedSql('ALTER TABLE o NOCHECK CONSTRAINT ALL')).to.equal('ALTER TABLE [o] NOCHECK CONSTRAINT ALL')
    expect(getParsedSql('ALTER TABLE o WITH CHECK CHECK CONSTRAINT ALL')).to.equal('ALTER TABLE [o] WITH CHECK CHECK CONSTRAINT ALL')
  })

  it('should support UNIQUE combined with CLUSTERED or NONCLUSTERED indexes', () => {
    const sql = 'CREATE UNIQUE NONCLUSTERED INDEX [UX_Name] ON [dbo].[Customers] ([Name]) WHERE [Name] IS NOT NULL'
    const ast = parser.astify(sql, tsqlOpt)
    expect(ast.index_type).to.equal('unique')
    expect(ast.clustered).to.equal('nonclustered')
    expect(getParsedSql(sql)).to.equal('CREATE UNIQUE NONCLUSTERED INDEX [UX_Name] ON [dbo].[Customers] ([Name]) WHERE [Name] IS NOT NULL')
    expect(getParsedSql('CREATE UNIQUE CLUSTERED INDEX ix ON t (a DESC)')).to.equal('CREATE UNIQUE CLUSTERED INDEX [ix] ON [t] ([a] DESC)')
  })

  it('should support create sequence', () => {
    let sql = 'CREATE SEQUENCE [dbo].[OrderNo] AS [bigint] START WITH 1 INCREMENT BY 1'
    expect(parser.astify(sql, tsqlOpt).keyword).to.equal('sequence')
    expect(getParsedSql(sql)).to.equal('CREATE SEQUENCE [dbo].[OrderNo] AS BIGINT START WITH 1 INCREMENT BY 1')
    sql = 'CREATE SEQUENCE s AS int START WITH -5 INCREMENT BY -1 MINVALUE -100 MAXVALUE 100 NO CYCLE CACHE 10'
    expect(getParsedSql(sql)).to.equal('CREATE SEQUENCE [s] AS INT START WITH -5 INCREMENT BY -1 MINVALUE -100 MAXVALUE 100 NO CYCLE CACHE 10')
    expect(getParsedSql('CREATE SEQUENCE s START WITH 1 NO CACHE CYCLE NO MINVALUE')).to.equal('CREATE SEQUENCE [s] START WITH 1 NO CACHE CYCLE NO MINVALUE')
  })

  it('should support create type from a base type and as table', () => {
    let sql = 'CREATE TYPE [dbo].[Phone] FROM [varchar](20) NULL'
    const ast = parser.astify(sql, tsqlOpt)
    expect(ast.keyword).to.equal('type')
    expect(ast.name).to.eql({ schema: 'dbo', name: 'Phone' })
    expect(ast.base_type.dataType).to.equal('VARCHAR')
    expect(getParsedSql(sql)).to.equal('CREATE TYPE [dbo].[Phone] FROM VARCHAR(20) NULL')
    expect(getParsedSql('CREATE TYPE Flag FROM bit NOT NULL')).to.equal('CREATE TYPE [Flag] FROM BIT NOT NULL')
    sql = 'CREATE TYPE dbo.Ids AS TABLE ([Id] INT NOT NULL, PRIMARY KEY CLUSTERED ([Id]))'
    expect(getParsedSql(sql)).to.equal('CREATE TYPE [dbo].[Ids] AS TABLE ([Id] INT NOT NULL, PRIMARY KEY CLUSTERED ([Id]))')
  })

  it('should support transaction statements', () => {
    expect(parser.astify('BEGIN TRANSACTION', tsqlOpt).type).to.equal('transaction')
    expect(parser.astify('COMMIT', tsqlOpt).type).to.equal('transaction')
    expect(getParsedSql('BEGIN TRANSACTION;\nCREATE TABLE [a] ([id] int);\nCOMMIT;')).to.equal('BEGIN TRANSACTION ; CREATE TABLE [a] ([id] INT) ; COMMIT ;')
    expect(getParsedSql('BEGIN TRAN t1')).to.equal('BEGIN TRAN t1')
    expect(getParsedSql('ROLLBACK TRANSACTION @t')).to.equal('ROLLBACK TRANSACTION @t')
    expect(getParsedSql('SAVE TRAN sp1')).to.equal('SAVE TRAN sp1')
    expect(getParsedSql('COMMIT TRAN')).to.equal('COMMIT TRAN')
  })

  it('should support BEGIN END blocks', () => {
    let sql = "IF OBJECT_ID(N'[__EFMigrationsHistory]') IS NULL\nBEGIN\n    CREATE TABLE [__EFMigrationsHistory] (\n        [MigrationId] nvarchar(150) NOT NULL,\n        CONSTRAINT [PK___EFMigrationsHistory] PRIMARY KEY ([MigrationId])\n    );\nEND;"
    const ast = parser.astify(sql, tsqlOpt)
    expect(ast.type).to.equal('if')
    expect(ast.if_expr.type).to.equal('block')
    expect(ast.if_expr.body[0].type).to.equal('create')
    expect(getParsedSql(sql)).to.equal("IF OBJECT_ID(N'[__EFMigrationsHistory]') IS NULL BEGIN CREATE TABLE [__EFMigrationsHistory] ([MigrationId] NVARCHAR(150) NOT NULL, CONSTRAINT [PK___EFMigrationsHistory] PRIMARY KEY ([MigrationId])); END;")
    sql = "IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = 'a')\nBEGIN\n  CREATE TABLE a (id int)\n  CREATE INDEX ix ON a (id)\nEND\nELSE\nBEGIN\n  SELECT 1\nEND"
    expect(getParsedSql(sql)).to.equal("IF NOT EXISTS (SELECT 1 FROM [sys].[tables] WHERE [name] = 'a') BEGIN CREATE TABLE [a] ([id] INT); CREATE INDEX [ix] ON [a] ([id]); END ELSE BEGIN SELECT 1; END")
    expect(getParsedSql('BEGIN TRY BEGIN TRANSACTION; CREATE TABLE a (id int); COMMIT; END TRY')).to.equal('BEGIN TRY BEGIN TRANSACTION; CREATE TABLE [a] ([id] INT); COMMIT; END TRY')
  })

  it('should support statements without semicolon separators', () => {
    const sql = 'CREATE TABLE a (id int PRIMARY KEY)\nCREATE TABLE b (id int, a_id int)\nALTER TABLE b ADD CONSTRAINT fk_b_a FOREIGN KEY (a_id) REFERENCES a (id)'
    const ast = parser.astify(sql, tsqlOpt)
    expect(ast.map(stmt => stmt.type)).to.eql(['create', 'create', 'alter'])
    expect(getParsedSql(sql)).to.equal('CREATE TABLE [a] ([id] INT PRIMARY KEY) ; CREATE TABLE [b] ([id] INT, [a_id] INT) ; ALTER TABLE [b] ADD CONSTRAINT [fk_b_a] FOREIGN KEY ([a_id]) REFERENCES [a] ([id])')
  })

  it('should support positional exec arguments and exec of a string', () => {
    let sql = "EXEC sp_rename N'[Blogs].[Url]', N'Link', N'COLUMN';"
    const ast = parser.astify(sql, tsqlOpt)
    expect(ast.type).to.equal('exec')
    expect(ast.parameters.map(param => param.value.value)).to.eql(['[Blogs].[Url]', 'Link', 'COLUMN'])
    expect(getParsedSql(sql)).to.equal("EXEC [sp_rename] N'[Blogs].[Url]', N'Link', N'COLUMN'")
    sql = 'EXEC dbo.p 1, @x OUTPUT, @n = 2'
    expect(getParsedSql(sql)).to.equal('EXEC [dbo].[p] 1, @x OUTPUT, @n = 2')
    expect(getParsedSql("EXEC('SELECT 1')")).to.equal("EXEC ('SELECT 1')")
    expect(getParsedSql('EXECUTE (@sql)')).to.equal('EXECUTE (@sql)')
  })

  it('should support create schema authorization', () => {
    const sql = 'CREATE SCHEMA [sales] AUTHORIZATION [dbo]'
    const ast = parser.astify(sql, tsqlOpt)
    expect(ast.keyword).to.equal('schema')
    expect(ast.create_definitions[0]).to.eql({ keyword: 'authorization', value: { type: 'default', value: 'dbo' } })
    expect(getParsedSql(sql)).to.equal('CREATE SCHEMA sales AUTHORIZATION dbo')
  })

  it('should support set identity_insert and session options', () => {
    const sql = 'SET IDENTITY_INSERT [dbo].[Emp] ON'
    const ast = parser.astify(sql, tsqlOpt)
    expect(ast.type).to.equal('set')
    expect(ast.keyword).to.equal('identity_insert')
    expect(getParsedSql(sql)).to.equal('SET IDENTITY_INSERT [dbo].[Emp] ON')
    expect(getParsedSql('SET IDENTITY_INSERT Emp OFF')).to.equal('SET IDENTITY_INSERT [Emp] OFF')
    expect(parser.astify('SET ANSI_NULL_DFLT_ON ON', tsqlOpt).type).to.equal('set')
    expect(getParsedSql('SET NUMERIC_ROUNDABORT OFF')).to.equal('SET NUMERIC_ROUNDABORT OFF')
  })

  it('should support inline table and column indexes', () => {
    const sql = 'CREATE TABLE t2 (a int NOT NULL INDEX ix_a1, b int INDEX ix_b1 NONCLUSTERED UNIQUE, INDEX ix_a NONCLUSTERED (a DESC, b), INDEX ix_b UNIQUE CLUSTERED ([b]) WITH (FILLFACTOR = 80) ON [PRIMARY])'
    const ast = parser.astify(sql, tsqlOpt)
    const [a, b, ixA, ixB] = ast.create_definitions
    expect(a.inline_index.index).to.equal('ix_a1')
    expect(b.unique).to.equal('unique')
    expect(ixA.resource).to.equal('index')
    expect(ixA.index_type).to.eql({ keyword: 'nonclustered' })
    expect(ixB.index_type).to.eql({ keyword: 'unique clustered' })
    expect(getParsedSql(sql)).to.equal('CREATE TABLE [t2] ([a] INT NOT NULL INDEX ix_a1, [b] INT UNIQUE INDEX ix_b1 NONCLUSTERED, INDEX ix_a NONCLUSTERED ([a] DESC, [b]), INDEX ix_b UNIQUE CLUSTERED ([b]) WITH (FILLFACTOR = 80) ON [PRIMARY])')
  })

  it('should support temporal tables and table WITH options', () => {
    let sql = 'CREATE TABLE dbo.Emp (Id int NOT NULL PRIMARY KEY CLUSTERED, ValidFrom datetime2 GENERATED ALWAYS AS ROW START HIDDEN NOT NULL, ValidTo datetime2 GENERATED ALWAYS AS ROW END NOT NULL, PERIOD FOR SYSTEM_TIME (ValidFrom, ValidTo)) WITH (SYSTEM_VERSIONING = ON (HISTORY_TABLE = dbo.EmpHistory, HISTORY_RETENTION_PERIOD = 6 MONTHS))'
    const ast = parser.astify(sql, tsqlOpt)
    expect(ast.create_definitions[1].generated).to.eql({ type: 'generated', value: 'generated always as row start', storage_type: 'hidden' })
    expect(ast.create_definitions[3].resource).to.equal('period')
    expect(getParsedSql(sql)).to.equal('CREATE TABLE [dbo].[Emp] ([Id] INT NOT NULL PRIMARY KEY CLUSTERED, [ValidFrom] DATETIME2 GENERATED ALWAYS AS ROW START HIDDEN NOT NULL, [ValidTo] DATETIME2 GENERATED ALWAYS AS ROW END NOT NULL, PERIOD FOR SYSTEM_TIME ([ValidFrom], [ValidTo])) WITH (SYSTEM_VERSIONING = ON (HISTORY_TABLE = [dbo].[EmpHistory], HISTORY_RETENTION_PERIOD = 6 MONTHS))')
    sql = 'CREATE TABLE [dbo].[x] ([a] [int] NULL) ON [PRIMARY] WITH (DATA_COMPRESSION = PAGE)'
    expect(getParsedSql(sql)).to.equal('CREATE TABLE [dbo].[x] ([a] INT NULL) ON [PRIMARY] WITH (DATA_COMPRESSION = PAGE)')
    expect(getParsedSql('ALTER TABLE x SET (SYSTEM_VERSIONING = ON (HISTORY_TABLE = dbo.h))')).to.equal('ALTER TABLE [x] SET (SYSTEM_VERSIONING = ON (HISTORY_TABLE = [dbo].[h]))')
    expect(getParsedSql('ALTER TABLE dbo.Emp ADD PERIOD FOR SYSTEM_TIME (ValidFrom, ValidTo)')).to.equal('ALTER TABLE [dbo].[Emp] ADD PERIOD FOR SYSTEM_TIME ([ValidFrom], [ValidTo])')
  })

  it('should support ALTER TABLE action lists, IF EXISTS drops and constraint storage options', () => {
    let sql = 'ALTER TABLE t ADD a int NULL, b int NULL, CONSTRAINT ck CHECK (a > 0)'
    const ast = parser.astify(sql, tsqlOpt)
    expect(ast.expr.map(action => [action.action, action.resource])).to.eql([['add', 'column'], ['add', 'column'], ['add', 'constraint']])
    expect(getParsedSql(sql)).to.equal('ALTER TABLE [t] ADD [a] INT NULL, [b] INT NULL, CONSTRAINT [ck] CHECK ([a] > 0)')
    expect(getParsedSql('ALTER TABLE t DROP CONSTRAINT IF EXISTS [FK_x]')).to.equal('ALTER TABLE [t] DROP CONSTRAINT IF EXISTS [FK_x]')
    expect(getParsedSql('ALTER TABLE t DROP COLUMN IF EXISTS a, b')).to.equal('ALTER TABLE [t] DROP COLUMN IF EXISTS [a], [b]')
    expect(getParsedSql('ALTER TABLE t DROP CONSTRAINT a, CONSTRAINT IF EXISTS b, COLUMN c')).to.equal('ALTER TABLE [t] DROP CONSTRAINT [a], CONSTRAINT IF EXISTS [b], COLUMN [c]')
    sql = 'ALTER TABLE [dbo].[x] ADD CONSTRAINT [UQ_x] UNIQUE NONCLUSTERED ([a] ASC) WITH (PAD_INDEX = OFF) ON [PRIMARY]'
    expect(getParsedSql(sql)).to.equal('ALTER TABLE [dbo].[x] ADD CONSTRAINT [UQ_x] UNIQUE NONCLUSTERED ([a] ASC) WITH (PAD_INDEX = OFF) ON [PRIMARY]')
    sql = 'ALTER TABLE t ADD CONSTRAINT FK FOREIGN KEY (a) REFERENCES u (a) ON UPDATE CASCADE NOT FOR REPLICATION'
    expect(getParsedSql(sql)).to.equal('ALTER TABLE [t] ADD CONSTRAINT [FK] FOREIGN KEY ([a]) REFERENCES [u] ([a]) ON UPDATE CASCADE NOT FOR REPLICATION')
    expect(getParsedSql('CREATE TABLE t (a int, CONSTRAINT pk PRIMARY KEY (a) ON [PRIMARY])')).to.equal('CREATE TABLE [t] ([a] INT, CONSTRAINT [pk] PRIMARY KEY ([a]) ON [PRIMARY])')
  })

  it('should support dropping indexes, routines, types, schemas and sequences', () => {
    expect(getParsedSql('DROP INDEX IF EXISTS ix ON dbo.t')).to.equal('DROP INDEX IF EXISTS [ix] ON [dbo].[t]')
    expect(parser.astify('DROP PROCEDURE IF EXISTS dbo.p', tsqlOpt).keyword).to.equal('procedure')
    expect(getParsedSql('DROP PROCEDURE IF EXISTS dbo.p')).to.equal('DROP PROCEDURE IF EXISTS [dbo].[p]')
    expect(getParsedSql('DROP PROC p')).to.equal('DROP PROCEDURE [p]')
    expect(getParsedSql('DROP FUNCTION IF EXISTS dbo.f, dbo.g')).to.equal('DROP FUNCTION IF EXISTS [dbo].[f], [dbo].[g]')
    expect(getParsedSql('DROP TYPE IF EXISTS dbo.Phone')).to.equal('DROP TYPE IF EXISTS [dbo].[Phone]')
    expect(getParsedSql('DROP SCHEMA IF EXISTS [x]')).to.equal('DROP SCHEMA IF EXISTS [x]')
    expect(getParsedSql('DROP SEQUENCE dbo.s')).to.equal('DROP SEQUENCE [dbo].[s]')
  })

  it('should keep procedure, function and trigger bodies as one statement', () => {
    let sql = 'CREATE OR ALTER PROCEDURE dbo.GetEmp @Id int AS BEGIN SET NOCOUNT ON; SELECT * FROM dbo.Emp WHERE Id = @Id; END'
    const ast = parser.astify(sql, tsqlOpt)
    expect(ast.type).to.equal('create')
    expect(ast.keyword).to.equal('procedure')
    expect(ast.name).to.eql({ schema: 'dbo', name: 'GetEmp' })
    expect(getParsedSql(sql)).to.equal('CREATE OR ALTER PROCEDURE [dbo].[GetEmp] @Id int AS BEGIN SET NOCOUNT ON; SELECT * FROM dbo.Emp WHERE Id = @Id; END')
    sql = 'CREATE FUNCTION dbo.f (@a int) RETURNS int AS BEGIN RETURN @a + 1 END\nGO\nCREATE TABLE t (a int)'
    const goAst = parser.astify(sql, tsqlOpt)
    expect(goAst.ast.keyword).to.equal('function')
    expect(goAst.go_next.ast.keyword).to.equal('table')
    expect(getParsedSql(sql)).to.equal('CREATE FUNCTION [dbo].[f] (@a int) RETURNS int AS BEGIN RETURN @a + 1 END GO CREATE TABLE [t] ([a] INT)')
    expect(getParsedSql('CREATE TRIGGER trg ON dbo.Emp AFTER INSERT AS SET NOCOUNT ON')).to.equal('CREATE TRIGGER [trg] ON dbo.Emp AFTER INSERT AS SET NOCOUNT ON')
  })

  it('should keep security, database and maintenance statements as utility statements', () => {
    let sql = 'GRANT SELECT, INSERT ON dbo.Emp TO [app_user]'
    const ast = parser.astify(sql, tsqlOpt)
    expect(ast.type).to.equal('utility')
    expect(ast.keyword).to.equal('grant')
    expect(getParsedSql(sql)).to.equal(sql)
    sql = 'ALTER AUTHORIZATION ON SCHEMA::[sales] TO [dbo]'
    expect(parser.astify(sql, tsqlOpt).keyword).to.equal('alter authorization')
    expect(getParsedSql(sql)).to.equal(sql)
    expect(parser.astify('CREATE STATISTICS st_x ON dbo.Emp (Id)', tsqlOpt).keyword).to.equal('create statistics')
    expect(getParsedSql("PRINT 'a;b'; SELECT 1")).to.equal("PRINT 'a;b' ; SELECT 1")
    expect(parser.astify('UPDATE t SET a = 1', tsqlOpt).type).to.equal('update')
  })

  it('should only fall back to procedural assignments after an explicit separator', () => {
    expect(() => parser.astify('CREATE TABLE t (id int NOT NULL) ON ps_date garbage', tsqlOpt)).to.throw()
    expect(parser.astify('CREATE TABLE a (id int)\nCREATE TABLE b (id int)', tsqlOpt).map(stmt => stmt.keyword)).to.eql(['table', 'table'])
  })

  it('should support filegroup and partition scheme storage on create table', () => {
    expect(getParsedSql('CREATE TABLE t (id int NOT NULL) ON ps_date (id)')).to.equal('CREATE TABLE [t] ([id] INT NOT NULL) ON [ps_date] ([id])')
    expect(getParsedSql('CREATE TABLE t (id int) ON [PRIMARY] TEXTIMAGE_ON [PRIMARY] FILESTREAM_ON fs')).to.equal('CREATE TABLE [t] ([id] INT) ON [PRIMARY] TEXTIMAGE_ON [PRIMARY] FILESTREAM_ON [fs]')
    expect(getParsedSql('CREATE TABLE t (id int) ON PRIMARY')).to.equal('CREATE TABLE [t] ([id] INT) ON [PRIMARY]')
  })

  it('should support typed xml columns', () => {
    const sql = 'CREATE TABLE t ([x] [xml](CONTENT [dbo].[schema]) NULL, y xml(s))'
    const ast = parser.astify(sql, tsqlOpt)
    expect(ast.create_definitions[0].definition.dataType).to.equal('XML')
    expect(ast.create_definitions[0].definition.xml_schema).to.eql({ keyword: 'content', schema: 'dbo', name: 'schema' })
    expect(getParsedSql(sql)).to.equal('CREATE TABLE [t] ([x] XML(CONTENT [dbo].[schema]) NULL, [y] XML([s]))')
  })

  it('should support dynamic data masking on columns', () => {
    const sql = "CREATE TABLE t (a varchar(max) MASKED WITH (FUNCTION = 'default()') NULL)"
    expect(parser.astify(sql, tsqlOpt).create_definitions[0].masked.function.value).to.equal('default()')
    expect(getParsedSql(sql)).to.equal("CREATE TABLE [t] ([a] VARCHAR(max) MASKED WITH (FUNCTION = 'default()') NULL)")
  })

  it('should support columnstore indexes', () => {
    let sql = 'CREATE CLUSTERED COLUMNSTORE INDEX cci ON dbo.Fact'
    const ast = parser.astify(sql, tsqlOpt)
    expect(ast.columnstore).to.equal('columnstore')
    expect(ast.index_columns).to.eql([])
    expect(getParsedSql(sql)).to.equal('CREATE CLUSTERED COLUMNSTORE INDEX [cci] ON [dbo].[Fact]')
    sql = 'CREATE NONCLUSTERED COLUMNSTORE INDEX ncci ON dbo.Fact (a, b) WITH (DROP_EXISTING = OFF)'
    expect(getParsedSql(sql)).to.equal('CREATE NONCLUSTERED COLUMNSTORE INDEX [ncci] ON [dbo].[Fact] ([a], [b]) WITH (DROP_EXISTING = OFF)')
  })

  it('should support SET @variable assignments and ALTER SCHEMA TRANSFER', () => {
    const sql = "DECLARE @description AS sql_variant;\nSET @description = N'Blog posts';\nEXEC sp_addextendedproperty 'MS_Description', @description, 'SCHEMA', @defaultSchema, 'TABLE', N'Blogs';"
    const ast = parser.astify(sql, tsqlOpt)
    expect(ast.map(stmt => stmt.type)).to.eql(['declare', 'set', 'exec'])
    expect(ast[1].expr[0].left.name).to.equal('description')
    expect(getParsedSql(sql)).to.equal("DECLARE @description AS sql_variant ; SET @description = N'Blog posts' ; EXEC [sp_addextendedproperty] 'MS_Description', @description, 'SCHEMA', @defaultSchema, 'TABLE', N'Blogs'")
    expect(getParsedSql('SET @n += 1')).to.equal('SET @n += 1')
    expect(parser.astify('ALTER SCHEMA x TRANSFER dbo.y', tsqlOpt).keyword).to.equal('alter schema')
  })
})
