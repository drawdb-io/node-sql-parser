const { expect } = require('chai');
const Parser = require('../src/parser').default

describe('sqlite', () => {
  const parser = new Parser();
  const DEFAULT_OPT =  { database: 'sqlite' }

  function getParsedSql(sql, opt = DEFAULT_OPT) {
    const ast = parser.astify(sql, opt);
    return parser.sqlify(ast, opt);
  }

  it('should support analyze', () => {
    const sql = 'analyze schemaName.tableName'
    expect(getParsedSql(sql)).to.be.equal('ANALYZE "schemaName"."tableName"')
  })

  it('should support attach', () => {
    const sql = "attach database 'c:\sqlite\db\contacts.db' as contacts;"
    expect(getParsedSql(sql)).to.be.equal(`ATTACH DATABASE 'c:sqlitedbcontacts.db' AS "contacts"`)
  })

  it('should support json function in from clause', () => {
    const sql = `SELECT json_extract(value, '$.id') AS author_id
    FROM
        post,
        json_each(post.author, '$')
    GROUP BY
        author_id;`
    expect(getParsedSql(sql)).to.be.equal(`SELECT json_extract("value", '$.id') AS "author_id" FROM "post", json_each("post"."author", '$') GROUP BY "author_id"`)
  })

  it('should support || in where clause', () => {
    const sql = `SELECT *
    FROM
        pets
        LEFT JOIN(
            SELECT * FROM user
            WHERE user.name = "pepe" || "rone"
        ) u ON pets.owner = u.id
    GROUP BY pets.id;`
    expect(getParsedSql(sql)).to.be.equal('SELECT * FROM "pets" LEFT JOIN (SELECT * FROM "user" WHERE "user"."name" = "pepe" || "rone") AS "u" ON "pets"."owner" = "u"."id" GROUP BY "pets"."id"')
  })

  it('should support or combine with )', () => {
    let sql = `SELECT *
    FROM
        pets
        LEFT JOIN(
            SELECT * FROM user
            WHERE user.code = UPPER("test")
            OR user.name = "pepe") u ON pets.owner = u.id
    GROUP BY pets.id;`
    expect(getParsedSql(sql)).to.be.equal('SELECT * FROM "pets" LEFT JOIN (SELECT * FROM "user" WHERE "user"."code" = UPPER("test") OR "user"."name" = "pepe") AS "u" ON "pets"."owner" = "u"."id" GROUP BY "pets"."id"')
    sql = `SELECT *
    FROM
        pets
        LEFT JOIN(
            SELECT * FROM user
            WHERE user.name = "pepe" || "rone"
            OR user.code = UPPER("test")
            OR user.code = UPPER("more_test")
        ) u ON pets.owner = u.id
    GROUP BY pets.id;`
    expect(getParsedSql(sql)).to.be.equal('SELECT * FROM "pets" LEFT JOIN (SELECT * FROM "user" WHERE "user"."name" = "pepe" || "rone" OR "user"."code" = UPPER("test") OR "user"."code" = UPPER("more_test")) AS "u" ON "pets"."owner" = "u"."id" GROUP BY "pets"."id"')
  })

  it('should support json as function name', () => {
    const sql = `SELECT
      id,
      json_object(
          'hasGeometry',
          CASE
              WHEN json_extract(floor.rect, '$') IS '{"boundariesList":[]}' THEN json('false')
              ELSE json('true')
          END
      ) as "metadata"
  FROM
      floor
  WHERE
    floor.id = 1;`
    expect(getParsedSql(sql)).to.be.equal(`SELECT "id", json_object('hasGeometry', CASE WHEN json_extract("floor"."rect", '$') IS '{"boundariesList":[]}' THEN json('false') ELSE json('true') END) AS "metadata" FROM "floor" WHERE "floor"."id" = 1`)
  })

  it('should support glob operator', () => {
    const sql = "SELECT device.id FROM device WHERE device.model GLOB '*XYZ';"
    expect(getParsedSql(sql)).to.be.equal(`SELECT "device"."id" FROM "device" WHERE "device"."model" GLOB '*XYZ'`)
  })

  it('should support create table...as', () => {
    const sql = `CREATE TABLE IF NOT EXISTS stg_devices AS SELECT * FROM devices WHERE 1 = 0;`
    expect(getParsedSql(sql)).to.be.equal('CREATE TABLE IF NOT EXISTS "stg_devices" AS SELECT * FROM "devices" WHERE 1 = 0')
  })

  it('should support escape single quote', () => {
    const sql = "SELECT name, 'doesn''t smoke' FROM people WHERE name = 'John';"
    expect(getParsedSql(sql)).to.be.equal(`SELECT "name", 'doesn''t smoke' FROM "people" WHERE "name" = 'John'`)
  })

  it('should support create with autoincrement, boolean type and definition could be empty', () => {
    let sql = 'CREATE TABLE `foobar1` (`id` integer not null primary key autoincrement, `name` varchar(255), `batch` boolean, `migration_time` datetime)'
    expect(getParsedSql(sql)).to.be.equal('CREATE TABLE "foobar1" ("id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT, "name" VARCHAR(255), "batch" BOOLEAN, "migration_time" DATETIME)')
    sql = 'CREATE TABLE sqlite_stat4(tbl,idx,neq,nlt,ndlt,sample)'
    expect(getParsedSql(sql)).to.be.equal('CREATE TABLE "sqlite_stat4" ("tbl", "idx", "neq", "nlt", "ndlt", "sample")')
  })

  it('should support with clause table name', () => {
    const sql = 'with `e` as (select * from employees) SELECT name,`e`.`hired_on` FROM `e`'
    expect(getParsedSql(sql)).to.be.equal('WITH "e" AS (SELECT * FROM "employees") SELECT "name", "e"."hired_on" FROM "e"')
  })

  it('should support blob type', () => {
    const sql = `CREATE TABLE "session_caches" (
      "service_name"	TEXT NOT NULL,
      "session_data"	BLOB NOT NULL,
      "expires_at"	INTEGER,
      PRIMARY KEY("service_name","expires_at")
    )`
    expect(getParsedSql(sql)).to.be.equal('CREATE TABLE "session_caches" ("service_name" TEXT NOT NULL, "session_data" BLOB NOT NULL, "expires_at" INTEGER, PRIMARY KEY ("service_name", "expires_at"))')
  })
  it('should support missing number after dot in number', () => {
    const sql = 'select count(*)*1. from abc'
    expect(getParsedSql(sql)).to.be.equal('SELECT COUNT(*) * 1 FROM "abc"')
  })
  it('should support create trigger', () => {
    let sql = `CREATE TRIGGER update_customer_address UPDATE OF address ON customers
    BEGIN
      UPDATE orders SET address = new.address WHERE customer_name = old.name;
    END;`
    expect(getParsedSql(sql)).to.be.equal('CREATE TRIGGER "update_customer_address" UPDATE OF "address" ON "customers" BEGIN UPDATE "orders" SET "address" = "new"."address" WHERE "customer_name" = "old"."name" ; END')
  })

  it('should support union', () => {
    let sql = `SELECT * FROM a UNION SELECT * FROM b`
    expect(getParsedSql(sql)).to.be.equal('SELECT * FROM "a" UNION SELECT * FROM "b"')

    sql = `SELECT * FROM a UNION ALL SELECT * FROM b`
    expect(getParsedSql(sql)).to.be.equal('SELECT * FROM "a" UNION ALL SELECT * FROM "b"')

    sql = `SELECT * FROM a UNION DISTINCT SELECT * FROM b`
    expect(getParsedSql(sql)).to.be.equal('SELECT * FROM "a" UNION DISTINCT SELECT * FROM "b"')
  })

  it('should support keyword as column name in sql', () => {
    let sql = 'CREATE TABLE IF NOT EXISTS "Test" (Id INTEGER NOT NULL PRIMARY KEY UNIQUE, like TEXT NOT NULL, Difficulty TEXT, percent real, PRIMARY KEY(Id));'
    expect(getParsedSql(sql)).to.be.equal('CREATE TABLE IF NOT EXISTS "Test" ("Id" INTEGER NOT NULL PRIMARY KEY UNIQUE, "like" TEXT NOT NULL, "Difficulty" TEXT, "percent" REAL, PRIMARY KEY ("Id"))')
    sql = "SELECT * from tb WHERE NOT EXISTS (SELECT * FROM tb WHERE field1 = 'c' AND field2 = d)"
    expect(getParsedSql(sql)).to.be.equal(`SELECT * FROM "tb" WHERE NOT EXISTS (SELECT * FROM "tb" WHERE "field1" = 'c' AND "field2" = "d")`)
    sql = 'SELECT * FROM tb WHERE key="foo"'
    expect(getParsedSql(sql)).to.be.equal('SELECT * FROM "tb" WHERE "key" = "foo"')
    sql = 'SELECT column_name from table_name where type= "abc"'
    expect(getParsedSql(sql)).to.be.equal('SELECT "column_name" FROM "table_name" WHERE "type" = "abc"')
    sql = "SELECT partition from table_name where partition like '%'"
    expect(getParsedSql(sql)).to.be.equal(`SELECT "partition" FROM "table_name" WHERE "partition" LIKE '%'`)
    sql = `SELECT "m"."model_family", COUNT(*) AS "total_mentions" FROM "brand_mentions" AS "bm" INNER JOIN "model_responses" AS "mr" ON "bm"."response_id" = "mr"."response_id" INNER JOIN "models" AS "m" ON "mr"."model_id" = "m"."model_id" WHERE "bm"."brand_name" = 'ketch' AND "m"."model_family" IN ('a', 'b', 'c') AND "mr"."error_occurred" = 0 GROUP BY "m"."model_family" LIMIT 100`
    expect(getParsedSql(sql)).to.be.equal(`SELECT "m"."model_family", COUNT(*) AS "total_mentions" FROM "brand_mentions" AS "bm" INNER JOIN "model_responses" AS "mr" ON "bm"."response_id" = "mr"."response_id" INNER JOIN "models" AS "m" ON "mr"."model_id" = "m"."model_id" WHERE "bm"."brand_name" = 'ketch' AND "m"."model_family" IN ('a', 'b', 'c') AND "mr"."error_occurred" = 0 GROUP BY "m"."model_family" LIMIT 100`)
  })

  it('should support sqlify autoincrement to other db', () => {
    let sql = 'CREATE TABLE IF NOT EXISTS "SampleTable" ( "ID" INTEGER NOT NULL  PRIMARY KEY AUTOINCREMENT UNIQUE, "Name" TEXT NOT NULL);'
    let ast = parser.astify(sql, DEFAULT_OPT)
    expect(parser.sqlify(ast, { database: 'mariadb'})).to.be.equal('CREATE TABLE IF NOT EXISTS `SampleTable` (`ID` INTEGER NOT NULL AUTO_INCREMENT PRIMARY KEY UNIQUE, `Name` TEXT NOT NULL)')
    sql = ' CREATE TABLE `Test` (  `id` int(11) NOT NULL,  `name` varchar(255) COLLATE utf8mb4_unicode_520_ci NOT NULL,  PRIMARY KEY (`id`),  UNIQUE KEY `name` (`name`));'
    ast = parser.astify(sql, { database: 'mariadb' })
    expect(parser.sqlify(ast, DEFAULT_OPT)).to.be.equal('CREATE TABLE "Test" ("id" INT(11) NOT NULL, "name" VARCHAR(255) NOT NULL, PRIMARY KEY ("id"), UNIQUE ("name"))')
    sql = `SELECT
          b.brand_name,
          p.prompt_text,
          m.model_name,
          mr.brand_visibility_score,
          AVG(mr.brand_visibility_score) OVER (PARTITION BY b.brand_name) as avg_brand_visibility,
          AVG(mr.brand_visibility_score) OVER (PARTITION BY m.model_name) as avg_model_visibility,
          AVG(mr.brand_visibility_score) OVER (PARTITION BY p.prompt_id) as avg_prompt_visibility
      FROM model_responses mr
      INNER JOIN experiment_runs er ON mr.run_id = er.run_id
      INNER JOIN brands b ON er.brand_id = b.brand_id
      INNER JOIN models m ON mr.model_id = m.model_id
      INNER JOIN prompts p ON mr.prompt_id = p.prompt_id
      WHERE b.brand_name IN ('prod1', 'prod2', 'prod3')
          AND mr.error_occurred = 0
      ORDER BY b.brand_name, mr.brand_visibility_score DESC, m.model_name, p.prompt_text
      LIMIT 100`
    expect(getParsedSql(sql)).to.be.equal(`SELECT "b"."brand_name", "p"."prompt_text", "m"."model_name", "mr"."brand_visibility_score", AVG("mr"."brand_visibility_score") OVER (PARTITION BY "b"."brand_name" ) AS "avg_brand_visibility", AVG("mr"."brand_visibility_score") OVER (PARTITION BY "m"."model_name" ) AS "avg_model_visibility", AVG("mr"."brand_visibility_score") OVER (PARTITION BY "p"."prompt_id" ) AS "avg_prompt_visibility" FROM "model_responses" AS "mr" INNER JOIN "experiment_runs" AS "er" ON "mr"."run_id" = "er"."run_id" INNER JOIN "brands" AS "b" ON "er"."brand_id" = "b"."brand_id" INNER JOIN "models" AS "m" ON "mr"."model_id" = "m"."model_id" INNER JOIN "prompts" AS "p" ON "mr"."prompt_id" = "p"."prompt_id" WHERE "b"."brand_name" IN ('prod1', 'prod2', 'prod3') AND "mr"."error_occurred" = 0 ORDER BY "b"."brand_name" ASC, "mr"."brand_visibility_score" DESC, "m"."model_name" ASC, "p"."prompt_text" ASC LIMIT 100`)
  })

  it('should support create or drop view', () => {
    let sql = 'create view v1 as select * from t1'
    expect(getParsedSql(sql)).to.be.equal('CREATE VIEW "v1" AS SELECT * FROM "t1"')
    sql = 'create temp view if not exists s.v1(a, b, c) as select * from t1'
    expect(getParsedSql(sql)).to.be.equal('CREATE TEMP VIEW IF NOT EXISTS "s"."v1" ("a", "b", "c") AS SELECT * FROM "t1"')
    sql = 'DROP VIEW IF EXISTS view_name;',
    expect(getParsedSql(sql)).to.be.equal('DROP VIEW IF EXISTS "view_name"')
  })

  it('should create table and alter table', () => {
  let sql = `CREATE TABLE IF NOT EXISTS posts (
      user_id INTEGER NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(user_id)
    ) WITHOUT ROWID;
    `
    expect(getParsedSql(sql)).to.be.equal('CREATE TABLE IF NOT EXISTS "posts" ("user_id" INTEGER NOT NULL, FOREIGN KEY ("user_id") REFERENCES "users" ("user_id")) WITHOUT ROWID')
    sql = 'CREATE TABLE users (age INTEGER CHECK(age >= 18)) STRICT, WITHOUT ROWID;'
    expect(getParsedSql(sql)).to.be.equal('CREATE TABLE "users" ("age" INTEGER CHECK ("age" >= 18)) STRICT, WITHOUT ROWID')
    sql = 'ALTER TABLE customers RENAME COLUMN age TO customer_age;'
    expect(getParsedSql(sql)).to.be.equal('ALTER TABLE "customers" RENAME COLUMN "age" TO "customer_age"')
  })

  it('should support double equal', () => {
    const sql = "SELECT * FROM sqlite_master WHERE name == 'test'"
    expect(getParsedSql(sql)).to.be.equal(`SELECT * FROM "sqlite_master" WHERE "name" == 'test'`)
  })

  it('should support subquery', () => {
    const sql = `SELECT SUM("Hours Spent") AS "Total Hours"
      FROM "Work_Records"
      WHERE "Partner ID" =
        (SELECT "Partner ID"
        FROM "Employees"
        WHERE "Firstname" = 'John' AND "Lastname" = 'Smith')
    `
    expect(getParsedSql(sql)).to.be.equal(`SELECT SUM("Hours Spent") AS "Total Hours" FROM "Work_Records" WHERE "Partner ID" = (SELECT "Partner ID" FROM "Employees" WHERE "Firstname" = 'John' AND "Lastname" = 'Smith')`)
  })
  it('should support create index', () => {
    let sql = 'CREATE INDEX visits_url_index ON visits (url);'
    expect(getParsedSql(sql)).to.be.equal('CREATE INDEX "visits_url_index" ON "visits" ("url")')
    sql = 'CREATE INDEX if not exists schema_name.visits_url_index ON visits (url collate cn asc) where id > 10;'
    expect(getParsedSql(sql)).to.be.equal('CREATE INDEX IF NOT EXISTS "schema_name"."visits_url_index" ON "visits" ("url" COLLATE cn ASC) WHERE "id" > 10')
  })
  it('should support constraint in create table', () => {
    const sql = `CREATE TABLE IF NOT EXISTS "__EFMigrationsHistory" (
        "MigrationId" TEXT NOT NULL CONSTRAINT "PK___EFMigrationsHistory" PRIMARY KEY,
        "ProductVersion" TEXT NOT NULL
    );`
    expect(getParsedSql(sql)).to.be.equal(`CREATE TABLE IF NOT EXISTS "__EFMigrationsHistory" ("MigrationId" TEXT NOT NULL CONSTRAINT "PK___EFMigrationsHistory" PRIMARY KEY, "ProductVersion" TEXT NOT NULL)`)
  })

  it('should support INSERT ... RETURNING *', () => {
    let sql = `INSERT INTO users (email) VALUES (?) RETURNING *`
    expect(getParsedSql(sql)).to.be.equal(`INSERT INTO "users" (email) VALUES (?) RETURNING *`)
    sql = `INSERT INTO users VALUES (2, "example", "example@example.com") RETURNING *;`
    expect(getParsedSql(sql)).to.be.equal(`INSERT INTO "users" VALUES (2,"example","example@example.com") RETURNING *`)
  })
  it('should support INSERT ... RETURNING specific columns', () => {
    let sql = `INSERT INTO users (email) VALUES (?) RETURNING id, email as email_address`
    expect(getParsedSql(sql)).to.be.equal(`INSERT INTO "users" (email) VALUES (?) RETURNING "id", "email" AS "email_address"`)
    sql = `INSERT INTO users VALUES (2, "example", "example@example.com") RETURNING id, email;`
    expect(getParsedSql(sql)).to.be.equal(`INSERT INTO "users" VALUES (2,"example","example@example.com") RETURNING "id", "email"`)
  })
  it('should support UPDATE ... RETURNING *', () => {
    const sql = `UPDATE users SET email = ? RETURNING *`
    expect(getParsedSql(sql)).to.be.equal(`UPDATE "users" SET "email" = ? RETURNING *`)
  })
  it('should support UPDATE ... RETURNING specific columns', () => {
    const sql = `UPDATE users SET email = ? RETURNING id, email as email_address`
    expect(getParsedSql(sql)).to.be.equal(`UPDATE "users" SET "email" = ? RETURNING "id", "email" AS "email_address"`)
  })
  it('should support DELETE ... RETURNING *', () => {
    const sql = `DELETE FROM users WHERE last_login > ? RETURNING *`
    expect(getParsedSql(sql)).to.be.equal(`DELETE FROM "users" WHERE "last_login" > ? RETURNING *`)
  })
  it('should support DELETE ... RETURNING *', () => {
    const sql = `DELETE FROM users WHERE last_login > ? RETURNING id, email as email_address`
    expect(getParsedSql(sql)).to.be.equal(`DELETE FROM "users" WHERE "last_login" > ? RETURNING "id", "email" AS "email_address"`)
  })
  it('should support insert or replace', () => {
    const keywords = ['ABORT', 'FAIL', 'IGNORE', 'REPLACE', 'ROLLBACK']
    keywords.forEach(keyword => {
      const sql = `INSERT OR ${keyword} INTO test (category) VALUES ('Infra, Layer1, DePIN')`
      expect(getParsedSql(sql)).to.be.equal(`INSERT OR ${keyword} INTO "test" (category) VALUES ('Infra, Layer1, DePIN')`)
    })
  })
  it('should support LIKE with ESCAPE', () => {
    const sql = `SELECT * FROM table_name WHERE column_name LIKE '%pattern%' ESCAPE '\'`
    expect(getParsedSql(sql)).to.be.equal(`SELECT * FROM "table_name" WHERE "column_name" LIKE '%pattern%' ESCAPE '\'`)
  })
  it('should support string concatenation in LIKE opts', () => {
    const sql = `SELECT * FROM file WHERE path LIKE 'C:' || CHAR(92) || 'Users' || CHAR(92) || 'example.txt'`
    expect(getParsedSql(sql)).to.be.equal(`SELECT * FROM "file" WHERE "path" LIKE 'C:' || CHAR(92) || 'Users' || CHAR(92) || 'example.txt'`)
  })
  it('should support GROUP_CONCAT', () => {
    const sql = `SELECT
        CASE
            WHEN rs.url LIKE 'http://%' THEN SUBSTR(rs.url, 8, INSTR(SUBSTR(rs.url, 8), '/') - 1)
            WHEN rs.url LIKE 'https://%' THEN SUBSTR(rs.url, 9, INSTR(SUBSTR(rs.url, 9), '/') - 1)
            ELSE SUBSTR(rs.url, 1, INSTR(rs.url, '/') - 1)
        END AS domain,
        COUNT(*) AS total_citations,
        COUNT(DISTINCT mr.model_id) AS models_citing,
        COUNT(DISTINCT mr.response_id) AS responses_citing,
        GROUP_CONCAT(DISTINCT m.model_name) AS citing_models,
        AVG(mr.brand_visibility_score) AS avg_visibility_score,
        AVG(mr.recommendation_quality_score) AS avg_recommendation_quality
    FROM response_sources rs`
    expect(getParsedSql(sql)).to.be.equal(`SELECT CASE WHEN "rs"."url" LIKE 'http://%' THEN SUBSTR("rs"."url", 8, INSTR(SUBSTR("rs"."url", 8), '/') - 1) WHEN "rs"."url" LIKE 'https://%' THEN SUBSTR("rs"."url", 9, INSTR(SUBSTR("rs"."url", 9), '/') - 1) ELSE SUBSTR("rs"."url", 1, INSTR("rs"."url", '/') - 1) END AS "domain", COUNT(*) AS "total_citations", COUNT(DISTINCT "mr"."model_id") AS "models_citing", COUNT(DISTINCT "mr"."response_id") AS "responses_citing", GROUP_CONCAT(DISTINCT "m"."model_name") AS "citing_models", AVG("mr"."brand_visibility_score") AS "avg_visibility_score", AVG("mr"."recommendation_quality_score") AS "avg_recommendation_quality" FROM "response_sources" AS "rs"`)
  })
  it('should support bitwise operators', () => {
      const bitwiseOperators = ['&', '|', '<<', '>>']
      bitwiseOperators.forEach(operator => {
        const sql = `SELECT * FROM "table_name" WHERE "column_name" ${operator} 5 = 10`
        expect(getParsedSql(sql)).to.be.equal(sql)
      });
  });

  it('should support cross join with table aliases', () => {
    const sql = 'SELECT * FROM users AS u CROSS JOIN products AS p';
    expect(getParsedSql(sql)).to.be.equal(
      'SELECT * FROM "users" AS "u" CROSS JOIN "products" AS "p"'
    );
  });

  it('should support cross join with using clause', () => {
    const sql = 'SELECT * FROM users CROSS JOIN products USING (id)';
    expect(getParsedSql(sql)).to.be.equal(
      'SELECT * FROM "users" CROSS JOIN "products" USING (id)'
    );
  });

  it('should support cross join with on clause', () => {
    const sql = 'SELECT * FROM t1 CROSS JOIN t2 ON t1.id = t2.id';
    expect(getParsedSql(sql)).to.be.equal(
      'SELECT * FROM "t1" CROSS JOIN "t2" ON "t1"."id" = "t2"."id"'
    );
  });

  it('should support multiple cross joins', () => {
    const sql = 'SELECT * FROM t1 CROSS JOIN t2 CROSS JOIN t3';
    expect(getParsedSql(sql)).to.be.equal(
      'SELECT * FROM "t1" CROSS JOIN "t2" CROSS JOIN "t3"'
    );
  });

  it('should support cross join with subquery', () => {
    const sql = 'SELECT * FROM users CROSS JOIN (SELECT * FROM products WHERE price > 50) AS p';
    expect(getParsedSql(sql)).to.be.equal(
      'SELECT * FROM "users" CROSS JOIN (SELECT * FROM "products" WHERE "price" > 50) AS "p"'
    );
  });

  it('should support cross join mixed with INNER JOIN', () => {
    const sql = 'SELECT * FROM t1 CROSS JOIN t2 INNER JOIN t3 ON t2.id = t3.id';
    expect(getParsedSql(sql)).to.be.equal(
      'SELECT * FROM "t1" CROSS JOIN "t2" INNER JOIN "t3" ON "t2"."id" = "t3"."id"'
    );
  });
  
  it('should support VALUES in a CTE', () => {
    const sql = `WITH cte1 (col1, col2) AS (
      VALUES ('Name1', 'type1'), ('Name2', 'type1')
    )
    SELECT a.name
    FROM table1 a
    JOIN cte1 c ON lower(a.name) = lower(c.col1)`;
    expect(getParsedSql(sql)).to.be.equal(
      `WITH "cte1"("col1", "col2") AS (VALUES ('Name1','type1'), ('Name2','type1')) SELECT "a"."name" FROM "table1" AS "a" INNER JOIN "cte1" AS "c" ON lower("a"."name") = lower("c"."col1")`
    );
  });

  it('should support single-column VALUES in a CTE', () => {
    const sql = `WITH cte1 (col1) AS (
      VALUES ('Value1'), ('Value2')
    )
    SELECT a.name FROM table1 a JOIN cte1 c ON lower(a.name) = lower(c.col1)`;
    expect(getParsedSql(sql)).to.be.equal(
      `WITH "cte1"("col1") AS (VALUES ('Value1'), ('Value2')) SELECT "a"."name" FROM "table1" AS "a" INNER JOIN "cte1" AS "c" ON lower("a"."name") = lower("c"."col1")`
    );
  });

  it('should support VALUES in a CTE without an explicit column list', () => {
    const sql = `WITH cte1 AS (
      VALUES ('Value1'), ('Value2')
    )
    SELECT * FROM cte1`;
    expect(getParsedSql(sql)).to.be.equal(
      `WITH "cte1" AS (VALUES ('Value1'), ('Value2')) SELECT * FROM "cte1"`
    );
  });

  it('should support VALUES in a CTE with a trailing semicolon', () => {
    const sql = `WITH cte1 (col1) AS (
      VALUES ('Value1'), ('Value2')
    )
    SELECT a.name FROM table1 a JOIN cte1 c ON lower(a.name) = lower(c.col1);`;
    expect(getParsedSql(sql)).to.be.equal(
      `WITH "cte1"("col1") AS (VALUES ('Value1'), ('Value2')) SELECT "a"."name" FROM "table1" AS "a" INNER JOIN "cte1" AS "c" ON lower("a"."name") = lower("c"."col1")`
    );
  });

  it('should support multiple CTEs with VALUES and SELECT', () => {
    const sql = `WITH cte1 (col1) AS (
        VALUES ('Value1'), ('Value2')
      ),
      cte2 AS (
        SELECT name FROM table1 WHERE name IS NOT NULL
      )
    SELECT f.name, c.col1
    FROM cte2 f
    JOIN cte1 c ON lower(f.name) = lower(c.col1)`;
    expect(getParsedSql(sql)).to.be.equal(
      `WITH "cte1"("col1") AS (VALUES ('Value1'), ('Value2')), "cte2" AS (SELECT "name" FROM "table1" WHERE "name" IS NOT NULL) SELECT "f"."name", "c"."col1" FROM "cte2" AS "f" INNER JOIN "cte1" AS "c" ON lower("f"."name") = lower("c"."col1")`
    );
  });

  it('should support VALUES and UNION ALL CTEs in the same query', () => {
    const sql = `WITH cte1 (col1, col2) AS (
        VALUES ('Name1', 'type1')
      ),
      cte2 AS (
        SELECT 'Name2' AS col1, 'type1' AS col2
        UNION ALL
        SELECT 'Name3', 'type1'
      )
    SELECT v.col1 FROM cte1 v
    UNION ALL
    SELECT u.col1 FROM cte2 u`;
    expect(getParsedSql(sql)).to.be.equal(
      `WITH "cte1"("col1", "col2") AS (VALUES ('Name1','type1')), "cte2" AS (SELECT 'Name2' AS "col1", 'type1' AS "col2" UNION ALL SELECT 'Name3', 'type1') SELECT "v"."col1" FROM "cte1" AS "v" UNION ALL SELECT "u"."col1" FROM "cte2" AS "u"`
    );
  });

  it('should support any data type name', () => {
    const sql = 'CREATE TABLE t (a NVARCHAR NOT NULL UNIQUE, b DATETIME2, c UUID, d UNIQUEIDENTIFIER NOT NULL DEFAULT 1, e BINARY, f VARBINARY(16))'
    expect(getParsedSql(sql)).to.equal('CREATE TABLE "t" ("a" NVARCHAR NOT NULL UNIQUE, "b" DATETIME2, "c" UUID, "d" UNIQUEIDENTIFIER NOT NULL DEFAULT 1, "e" BINARY, "f" VARBINARY(16))')
  })

  it('should support right and full outer joins', () => {
    expect(getParsedSql('SELECT * FROM "a" RIGHT JOIN "b" ON "a"."x" = "b"."y"')).to.equal('SELECT * FROM "a" RIGHT JOIN "b" ON "a"."x" = "b"."y"')
    expect(getParsedSql('SELECT * FROM a RIGHT OUTER JOIN b ON a.x = b.y')).to.equal('SELECT * FROM "a" RIGHT JOIN "b" ON "a"."x" = "b"."y"')
    expect(getParsedSql('SELECT * FROM a FULL OUTER JOIN b ON a.x = b.y')).to.equal('SELECT * FROM "a" FULL JOIN "b" ON "a"."x" = "b"."y"')
  })

  it('should support a table with no columns', () => {
    expect(getParsedSql('CREATE TABLE IF NOT EXISTS "t" (\n\n);')).to.equal('CREATE TABLE IF NOT EXISTS "t" ()')
  })

  it("should support transaction statements", () => {
    expect(getParsedSql("BEGIN TRANSACTION;")).to.equal("BEGIN TRANSACTION ;")
    expect(getParsedSql("BEGIN IMMEDIATE TRANSACTION")).to.equal("BEGIN IMMEDIATE TRANSACTION")
    expect(getParsedSql("COMMIT TRANSACTION")).to.equal("COMMIT TRANSACTION")
    expect(getParsedSql("END TRANSACTION;")).to.equal("END TRANSACTION ;")
    expect(getParsedSql("ROLLBACK")).to.equal("ROLLBACK")
    expect(getParsedSql("CREATE TRIGGER tr AFTER INSERT ON co BEGIN DELETE FROM a; END")).to.equal("CREATE TRIGGER \"tr\" AFTER INSERT ON \"co\" BEGIN DELETE FROM \"a\" ; END")
  })

  it("should support pragma statements", () => {
    expect(getParsedSql("PRAGMA foreign_keys=OFF;")).to.equal("PRAGMA foreign_keys = OFF")
    expect(getParsedSql("PRAGMA main.journal_mode = WAL")).to.equal("PRAGMA \"main\".journal_mode = WAL")
    expect(getParsedSql("PRAGMA table_info('users')")).to.equal("PRAGMA table_info('users')")
    expect(getParsedSql("PRAGMA cache_size=-2000")).to.equal("PRAGMA cache_size = -2000")
    expect(getParsedSql("pragma integrity_check")).to.equal("PRAGMA integrity_check")
  })

  it("should support bracket and backtick quoted identifiers", () => {
    expect(getParsedSql("CREATE TABLE [b] ([id] INTEGER PRIMARY KEY, `x` TEXT, [b col] INT REFERENCES [o]([id]))")).to.equal("CREATE TABLE \"b\" (\"id\" INTEGER PRIMARY KEY, \"x\" TEXT, \"b col\" INT REFERENCES \"o\" (\"id\"))")
    expect(getParsedSql("select [a b], t.[c] from [main].[t]")).to.equal("SELECT \"a b\", \"t\".\"c\" FROM \"main\".\"t\"")
  })

  it("should support deferrable foreign keys and references without columns", () => {
    expect(getParsedSql("CREATE TABLE f (a INTEGER REFERENCES p(id) ON DELETE CASCADE DEFERRABLE INITIALLY DEFERRED, b INT REFERENCES q NOT DEFERRABLE, c INT, FOREIGN KEY (c) REFERENCES r (id) MATCH SIMPLE ON UPDATE SET NULL ON DELETE RESTRICT DEFERRABLE)")).to.equal("CREATE TABLE \"f\" (\"a\" INTEGER REFERENCES \"p\" (\"id\") ON DELETE CASCADE DEFERRABLE INITIALLY DEFERRED, \"b\" INT REFERENCES \"q\" NOT DEFERRABLE, \"c\" INT, FOREIGN KEY (\"c\") REFERENCES \"r\" (\"id\") MATCH SIMPLE ON UPDATE SET NULL ON DELETE RESTRICT DEFERRABLE)")
  })

  it("should support on conflict clauses on constraints", () => {
    expect(getParsedSql("CREATE TABLE u (a TEXT NOT NULL ON CONFLICT REPLACE, b TEXT UNIQUE ON CONFLICT FAIL, id INTEGER PRIMARY KEY DESC ON CONFLICT ABORT AUTOINCREMENT, UNIQUE (a, b) ON CONFLICT IGNORE, PRIMARY KEY (a) ON CONFLICT ROLLBACK, CHECK (a <> b) ON CONFLICT FAIL)")).to.equal("CREATE TABLE \"u\" (\"a\" TEXT NOT NULL ON CONFLICT REPLACE, \"b\" TEXT UNIQUE ON CONFLICT FAIL, \"id\" INTEGER PRIMARY KEY DESC ON CONFLICT ABORT AUTOINCREMENT, UNIQUE (\"a\", \"b\") ON CONFLICT IGNORE, PRIMARY KEY (\"a\") ON CONFLICT ROLLBACK, CHECK (\"a\" <> \"b\") ON CONFLICT FAIL)")
  })

  it("should support multi-word type names", () => {
    expect(getParsedSql("CREATE TABLE mw (a UNSIGNED BIG INT, b VARYING CHARACTER(255), c NATIVE CHARACTER(70), d DOUBLE PRECISION, e INT8, f NVARCHAR(10), g INT UNSIGNED, h long varchar, i decimal(10,2) not null)")).to.equal("CREATE TABLE \"mw\" (\"a\" UNSIGNED BIG INT, \"b\" VARYING CHARACTER(255), \"c\" NATIVE CHARACTER(70), \"d\" DOUBLE PRECISION, \"e\" INT8, \"f\" NVARCHAR(10), \"g\" INT UNSIGNED, \"h\" long varchar, \"i\" DECIMAL(10, 2) NOT NULL)")
  })

  it("should support create virtual table", () => {
    expect(getParsedSql("CREATE VIRTUAL TABLE docs USING fts5(title, body);")).to.equal("CREATE VIRTUAL TABLE \"docs\" USING fts5(title, body)")
    expect(getParsedSql("CREATE VIRTUAL TABLE IF NOT EXISTS main.t USING fts5(title, body UNINDEXED, content='', tokenize = 'porter unicode61')")).to.equal("CREATE VIRTUAL TABLE IF NOT EXISTS \"main\".\"t\" USING fts5(title, body UNINDEXED, content='', tokenize = 'porter unicode61')")
    expect(getParsedSql("CREATE VIRTUAL TABLE v USING mod")).to.equal("CREATE VIRTUAL TABLE \"v\" USING mod")
  })

  it("should support drop index and drop trigger", () => {
    expect(getParsedSql("DROP INDEX IF EXISTS main.i")).to.equal("DROP INDEX IF EXISTS \"main\".\"i\"")
    expect(getParsedSql("DROP INDEX i")).to.equal("DROP INDEX \"i\"")
    expect(getParsedSql("DROP TRIGGER IF EXISTS tr")).to.equal("DROP TRIGGER IF EXISTS \"tr\"")
    expect(getParsedSql("drop trigger main.tr")).to.equal("DROP TRIGGER \"main\".\"tr\"")
  })

  it("should support rename column without the column keyword", () => {
    expect(getParsedSql("ALTER TABLE t RENAME a TO b")).to.equal("ALTER TABLE \"t\" RENAME \"a\" TO \"b\"")
    expect(getParsedSql("ALTER TABLE t RENAME TO u")).to.equal("ALTER TABLE \"t\" RENAME TO \"u\"")
  })

  it("should support upsert", () => {
    expect(getParsedSql("INSERT INTO t (a, b) VALUES (1, 2) ON CONFLICT (a) DO UPDATE SET b = excluded.b WHERE b > 0")).to.equal("INSERT INTO \"t\" (a, b) VALUES (1,2) ON CONFLICT (\"a\") DO UPDATE SET \"b\" = \"excluded\".\"b\" WHERE \"b\" > 0")
    expect(getParsedSql("INSERT INTO t VALUES (1) ON CONFLICT DO NOTHING")).to.equal("INSERT INTO \"t\" VALUES (1) ON CONFLICT DO NOTHING")
  })

  it("should support detach, attach without database keyword and bare analyze", () => {
    expect(getParsedSql("ATTACH 'x.db' AS x")).to.equal("ATTACH 'x.db' AS \"x\"")
    expect(getParsedSql("DETACH DATABASE x")).to.equal("DETACH DATABASE \"x\"")
    expect(getParsedSql("detach x")).to.equal("DETACH \"x\"")
    expect(getParsedSql("ANALYZE")).to.equal("ANALYZE")
  })

  it("should support savepoints, vacuum and reindex", () => {
    expect(getParsedSql("SAVEPOINT s")).to.equal("SAVEPOINT s")
    expect(getParsedSql("RELEASE SAVEPOINT s")).to.equal("RELEASE SAVEPOINT s")
    expect(getParsedSql("ROLLBACK TRANSACTION TO s")).to.equal("ROLLBACK TO SAVEPOINT s")
    expect(getParsedSql("VACUUM")).to.equal("VACUUM")
    expect(getParsedSql("REINDEX t")).to.equal("REINDEX \"t\"")
  })

  it("should not treat backslash as an escape in string literals", () => {
    expect(getParsedSql("CREATE TABLE paths (p TEXT DEFAULT 'C:\\', q TEXT CHECK (q NOT LIKE '%\\_%' ESCAPE '\\'))")).to.equal("CREATE TABLE \"paths\" (\"p\" TEXT DEFAULT 'C:\\', \"q\" TEXT CHECK (\"q\" NOT LIKE '%\\_%' ESCAPE '\\'))")
    expect(getParsedSql("INSERT INTO t VALUES('it''s', 'a\\nb')")).to.equal("INSERT INTO \"t\" VALUES ('it''s','a\\nb')")
  })

  it("should support trigger when conditions and raise", () => {
    expect(getParsedSql("CREATE TEMP TRIGGER t2 BEFORE UPDATE OF a, b ON t FOR EACH ROW WHEN NEW.a IS NULL BEGIN SELECT RAISE(ABORT, 'no'); SELECT raise(ignore); END")).to.equal("CREATE TEMP TRIGGER \"t2\" BEFORE UPDATE OF \"a\", \"b\" ON \"t\" FOR EACH ROW WHEN \"NEW\".\"a\" IS NULL BEGIN SELECT RAISE(ABORT, 'no') ; SELECT RAISE(IGNORE) ; END")
  })

  it("should support compound selects in views", () => {
    expect(getParsedSql("CREATE VIEW v AS SELECT a FROM t UNION ALL SELECT 1 UNION SELECT 2")).to.equal("CREATE VIEW \"v\" AS SELECT \"a\" FROM \"t\" UNION ALL SELECT 1 UNION SELECT 2")
    expect(getParsedSql("CREATE VIEW v AS (SELECT 1)")).to.equal("CREATE VIEW \"v\" AS (SELECT 1)")
  })

  it("should support autoincrement inside a table primary key", () => {
    expect(getParsedSql("CREATE TABLE \"x\" ( \"id\" INTEGER, \"n\" TEXT NOT NULL UNIQUE, PRIMARY KEY(\"id\" AUTOINCREMENT) )")).to.equal("CREATE TABLE \"x\" (\"id\" INTEGER, \"n\" TEXT NOT NULL UNIQUE, PRIMARY KEY (\"id\" AUTOINCREMENT))")
  })

  it("should support numbers with a leading decimal point", () => {
    expect(getParsedSql("CREATE TABLE t (a REAL DEFAULT .5, b REAL CHECK (b > .25e1))")).to.equal("CREATE TABLE \"t\" (\"a\" REAL DEFAULT 0.5, \"b\" REAL CHECK (\"b\" > 0.25e1))")
  })

  it("should support collation and order in table constraint columns", () => {
    expect(getParsedSql("CREATE TABLE ic (a TEXT, b INT, UNIQUE (a COLLATE NOCASE, b DESC), PRIMARY KEY (b ASC))")).to.equal("CREATE TABLE \"ic\" (\"a\" TEXT, \"b\" INT, UNIQUE (\"a\" COLLATE NOCASE, \"b\" DESC), PRIMARY KEY (\"b\" ASC))")
  })

  it("should support intersect, except and nulls ordering", () => {
    expect(getParsedSql("CREATE VIEW ie AS SELECT DISTINCT a FROM t INTERSECT SELECT a FROM u EXCEPT SELECT a FROM w")).to.equal("CREATE VIEW \"ie\" AS SELECT DISTINCT \"a\" FROM \"t\" INTERSECT SELECT \"a\" FROM \"u\" EXCEPT SELECT \"a\" FROM \"w\"")
    expect(getParsedSql("SELECT a FROM t ORDER BY a DESC NULLS LAST, b NULLS FIRST")).to.equal("SELECT \"a\" FROM \"t\" ORDER BY \"a\" DESC NULLS LAST, \"b\" ASC NULLS FIRST")
  })

  it("should support not glob and match", () => {
    expect(getParsedSql("CREATE TABLE g (a TEXT CHECK (a NOT GLOB '*[^0-9]*'), b TEXT CHECK (b GLOB a))")).to.equal("CREATE TABLE \"g\" (\"a\" TEXT CHECK (\"a\" NOT GLOB '*[^0-9]*'), \"b\" TEXT CHECK (\"b\" GLOB \"a\"))")
    expect(getParsedSql("SELECT * FROM docs WHERE docs MATCH 'x'")).to.equal("SELECT * FROM \"docs\" WHERE \"docs\" MATCH 'x'")
  })

  it("should support a trigger without semicolon at the end of input", () => {
    expect(getParsedSql("CREATE TRIGGER t AFTER INSERT ON a BEGIN SELECT 1; END\n")).to.equal("CREATE TRIGGER \"t\" AFTER INSERT ON \"a\" BEGIN SELECT 1 ; END")
  })

  it("should support and/or in trigger when conditions", () => {
    expect(getParsedSql("CREATE TRIGGER tw AFTER INSERT ON a FOR EACH ROW WHEN new.x IS NOT NULL AND new.x > 0 BEGIN SELECT 1; END")).to.equal("CREATE TRIGGER \"tw\" AFTER INSERT ON \"a\" FOR EACH ROW WHEN \"new\".\"x\" IS NOT NULL AND \"new\".\"x\" > 0 BEGIN SELECT 1 ; END")
  })

  it("should support filter clauses on aggregates", () => {
    expect(getParsedSql("CREATE VIEW af AS SELECT count(*) FILTER (WHERE c > 0) AS n, sum(b) FILTER (WHERE c > 0) AS s FROM t")).to.equal("CREATE VIEW \"af\" AS SELECT COUNT(*) FILTER (WHERE \"c\" > 0) AS \"n\", SUM(\"b\") FILTER (WHERE \"c\" > 0) AS \"s\" FROM \"t\"")
  })

  it("should support update or and update from", () => {
    expect(getParsedSql("UPDATE OR IGNORE b SET x = 1")).to.equal("UPDATE OR IGNORE \"b\" SET \"x\" = 1")
    expect(getParsedSql("UPDATE c SET y = d.y FROM d WHERE d.id = c.id")).to.equal("UPDATE \"c\" SET \"y\" = \"d\".\"y\" FROM \"d\" WHERE \"d\".\"id\" = \"c\".\"id\"")
  })
})
