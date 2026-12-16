const { expect } = require('chai');
const Parser = require('../src/parser').default
const { selectIntoToSQL } = require('../src/select')

describe('mysql', () => {
  const parser = new Parser();
  function getParsedSql(sql, opt) {
    const ast = parser.astify(sql, opt);
    return parser.sqlify(ast, opt);
  }
  const mariadb = { database: 'mariadb' }

  describe('select', () => {
    const SQL_LIST = [
      {
        title: 'basic regexp',
        sql: [
          "SELECT 'Michael!' REGEXP '.*';",
          "SELECT 'Michael!' REGEXP '.*'"
        ]
      },
      {
        title: 'basic regexp with newline',
        sql: [
          "SELECT 'new*\n*line' REGEXP 'new\\*.\\*line';",
          `SELECT 'new*\n*line' REGEXP 'new\\*.\\*line'`
        ]
      },
      {
        title: 'basic regexp with binary',
        sql: [
          "SELECT 'a' REGEXP '^[a-d]', 'a' REGEXP BINARY 'A';",
          "SELECT 'a' REGEXP '^[a-d]', 'a' REGEXP BINARY 'A'"
        ]
      },
      {
        title: 'regexp_instr',
        sql: [
          "SELECT REGEXP_INSTR('dog cat dog', 'dog');",
          "SELECT REGEXP_INSTR('dog cat dog', 'dog')"
        ]
      },
      {
        title: 'regexp_instr with pos',
        sql: [
          "SELECT REGEXP_INSTR('dog cat dog', 'dog', 2);",
          "SELECT REGEXP_INSTR('dog cat dog', 'dog', 2)"
        ]
      },
      {
        title: 'regexp_like',
        sql: [
          "SELECT REGEXP_LIKE('CamelCase', 'CAMELCASE');",
          "SELECT REGEXP_LIKE('CamelCase', 'CAMELCASE')"
        ]
      },
      {
        title: 'regexp_like with regex',
        sql: [
          "SELECT REGEXP_LIKE('fo\r\nfo', '^f.*$', 'm');",
          "SELECT REGEXP_LIKE('fo\r\nfo', '^f.*$', 'm')"
        ]
      },
      {
        title: 'regexp_like with collate',
        sql: [
          "SELECT REGEXP_LIKE('CamelCase', 'CAMELCASE' COLLATE utf8mb4_0900_as_cs);",
          "SELECT REGEXP_LIKE('CamelCase', 'CAMELCASE' COLLATE utf8mb4_0900_as_cs)"
        ]
      },
      {
        title: 'regexp_like with binary',
        sql: [
          "SELECT REGEXP_LIKE('a', 'A'), REGEXP_LIKE('a', BINARY 'A');",
          "SELECT REGEXP_LIKE('a', 'A'), REGEXP_LIKE('a', BINARY 'A')"
        ]
      },
      {
        title: 'regexp_replace',
        sql: [
          "SELECT REGEXP_REPLACE('abc def ghi', '[a-z]+', 'X', 1, 3);",
          "SELECT REGEXP_REPLACE('abc def ghi', '[a-z]+', 'X', 1, 3)"
        ]
      },
      {
        title: 'regexp_substr',
        sql: [
          "SELECT REGEXP_SUBSTR('abc def ghi', '[a-z]+', 1, 3);",
          "SELECT REGEXP_SUBSTR('abc def ghi', '[a-z]+', 1, 3)"
        ]
      },
      {
        title: 'window function',
        sql: [
          `SELECT
          store.NAME AS store,
          p1.date,
          sum( p1.show_num ) AS show_num,
          sum( p1.click_num ) AS click_num,
          round( sum( p1.click_num ) / sum( p1.show_num ), 4 ) AS click_rate,
          round( sum( p1.cost ) / sum( p1.click_num ), 2 ) AS cpc,
          round(
            sum( p1.cost ) / sum( p1.click_num ) * (
            sum( p1.click_num ) / sum( p1.show_num )) * 1000,
            2
          ) AS cpm,
          round( sum( p1.cost ) / sum( p1.add_cart_num ), 2 ) AS add_cart_cost,
          sum( p1.add_cart_num ) AS add_cart_num,
          round( sum( p1.add_cart_num ) / sum( p1.click_num ), 4 ) AS add_cart_rate,
          sum( p1.paid_order_num ) AS paid_order_num,
          round( sum( p1.cost ), 2 ) AS cost,
          round( sum( p1.paid_order_zmount ), 2 ) AS final_paid_order_amount,
          round( sum( sum( p1.cost )) over w, 2 ) AS cumulative_cost,
          round( sum( sum( p1.paid_order_zmount )) over w, 2 ) AS cumulative_final_paid_order_amount,
          round(( sum( sum( p1.paid_order_zmount )) over w )/( sum( sum( p1.cost )) over w ), 2 ) AS cumulative_roi,
          p3.second_day_paid_order_zmount AS second_day_paid_order_amount,
          round( p3.second_day_paid_order_zmount / sum( p1.cost ), 2 ) AS second_day_roi,
          round( sum( p1.paid_order_zmount )/ sum( p1.cost ), 2 ) AS final_roi
        FROM
          model_plangroup_15click AS p1
          LEFT JOIN (
          SELECT
            store,
            date,
            plan_group_name,
            max( upload_date ) AS max_upload_date
          FROM
            model_plangroup_15click
          WHERE
            model_plangroup_15click.upload_date IS NOT NULL
          GROUP BY
            store,
            date,
            plan_group_name
          ) AS p2 ON p1.store = p2.store
          AND p1.date = p2.date
          AND p1.plan_group_name = p2.plan_group_name
          AND p1.upload_date = p2.max_upload_date
          LEFT JOIN model_store AS store ON store.id = p1.store
          LEFT JOIN (
          SELECT
            p.store,
            p.date,
            round( sum( ifnull( paid_order_zmount, 0 )), 2 ) AS second_day_paid_order_zmount
          FROM
            model_plangroup_15click AS p
          WHERE
            DATEDIFF( p.upload_date, p.date ) = 1
          GROUP BY
            p.store,
            p.date
          ORDER BY
            p.store,
            p.date DESC
          ) AS p3 ON p1.store = p3.store
          AND p1.date = p3.date
        WHERE
          p2.max_upload_date IS NOT NULL
        GROUP BY
          p1.store,
          p1.date window w AS ( PARTITION BY p1.store, date_format( p1.date, "%Y%m" ) ORDER BY p1.date ROWS UNBOUNDED PRECEDING)
        ORDER BY
          p1.store,
          p1.date DESC`,
          'SELECT `store`.`NAME` AS `store`, `p1`.`date`, SUM(`p1`.`show_num`) AS `show_num`, SUM(`p1`.`click_num`) AS `click_num`, round(SUM(`p1`.`click_num`) / SUM(`p1`.`show_num`), 4) AS `click_rate`, round(SUM(`p1`.`cost`) / SUM(`p1`.`click_num`), 2) AS `cpc`, round(SUM(`p1`.`cost`) / SUM(`p1`.`click_num`) * (SUM(`p1`.`click_num`) / SUM(`p1`.`show_num`)) * 1000, 2) AS `cpm`, round(SUM(`p1`.`cost`) / SUM(`p1`.`add_cart_num`), 2) AS `add_cart_cost`, SUM(`p1`.`add_cart_num`) AS `add_cart_num`, round(SUM(`p1`.`add_cart_num`) / SUM(`p1`.`click_num`), 4) AS `add_cart_rate`, SUM(`p1`.`paid_order_num`) AS `paid_order_num`, round(SUM(`p1`.`cost`), 2) AS `cost`, round(SUM(`p1`.`paid_order_zmount`), 2) AS `final_paid_order_amount`, round(SUM(SUM(`p1`.`cost`)) OVER w, 2) AS `cumulative_cost`, round(SUM(SUM(`p1`.`paid_order_zmount`)) OVER w, 2) AS `cumulative_final_paid_order_amount`, round(SUM(SUM(`p1`.`paid_order_zmount`)) OVER w / SUM(SUM(`p1`.`cost`)) OVER w, 2) AS `cumulative_roi`, `p3`.`second_day_paid_order_zmount` AS `second_day_paid_order_amount`, round(`p3`.`second_day_paid_order_zmount` / SUM(`p1`.`cost`), 2) AS `second_day_roi`, round(SUM(`p1`.`paid_order_zmount`) / SUM(`p1`.`cost`), 2) AS `final_roi` FROM `model_plangroup_15click` AS `p1` LEFT JOIN (SELECT `store`, `date`, `plan_group_name`, MAX(`upload_date`) AS `max_upload_date` FROM `model_plangroup_15click` WHERE `model_plangroup_15click`.`upload_date` IS NOT NULL GROUP BY `store`, `date`, `plan_group_name`) AS `p2` ON `p1`.`store` = `p2`.`store` AND `p1`.`date` = `p2`.`date` AND `p1`.`plan_group_name` = `p2`.`plan_group_name` AND `p1`.`upload_date` = `p2`.`max_upload_date` LEFT JOIN `model_store` AS `store` ON `store`.`id` = `p1`.`store` LEFT JOIN (SELECT `p`.`store`, `p`.`date`, round(SUM(ifnull(`paid_order_zmount`, 0)), 2) AS `second_day_paid_order_zmount` FROM `model_plangroup_15click` AS `p` WHERE DATEDIFF(`p`.`upload_date`, `p`.`date`) = 1 GROUP BY `p`.`store`, `p`.`date` ORDER BY `p`.`store` ASC, `p`.`date` DESC) AS `p3` ON `p1`.`store` = `p3`.`store` AND `p1`.`date` = `p3`.`date` WHERE `p2`.`max_upload_date` IS NOT NULL GROUP BY `p1`.`store`, `p1`.`date` WINDOW w AS (PARTITION BY `p1`.`store`, date_format(`p1`.`date`, "%Y%m") ORDER BY `p1`.`date` ASC ROWS UNBOUNDED PRECEDING) ORDER BY `p1`.`store` ASC, `p1`.`date` DESC'
        ]
      },
      {
        title: 'on clause with function and expr',
        sql: [
          `select * from pg_database a
          join pg_database b
          on upper(a.datctype) = upper(b.datctype) AND a.oid = b.oid`,
          "SELECT * FROM `pg_database` AS `a` INNER JOIN `pg_database` AS `b` ON upper(`a`.`datctype`) = upper(`b`.`datctype`) AND `a`.`oid` = `b`.`oid`"
        ]
      },
      {
        title: 'trim function',
        sql: [
          `SELECT TRIM('.' from "....test.....") AS TrimmedString;`,
          'SELECT TRIM(\'.\' FROM "....test.....") AS `TrimmedString`'
        ]
      },
      {
        title: 'trim function with position',
        sql: [
          `SELECT TRIM(BOTH '.' from "....test.....") AS TrimmedString;`,
          'SELECT TRIM(BOTH \'.\' FROM "....test.....") AS `TrimmedString`'
        ]
      },
      {
        title: 'trim function with position',
        sql: [
          `SELECT TRIM(TRAILING  from " test ") AS TrimmedString;`,
          'SELECT TRIM(TRAILING FROM " test ") AS `TrimmedString`'
        ]
      },
      {
        title: 'trim function without config',
        sql: [
          `SELECT TRIM(" test ") AS TrimmedString;`,
          'SELECT TRIM(" test ") AS `TrimmedString`'
        ]
      },
      {
        title: 'column with start',
        sql: [
          `SELECT abc, * from tableName`,
          "SELECT `abc`, * FROM `tableName`"
        ]
      },
      {
        title: 'timestamp diff',
        sql: [
          'SELECT TIMESTAMPDIFF(SECOND,"2003-05-01 12:05:55","2003-05-01 12:06:32")',
          'SELECT TIMESTAMPDIFF(SECOND, "2003-05-01 12:05:55", "2003-05-01 12:06:32")'
        ],
      },
      {
        title: 'timestamp add',
        sql: [
          'SELECT TIMESTAMPADD(MINUTE,1,"2003-01-02")',
          'SELECT TIMESTAMPADD(MINUTE, 1, "2003-01-02")'
        ],
      },
      {
        title: 'create on update current_timestamp',
        sql: [
          "CREATE TABLE `t1` (`id` int(11) unsigned NOT NULL AUTO_INCREMENT, `name` varchar(64) NOT NULL DEFAULT 'ttt', `zf` int(10) unsigned zerofill DEFAULT NULL, `created_at` timestamp NULL DEFAULT now() on update now(), `updated_at` timestamp NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP, `last_modified_time` timestamp(4) NOT NULL DEFAULT '1970-01-01 00:00:00' ON UPDATE current_timestamp(4), PRIMARY KEY (`id`)) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 DATA DIRECTORY='/path/to/my/custom/directory';",
          "CREATE TABLE `t1` (`id` INT(11) UNSIGNED NOT NULL AUTO_INCREMENT, `name` VARCHAR(64) NOT NULL DEFAULT 'ttt', `zf` INT(10) UNSIGNED ZEROFILL DEFAULT NULL, `created_at` TIMESTAMP NULL DEFAULT now() ON UPDATE NOW(), `updated_at` TIMESTAMP NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP, `last_modified_time` TIMESTAMP(4) NOT NULL DEFAULT '1970-01-01 00:00:00' ON UPDATE CURRENT_TIMESTAMP(4), PRIMARY KEY (`id`)) ENGINE = INNODB AUTO_INCREMENT = 5 DEFAULT CHARSET = utf8mb4 DATA DIRECTORY = '/path/to/my/custom/directory'"
        ],
      },
      {
        title: 'insert ignore into',
        sql: [
          "INSERT IGNORE INTO t1 (c1, c2) VALUES (1,1)",
          "INSERT IGNORE INTO `t1` (c1, c2) VALUES (1,1)"
        ],
      },
      {
        title: 'insert ignore into without columns',
        sql: [
          "INSERT IGNORE INTO t1 VALUES (1, 'hi')",
          "INSERT IGNORE INTO `t1` VALUES (1,'hi')"
        ],
      },
      {
        title: 'select into',
        sql: [
          "select c1, c2 into t1 from t2",
          "SELECT `c1`, `c2` INTO `t1` FROM `t2`"
        ],
      },
      {
        title: 'in bracket',
        sql: [
          "SELECT * FROM `tableName` WHERE POSITION('\n' IN `largeText`) > 0;",
          "SELECT * FROM `tableName` WHERE POSITION('\n' IN `largeText`) > 0"
        ],
      },
      {
        title: 'in bracket in column',
        sql: [
          "SELECT POSITION('\n' IN `largeText`) AS `charPosition` FROM `tableName`;",
          "SELECT POSITION('\n' IN `largeText`) AS `charPosition` FROM `tableName`"
        ],
      },
      {
        title: 'triple single quote',
        sql: [
          "select '''1'''",
          "SELECT '''1'''"
        ]
      },
      {
        title: 'rlike column',
        sql: [
          "select c1 from t1 where 'abc' rlike c2",
          "SELECT `c1` FROM `t1` WHERE 'abc' RLIKE `c2`"
        ]
      },
      {
        title: 'column with bracket',
        sql: [
          'SELECT `T`.`ddd` FROM `TABLE` AS `T`',
          'SELECT `T`.`ddd` FROM `TABLE` AS `T`'
        ]
      },
      {
        title: 'limit clause support ? as placeholder',
        sql: [
          'SELECT t0.xid, t0.xname FROM ORG_DEFINTION t0 WHERE (t0.xname = ?) LIMIT ?',
          'SELECT `t0`.`xid`, `t0`.`xname` FROM `ORG_DEFINTION` AS `t0` WHERE (`t0`.`xname` = ?) LIMIT ?'
        ]
      },
      {
        title: 'count distinct without parentheses',
        sql: [
          'SELECT COUNT(DISTINCT IF(active = 1, dep_id, NULL)) AS active_deps FROM users',
          'SELECT COUNT(DISTINCT IF(`active` = 1, `dep_id`, NULL)) AS `active_deps` FROM `users`'
        ]
      },
      {
        title: 'drop table if exists',
        sql: [
          'DROP TABLE IF EXISTS event_log',
          'DROP TABLE IF EXISTS `event_log`'
        ]
      },
      {
        title: 'sql column name wrapped by bracket',
        sql: [
          'SELECT `sometable`.`id` FROM sometable',
          'SELECT `sometable`.`id` FROM `sometable`'
        ]
      },
      {
        title: 'assigning a value to a sql variable within a select query',
        sql: [
          "SELECT @id := cust_id FROM customers WHERE cust_id='customer name';",
          "SELECT @id := `cust_id` FROM `customers` WHERE `cust_id` = 'customer name'"
        ]
      },
      {
        title: 'support hexadecimal literals',
        sql: [
          "SELECT X'4D7953514C', 0x01AF, x'01afd' from t1 where id = 0x1ecc96ce15;",
          "SELECT X'4D7953514C', 0x01AF, X'01afd' FROM `t1` WHERE `id` = 0x1ecc96ce15"
        ]
      },
      {
        title: 'alter table set auto_increment',
        sql: [
          'ALTER TABLE myTable AUTO_INCREMENT = 1;',
          'ALTER TABLE `myTable` AUTO_INCREMENT = 1'
        ]
      },
      {
        title: 'show create view',
        sql: [
          'SHOW CREATE VIEW abc.test',
          'SHOW CREATE VIEW `abc`.`test`'
        ]
      },
      {
        title: 'show create event',
        sql: [
          'SHOW CREATE EVENT `monthly_gc`',
          'SHOW CREATE EVENT `monthly_gc`'
        ]
      },
      {
        title: 'show create procedure',
        sql: [
          'SHOW CREATE PROCEDURE get_jails',
          'SHOW CREATE PROCEDURE `get_jails`'
        ]
      },
      {
        title: 'with',
        sql: [
          'WITH cte AS (SELECT id, ROW_NUMBER() OVER (PARTITION BY id, uid ORDER BY time DESC) ranking FROM t) SELECT id FROM cte WHERE ranking = 1',
          'WITH `cte` AS (SELECT `id`, ROW_NUMBER() OVER (PARTITION BY `id`, `uid` ORDER BY `time` DESC) AS `ranking` FROM `t`) SELECT `id` FROM `cte` WHERE `ranking` = 1'
        ]
      },
      {
        title: 'parentheses in from table clause',
        sql: [
          'SELECT * FROM (user), (`name`)',
          'SELECT * FROM (`user`), (`name`)'
        ]
      },
      {
        title: 'parentheses in from table join clause',
        sql: [
          `select *
            from (\`t1\` \`eti\` join bagel on bagel.id = eti.id)
            ;
            select *
            from ((\`t1\`))
          `,
          'SELECT * FROM (`t1` AS `eti` INNER JOIN `bagel` ON `bagel`.`id` = `eti`.`id`) ; SELECT * FROM ((`t1`))'
        ]
      },

      {
        title: 'blob data type',
        sql: [
          'CREATE TABLE `undo_log` (`id` bigint(20) NOT NULL AUTO_INCREMENT, `branch_id` bigint(20) NOT NULL, `xid` varchar(100) NOT NULL, `context` varchar(128) NOT NULL, `rollback_info` longblob NOT NULL, `log_status` int(11) NOT NULL, `log_created` datetime NOT NULL, `log_modified` datetime NOT NULL, `ext` varchar(100) DEFAULT NULL,PRIMARY KEY (`id` ASC) USING BTREE, UNIQUE KEY `ux_undo_log` (`xid` ASC, `branch_id` DESC) USING BTREE) ENGINE=InnoDB DEFAULT CHARSET=utf8 ROW_FORMAT=DYNAMIC;',
          'CREATE TABLE `undo_log` (`id` BIGINT(20) NOT NULL AUTO_INCREMENT, `branch_id` BIGINT(20) NOT NULL, `xid` VARCHAR(100) NOT NULL, `context` VARCHAR(128) NOT NULL, `rollback_info` LONGBLOB NOT NULL, `log_status` INT(11) NOT NULL, `log_created` DATETIME NOT NULL, `log_modified` DATETIME NOT NULL, `ext` VARCHAR(100) DEFAULT NULL, PRIMARY KEY (`id` ASC) USING BTREE, UNIQUE KEY `ux_undo_log` (`xid` ASC, `branch_id` DESC) USING BTREE) ENGINE = INNODB DEFAULT CHARSET = utf8 ROW_FORMAT = DYNAMIC',
        ]
      },
      {
        title: 'positive number by plus sign',
        sql: [
          'select +5; select -5',
          'SELECT 5 ; SELECT -5'
        ]
      },
      {
        title: 'support xor operator',
        sql: [
          'SELECT (true xor false)',
          'SELECT (TRUE XOR FALSE)'
        ]
      },
      {
        title: 'logical operator without parentheses',
        sql: [
          'SELECT true OR false AND true;',
          'SELECT TRUE OR FALSE AND TRUE'
        ]
      },
      {
        title: 'logical operator in expr',
        sql: [
          'SELECT x>3 || x<9 && x=3;',
          'SELECT `x` > 3 || `x` < 9 && `x` = 3'
        ]
      },
      {
        title: 'escape double quoted',
        sql: [
          'SELECT "foo""bar" AS col;',
          'SELECT "foo""bar" AS `col`'
        ]
      },
      {
        title: 'escape quote',
        sql: [
          'SELECT * FROM t WHERE column1 = "foo\'bar"',
          'SELECT * FROM `t` WHERE `column1` = "foo\'bar"'
        ]
      },
      {
        title: 'escape bracket quoted',
        sql: [
          'SELECT `foo``bar`',
          'SELECT `foo``bar`'
        ]
      },
      {
        title: 'insert set statement without into',
        sql: [
          'insert t1 set c1 = 1',
          'INSERT `t1` SET `c1` = 1'
        ]
      },
      {
        title: 'support $ in alias ident',
        sql: [
          'select 1 as stuff$id from dual',
          'SELECT 1 AS `stuff$id` FROM DUAL',
        ]
      },
      {
        title: 'group concat with separator',
        sql: [
          "select GROUP_CONCAT(DISTINCT abc order by abc separator ';') as abc from business_table",
          "SELECT GROUP_CONCAT(DISTINCT `abc` ORDER BY `abc` ASC SEPARATOR ';') AS `abc` FROM `business_table`"
        ]
      },
      {
        title: 'group concat',
        sql: [
          `select
          (SELECT group_concat(v SEPARATOR ', ' )
          FROM category_table WHERE category = 3)
          AS category
          FROM fssa_esg_issues
          group by id`,
          "SELECT (SELECT GROUP_CONCAT(`v` SEPARATOR ', ') FROM `category_table` WHERE `category` = 3) AS `category` FROM `fssa_esg_issues` GROUP BY `id`",
        ]
      },
      {
        title: 'natural charset strings',
        sql: [
          "SELECT N'hello'",
          "SELECT N'hello'",
        ]
      },
      {
        title: '_latin1 string',
        sql: [
          "SELECT _latin1 x'AAFF00';",
          "SELECT _LATIN1 X'AAFF00'"
        ]
      },
      {
        title: 'binary string without x',
        sql: [
          "SELECT _binary 'hello';",
          "SELECT _BINARY 'hello'"
        ]
      },
      {
        title: 'geometry type',
        sql: [
          `CREATE TABLE \`GeoCoordinateTable\` (
            \`geoCoordinate\` point NOT NULL
          ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`,
          'CREATE TABLE `GeoCoordinateTable` (`geoCoordinate` POINT NOT NULL) ENGINE = INNODB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci'
        ]
      },
      {
        title: 'have clause with parentheses',
        sql: [
          `SELECT col1, col2
          FROM table1
          HAVING (col1 LIKE '%foo%' OR
                  col2 LIKE '%bar%')
             AND col1 <> 'test'`,
          "SELECT `col1`, `col2` FROM `table1` HAVING (`col1` LIKE '%foo%' OR `col2` LIKE '%bar%') AND `col1` <> 'test'"
        ]
      },
      {
        title: 'regexep right could be function call',
        sql: [
          `select
          (SELECT group_concat(v)
          FROM keyperson WHERE e.keyperson
          REGEXP concat('\b', k, '\b'))
          AS keyperson
          FROM abc e`,
          "SELECT (SELECT GROUP_CONCAT(`v`) FROM `keyperson` WHERE `e`.`keyperson` REGEXP concat('\b', `k`, '\b')) AS `keyperson` FROM `abc` AS `e`"
        ]
      },
      {
        title: 'set op UNION',
        sql: [
          `SELECT * FROM (SELECT 1) union SELECT * FROM (SELECT 2)`,
          'SELECT * FROM (SELECT 1) UNION SELECT * FROM (SELECT 2)'
        ]
      },
      {
        title: 'set op UNION ALL',
        sql: [
          `SELECT * FROM (SELECT 1) union all SELECT * FROM (SELECT 2)`,
          'SELECT * FROM (SELECT 1) UNION ALL SELECT * FROM (SELECT 2)'
        ]
      },
      {
        title: 'set op UNION DISTINCT',
        sql: [
          `SELECT * FROM (SELECT 1) union distinct SELECT * FROM (SELECT 2)`,
          'SELECT * FROM (SELECT 1) UNION DISTINCT SELECT * FROM (SELECT 2)'
        ]
      },
      {
        title: 'set op INTERSECT',
        sql: [
          `SELECT * FROM (SELECT 1) intersect SELECT * FROM (SELECT 2)`,
          'SELECT * FROM (SELECT 1) INTERSECT SELECT * FROM (SELECT 2)'
        ]
      },
      {
        title: 'set op minus',
        sql: [
          `SELECT * FROM (SELECT 1) minus SELECT * FROM (SELECT 2)`,
          'SELECT * FROM (SELECT 1) MINUS SELECT * FROM (SELECT 2)'
        ]
      },
      {
        title: 'index column length',
        sql: [
          'CREATE TABLE `Translation` (`id` char(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,`en-GB` text,PRIMARY KEY (`id`),KEY `Translation_en-GB_btree_idx` (`en-GB`(768))) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci',
          'CREATE TABLE `Translation` (`id` CHAR(36) NOT NULL CHARACTER SET ascii COLLATE ascii_bin, `en-GB` TEXT, PRIMARY KEY (`id`), KEY Translation_en-GB_btree_idx (`en-GB` (768))) ENGINE = INNODB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci',
        ]
      },
      {
        title: 'update after with clause',
        sql: [
          `with oops as (
            SELECT from_name,to_ccn, to_name
            from dolt_commit_diff_hospitals where from_commit = 'qtd6vb07pq7bfgt67m863anntm6fpu7n'
            and to_commit = 'p730obnbmihnlq54uvenck13h12f7831'
            and from_name <> to_name
            )
            update hospitals h
            join oops o
                on h.ccn = o.to_ccn
                and h.name <> o.from_name
            set h.name = o.from_name
          `,
          "WITH `oops` AS (SELECT `from_name`, `to_ccn`, `to_name` FROM `dolt_commit_diff_hospitals` WHERE `from_commit` = 'qtd6vb07pq7bfgt67m863anntm6fpu7n' AND `to_commit` = 'p730obnbmihnlq54uvenck13h12f7831' AND `from_name` <> `to_name`) UPDATE `hospitals` AS `h` INNER JOIN `oops` AS `o` ON `h`.`ccn` = `o`.`to_ccn` AND `h`.`name` <> `o`.`from_name` SET `h`.`name` = `o`.`from_name`"
        ]
      },
      {
        title: 'cross join',
        sql: [
          'select A.id,B.name from A CROSS JOIN B',
          'SELECT `A`.`id`, `B`.`name` FROM `A` CROSS JOIN `B`'
        ]
      },
      {
        title: 'case when list',
        sql: [
          `select A.id,B.name
          from A, B
          where
          CASE
              when A.id = 0 then B.name in ('aaa', 'bbb')
              when A.id = 1 then B.name in ('bbb', 'ccc')
              when A.id = 2 then B.name in ('ccc', 'ddd')
          end;`,
          "SELECT `A`.`id`, `B`.`name` FROM `A`, `B` WHERE CASE WHEN `A`.`id` = 0 THEN `B`.`name` IN ('aaa', 'bbb') WHEN `A`.`id` = 1 THEN `B`.`name` IN ('bbb', 'ccc') WHEN `A`.`id` = 2 THEN `B`.`name` IN ('ccc', 'ddd') END"
        ]
      },
      {
        title: 'drop database or schema stmt',
        sql: [
          'DROP DATABASE IF EXISTS dbName; drop schema abc',
          'DROP DATABASE IF EXISTS `dbName` ; DROP SCHEMA `abc`'
        ]
      },
      {
        title: 'create table with multiple data types',
        sql: [
          "CREATE TABLE `table_name` (`type_TINYINT` tinyint DEFAULT NULL, `type_SMALLINT` smallint DEFAULT NULL, `type_MEDIUMINT` mediumint DEFAULT NULL, `type_INT` int DEFAULT NULL, `type_BIGINT` bigint DEFAULT NULL, `type_FLOAT` float DEFAULT NULL, `type_DOUBLE` double DEFAULT NULL, `type_BIT` bit(1) DEFAULT NULL, `type_DATE` date DEFAULT NULL, `type_TIME` time DEFAULT NULL, `type_DATETIME` datetime DEFAULT NULL, `type_TIMESTAMP` timestamp NULL DEFAULT NULL, `type_YEAR` year DEFAULT NULL, `type_CHAR` char(10) DEFAULT NULL, `type_VARCHAR` varchar(255) DEFAULT NULL, `type_DECIMAL` decimal(10,2) DEFAULT NULL, `type_NUMERIC` decimal(10,2) DEFAULT NULL, `type_TINYTEXT` tinytext, `type_TEXT` text, `type_MEDIUMTEXT` mediumtext, `type_LONGTEXT` longtext, `type_ENUM` enum('A','B','C') DEFAULT NULL, `type_SET` set('A','B','C') DEFAULT NULL, `type_BINARY` binary(10) DEFAULT NULL, `type_VARBINARY` varbinary(255) DEFAULT NULL, `type_TINYBLOB` tinyblob, `type_BLOB` blob, `type_MEDIUMBLOB` mediumblob, `type_LONGBLOB` longblob) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci",
          "CREATE TABLE `table_name` (`type_TINYINT` TINYINT DEFAULT NULL, `type_SMALLINT` SMALLINT DEFAULT NULL, `type_MEDIUMINT` MEDIUMINT DEFAULT NULL, `type_INT` INT DEFAULT NULL, `type_BIGINT` BIGINT DEFAULT NULL, `type_FLOAT` FLOAT DEFAULT NULL, `type_DOUBLE` DOUBLE DEFAULT NULL, `type_BIT` BIT(1) DEFAULT NULL, `type_DATE` DATE DEFAULT NULL, `type_TIME` TIME DEFAULT NULL, `type_DATETIME` DATETIME DEFAULT NULL, `type_TIMESTAMP` TIMESTAMP NULL DEFAULT NULL, `type_YEAR` YEAR DEFAULT NULL, `type_CHAR` CHAR(10) DEFAULT NULL, `type_VARCHAR` VARCHAR(255) DEFAULT NULL, `type_DECIMAL` DECIMAL(10, 2) DEFAULT NULL, `type_NUMERIC` DECIMAL(10, 2) DEFAULT NULL, `type_TINYTEXT` TINYTEXT, `type_TEXT` TEXT, `type_MEDIUMTEXT` MEDIUMTEXT, `type_LONGTEXT` LONGTEXT, `type_ENUM` ENUM('A', 'B', 'C') DEFAULT NULL, `type_SET` SET('A', 'B', 'C') DEFAULT NULL, `type_BINARY` BINARY(10) DEFAULT NULL, `type_VARBINARY` VARBINARY(255) DEFAULT NULL, `type_TINYBLOB` TINYBLOB, `type_BLOB` BLOB, `type_MEDIUMBLOB` MEDIUMBLOB, `type_LONGBLOB` LONGBLOB) ENGINE = INNODB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci",
        ],
      },
      {
        title: 'remove type keyword',
        sql: [
          `ALTER TABLE test ADD
          type varchar(255) NOT NULL DEFAULT ('default');`,
          "ALTER TABLE `test` ADD `type` VARCHAR(255) NOT NULL DEFAULT ('default')"
        ]
      },
      {
        title: 'string concatenator in where clause',
        sql: [
          "SELECT * from tests where name = 'test' || 'abc';",
          "SELECT * FROM `tests` WHERE `name` = 'test' || 'abc'"
        ]
      },
      {
        title: 'show create table',
        sql: [
          'SHOW CREATE TABLE `debug`',
          'SHOW CREATE TABLE `debug`'
        ]
      },
      {
        title: 'drop view stmt',
        sql: [
          'drop view test_view cascade',
          'DROP VIEW `test_view` CASCADE'
        ]
      },
      {
        title: 'column name startswith "column"',
        sql: [
          'ALTER TABLE table_name ADD column4 varchar(255)',
          'ALTER TABLE `table_name` ADD `column4` VARCHAR(255)'
        ]
      },
      {
        title: 'convert number to data type',
        sql: [
          'select convert(150, char)',
          'SELECT CONVERT(150, CHAR)'
        ]
      },
      {
        title: 'convert func to data type',
        sql: [
          'SELECT CONVERT(SEC_TO_TIME(2378), TIME);',
          'SELECT CONVERT(SEC_TO_TIME(2378), TIME)'
        ]
      },
      {
        title: 'drop trigger',
        sql: [
          'drop trigger schema1.trigger1',
          'DROP TRIGGER `schema1`.`trigger1`'
        ]
      },
      {
        title: 'drop trigger if exists',
        sql: [
          'drop trigger if exists trigger1',
          'DROP TRIGGER IF EXISTS `trigger1`'
        ]
      },
      {
        title: 'create trigger',
        sql: [
          'create trigger trigger1 before update on merge for each row set NEW.updated_at = current_timestamp()',
          'CREATE TRIGGER `trigger1` BEFORE UPDATE ON `merge` FOR EACH ROW SET `NEW`.`updated_at` = CURRENT_TIMESTAMP()'
        ]
      },
      {
        title: 'create trigger with trigger order',
        sql: [
          'create trigger trigger1 before update on merge for each row  follows trigger2 set NEW.updated_at = current_timestamp()',
          'CREATE TRIGGER `trigger1` BEFORE UPDATE ON `merge` FOR EACH ROW FOLLOWS `trigger2` SET `NEW`.`updated_at` = CURRENT_TIMESTAMP()'
        ]
      },
      {
        title: 'show columns from table',
        sql: [
          'SHOW COLUMNS FROM table_name',
          'SHOW COLUMNS FROM `table_name`'
        ]
      },
      {
        title: 'show indexes from table',
        sql: [
          'SHOW INDEXES FROM table_name',
          'SHOW INDEXES FROM `table_name`'
        ]
      },
      {
        title: 'show triggers',
        sql: [
          'SHOW TRIGGERS',
          'SHOW TRIGGERS'
        ]
      },
      {
        title: 'show status',
        sql: [
          'SHOW PROCEDURE STATUS',
          'SHOW PROCEDURE STATUS'
        ]
      },
      {
        title: 'alter table modify column',
        sql: [
          "ALTER TABLE gifshow.reporter MODIFY Column update_at BIGINT UNSIGNED NOT NULL COMMENT 'update_at';",
          "ALTER TABLE `gifshow`.`reporter` MODIFY COLUMN `update_at` BIGINT UNSIGNED NOT NULL COMMENT 'update_at'"
        ]
      },
      {
        title: 'escape char patten matching',
        sql: [
          "select c1 from t1 where c2 like 'abc' escape '!'",
          "SELECT `c1` FROM `t1` WHERE `c2` LIKE 'abc' ESCAPE '!'"
        ]
      },
      {
        title: 'frac can be missing',
        sql: [
          'SELECT *, a*1., b FROM t',
          'SELECT *, `a` * 1, `b` FROM `t`'
        ]
      },
      {
        title: 'show tables',
        sql: [
          'show tables',
          'SHOW TABLES',
        ]
      },
      {
        title: 'create table with set dataType',
        sql: [
          "CREATE TABLE `users` (`id` int unsigned NOT NULL AUTO_INCREMENT, `name` varchar(20) DEFAULT NULL, `score` float DEFAULT '0', `coins` set('gold','silver','bronze','white','black') DEFAULT NULL, PRIMARY KEY (`id`), UNIQUE KEY `name` (`name`)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_c",
          "CREATE TABLE `users` (`id` INT UNSIGNED NOT NULL AUTO_INCREMENT, `name` VARCHAR(20) DEFAULT NULL, `score` FLOAT DEFAULT '0', `coins` SET('gold', 'silver', 'bronze', 'white', 'black') DEFAULT NULL, PRIMARY KEY (`id`), UNIQUE KEY `name` (`name`)) ENGINE = INNODB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_c",
        ]
      },
      {
        title: 'nested subqueries',
        sql: [
          'select t.a,(select ( select POW(1 + 3, 2) from dual) from dual) from db.t',
          'SELECT `t`.`a`, (SELECT (SELECT POW(1 + 3, 2) FROM DUAL) FROM DUAL) FROM `db`.`t`'
        ]
      },
      {
        title: 'grant priv all',
        sql: [
          "GRANT ALL ON db1.* TO 'jeffrey'@'localhost';",
          "GRANT ALL ON `db1`.* TO 'jeffrey'@'localhost'"
        ]
      },
      {
        title: 'grant role',
        sql: [
          "GRANT 'role1', 'role2' TO 'user1'@'localhost', 'user2'@'localhost';",
          "GRANT 'role1', 'role2' TO 'user1'@'localhost', 'user2'@'localhost'"
        ]
      },
      {
        title: 'grant to role',
        sql: [
          "GRANT SELECT ON world.* TO 'role3';",
          "GRANT SELECT ON `world`.* TO 'role3'"
        ]
      },
      {
        title: 'grant priv type',
        sql: [
          "GRANT SELECT, INSERT ON mydb.* TO 'someuser'@'somehost';",
          "GRANT SELECT, INSERT ON `mydb`.* TO 'someuser'@'somehost'"
        ]
      },
      {
        title: 'grant priv type with columns',
        sql: [
          "GRANT SELECT (col1), INSERT (col1, col2) ON mydb.mytbl TO 'someuser'@'somehost';",
          "GRANT SELECT (`col1`), INSERT (`col1`, `col2`) ON `mydb`.`mytbl` TO 'someuser'@'somehost'"
        ]
      },
      {
        title: 'grant proxy',
        sql: [
          "GRANT PROXY ON 'localuser'@'localhost' TO 'externaluser'@'somehost';",
          "GRANT PROXY ON 'localuser'@'localhost' TO 'externaluser'@'somehost'"
        ]
      },
      {
        title: 'grant with option',
        sql: [
          "GRANT ALL ON *.* TO 'someuser'@'somehost' WITH GRANT OPTION",
          "GRANT ALL ON *.* TO 'someuser'@'somehost' WITH GRANT OPTION"
        ]
      },
      {
        title: 'convert using',
        sql: [
          `select convert(json_unquote(json_extract('{"thing": "252"}', "$.thing")) using utf8);`,
          `SELECT CONVERT(json_unquote(json_extract('{"thing": "252"}', "$.thing")) USING UTF8)`
        ]
      },
      {
        title: 'table option checksum and delay_key_write',
        sql: [
          'create table `users` (id int(11) not null) ENGINE=InnoDB AUTO_INCREMENT=10833 DEFAULT CHARSET=utf8 CHECKSUM=1 DELAY_KEY_WRITE=1 ROW_FORMAT=DYNAMIC',
          'CREATE TABLE `users` (`id` INT(11) NOT NULL) ENGINE = INNODB AUTO_INCREMENT = 10833 DEFAULT CHARSET = utf8 CHECKSUM = 1 DELAY_KEY_WRITE = 1 ROW_FORMAT = DYNAMIC'
        ]
      },
      {
        title: 'column with db prefix',
        sql: [
          'SELECT d.t.* FROM d.t',
          'SELECT `d`.`t`.* FROM `d`.`t`'
        ]
      },
      {
        title: 'extract year-month',
        sql: [
          "SELECT EXTRACT(YEAR_MONTH FROM '2023-10-10')",
          "SELECT EXTRACT(YEAR_MONTH FROM '2023-10-10')"
        ]
      },
      {
        title: 'table name starts with number',
        sql: [
          'SELECT * FROM 2023t',
          'SELECT * FROM `2023t`'
        ]
      },
      {
        title: 'table name starts with lodash ignore keywords',
        sql: [
          'SELECT * FROM _rows',
          'SELECT * FROM `_rows`'
        ]
      },
      {
        title: 'insert ignore into',
        sql: [
          'INSERT IGNORE INTO tableName SET id=1',
          'INSERT IGNORE INTO `tableName` SET `id` = 1'
        ]
      },
      {
        title: 'expr in column',
        sql: [
          'SELECT col_1 = 0 AS is_admin FROM sample_table;',
          'SELECT `col_1` = 0 AS `is_admin` FROM `sample_table`'
        ]
      },
      {
        title: 'set column name is keyword',
        sql: [
          "UPDATE go_draw_type SET go=0, drawType=0, changeTag=(go_draw_type.changeTag + 1), modifiedAt='2023-11-09 20:27:47.735 UTC' WHERE (go_draw_type.id IN (405) AND (go_draw_type.uuid='1EE7DD91-2893-4296-A3C6-F7F5A62A134F' AND 1=1))",
          "UPDATE `go_draw_type` SET `go` = 0, `drawType` = 0, `changeTag` = (`go_draw_type`.`changeTag` + 1), `modifiedAt` = '2023-11-09 20:27:47.735 UTC' WHERE (`go_draw_type`.`id` IN (405) AND (`go_draw_type`.`uuid` = '1EE7DD91-2893-4296-A3C6-F7F5A62A134F' AND 1 = 1))"
        ]
      },
      {
        title: 'unary operator',
        sql: [
          'SELECT -foo > 0; SELECT +foo > 0; SELECT ~foo > 0; SELECT !1 > 0',
          'SELECT -`foo` > 0 ; SELECT +`foo` > 0 ; SELECT ~`foo` > 0 ; SELECT !1 > 0'
        ]
      },
      {
        title: 'like pattern',
        sql: [
          `SELECT
          *
        FROM
          test
        WHERE
          name LIKE :pattern COLLATE utf8mb4_general_ci`,
          'SELECT * FROM `test` WHERE `name` LIKE :pattern COLLATE utf8mb4_general_ci'
        ]
      },
      {
        title: 'alter drop index',
        sql: [
          'ALTER TABLE table_name DROP INDEX index_name',
          'ALTER TABLE `table_name` DROP INDEX index_name'
        ]
      },
      {
        title: 'alter drop key',
        sql: [
          'ALTER TABLE table_name DROP key `key_name`',
          'ALTER TABLE `table_name` DROP KEY `key_name`'
        ]
      },
      {
        title: 'count args',
        sql: [
          'SELECT COUNT((A.col_1 = "03" AND A.col_2 ="") OR NULL) FROM sample_table A;',
          'SELECT COUNT((`A`.`col_1` = "03" AND `A`.`col_2` = "") OR NULL) FROM `sample_table` AS `A`'
        ]
      },
      {
        title: 'create user',
        sql: [
          "CREATE USER 'john'@'localhost' IDENTIFIED BY 'johnDoe1@'",
          "CREATE USER 'john'@'localhost' IDENTIFIED BY 'johnDoe1@'"
        ]
      },
      {
        title: 'cc',
        sql: [
          "CREATE USER 'joe'@'10.0.0.1' DEFAULT ROLE administrator, developer;",
          "CREATE USER 'joe'@'10.0.0.1' DEFAULT ROLE 'administrator', 'developer'"
        ]
      },
      {
        title: 'create user with password option',
        sql: [
          `CREATE USER 'jeffrey'@'localhost'
          IDENTIFIED WITH caching_sha2_password BY 'new_password'
          default role administrator, developer
          require ssl and x509
          with max_queries_per_hour 100
          PASSWORD EXPIRE INTERVAL 180 DAY
          FAILED_LOGIN_ATTEMPTS 3 PASSWORD_LOCK_TIME 2 account lock comment 'test comment' attribute '{"fname": "James", "lname": "Scott", "phone": "123-456-7890"}';`,
          `CREATE USER 'jeffrey'@'localhost' IDENTIFIED WITH caching_sha2_password BY 'new_password' DEFAULT ROLE 'administrator', 'developer' REQUIRE SSL AND X509 WITH MAX_QUERIES_PER_HOUR 100 PASSWORD EXPIRE INTERVAL 180 DAY FAILED_LOGIN_ATTEMPTS 3 PASSWORD_LOCK_TIME 2 ACCOUNT LOCK COMMENT 'test comment' ATTRIBUTE '{"fname": "James", "lname": "Scott", "phone": "123-456-7890"}'`
        ]
      },
      {
        title: 'check constraint',
        sql: [
          `CREATE TABLE \`table\`(
            \`name\` VARCHAR(255) CHECK(\`name\` LIKE 'ABC%' AND LENGTH(\`name\`) >= 5),
            \`Int11\` int(11) DEFAULT NULL CHECK (\`Int11\` MOD 5 = 0)
          );`,
          "CREATE TABLE `table` (`name` VARCHAR(255) CHECK (`name` LIKE 'ABC%' AND LENGTH(`name`) >= 5), `Int11` INT(11) DEFAULT NULL CHECK (`Int11` MOD 5 = 0))"
        ]
      },
      {
        title: 'show index',
        sql: [
          'show index from user',
          'SHOW INDEX FROM `user`'
        ]
      },
      {
        title: 'collate in where clause include parentheses',
        sql: [
          "SELECT * FROM product WHERE (id = '1' OR id = '2') COLLATE utf8mb4_general_ci;",
          "SELECT * FROM `product` WHERE (`id` = '1' OR `id` = '2') COLLATE utf8mb4_general_ci"
        ]
      },
      {
        title: 'count args',
        sql: [
          `SELECT
          DATE( o.date ) AS date,
          COUNT( DISTINCT o.user_id, operation_type = 0 OR NULL ) AS operateOpenCount,
          COUNT( DISTINCT o.user_id, ( operation_type = 0 AND jump_status = 3 ) OR NULL ) AS realityOpenCount,
          COUNT( DISTINCT o.user_id, operation_type = 1 OR NULL ) AS operateCloseCount,
          COUNT( DISTINCT o.user_id, ( operation_type = 1 AND jump_status = 3 ) OR NULL ) AS realityCloseCount
        FROM
          (
        SELECT
          id,
          user_id,
          operation_type,
          jump_status,
          operation_time,
          rider_type,
        IF
          ( EXTRACT( HOUR FROM operation_time ) >= 16, DATE_ADD( DATE( operation_time ), INTERVAL 1 DAY ), DATE( operation_time ) ) AS date
        FROM
          labour_insurance_operation
          ) AS o
          LEFT JOIN labour_user u ON o.user_id = u.id
          LEFT JOIN labour_user_group_user gu ON o.user_id = gu.user_id
          AND gu.STATUS = 0
        GROUP BY
          o.date`,
          'SELECT DATE(`o`.`date`) AS `date`, COUNT(DISTINCT `o`.`user_id`, `operation_type` = 0 OR NULL) AS `operateOpenCount`, COUNT(DISTINCT `o`.`user_id`, (`operation_type` = 0 AND `jump_status` = 3) OR NULL) AS `realityOpenCount`, COUNT(DISTINCT `o`.`user_id`, `operation_type` = 1 OR NULL) AS `operateCloseCount`, COUNT(DISTINCT `o`.`user_id`, (`operation_type` = 1 AND `jump_status` = 3) OR NULL) AS `realityCloseCount` FROM (SELECT `id`, `user_id`, `operation_type`, `jump_status`, `operation_time`, `rider_type`, IF(EXTRACT(HOUR FROM `operation_time`) >= 16, DATE_ADD(DATE(`operation_time`), INTERVAL 1 DAY), DATE(`operation_time`)) AS `date` FROM `labour_insurance_operation`) AS `o` LEFT JOIN `labour_user` AS `u` ON `o`.`user_id` = `u`.`id` LEFT JOIN `labour_user_group_user` AS `gu` ON `o`.`user_id` = `gu`.`user_id` AND `gu`.`STATUS` = 0 GROUP BY `o`.`date`'
        ]
      },
      {
        title: 'alter table with after column',
        sql: [
          "ALTER TABLE product MODIFY COLUMN type enum('one','two') NOT NULL AFTER name",
          "ALTER TABLE `product` MODIFY COLUMN `type` ENUM('one', 'two') NOT NULL AFTER `name`"
        ]
      },
      {
        title: 'alter table with first column',
        sql: [
          "ALTER TABLE product MODIFY COLUMN type enum('one','two') NOT NULL FIRST",
          "ALTER TABLE `product` MODIFY COLUMN `type` ENUM('one', 'two') NOT NULL FIRST"
        ]
      },
      {
        title: 'create table with check constraint',
        sql: [
          'CREATE TABLE `Pattern` (`IsInterpolated` INT NOT NULL, `Value` DOUBLE, CONSTRAINT `CHK_Value_IsInterpolated` CHECK ((`Value` IS NOT NULL) OR (`IsInterpolated` = 0)));',
          'CREATE TABLE `Pattern` (`IsInterpolated` INT NOT NULL, `Value` DOUBLE, CONSTRAINT `CHK_Value_IsInterpolated` CHECK ((`Value` IS NOT NULL) OR (`IsInterpolated` = 0)))'
        ]
      },
      {
        title: 'expr in aggr func',
        sql: [
          'select a.*,sum(b.f_hits_number) hits,sum(b.f_helpful=1) helpful from t_xxxx a left join t_bbb b on a.f_id = b.question_name_id group by a.f_id',
          'SELECT `a`.*, SUM(`b`.`f_hits_number`) AS `hits`, SUM(`b`.`f_helpful` = 1) AS `helpful` FROM `t_xxxx` AS `a` LEFT JOIN `t_bbb` AS `b` ON `a`.`f_id` = `b`.`question_name_id` GROUP BY `a`.`f_id`'
        ]
      },
      {
        title: 'like "\\t" in string',
        sql: [
          "SELECT d.Fdrug_hash_id FROM t_xxxx d where  d.Fapproval_number like '\tH20190022%'",
          "SELECT `d`.`Fdrug_hash_id` FROM `t_xxxx` AS `d` WHERE `d`.`Fapproval_number` LIKE '\tH20190022%'"
        ]
      },
      {
        title: 'multiple set',
        sql: [
          "SET @_mystoredprocedure_0='1',@_mystoredprocedure_1='2'",
          "SET @_mystoredprocedure_0 = '1', @_mystoredprocedure_1 = '2'"
        ]
      },
      {
        title: 'create table for key',
        sql: [
          `CREATE TABLE some_table (
            col JSON,
            KEY \`idx_col\` ((CAST(\`col\` AS CHAR(12) ARRAY)))
          );`,
          'CREATE TABLE `some_table` (`col` JSON, KEY idx_col ((CAST(`col` AS CHAR(12) ARRAY))))'
        ]
      },
      {
        title: 'with rollup',
        sql: [
          'SELECT year, country, product, SUM(profit) AS profit FROM sales GROUP BY year, country, product WITH ROLLUP;',
          'SELECT `year`, `country`, `product`, SUM(`profit`) AS `profit` FROM `sales` GROUP BY `year`, `country`, `product` WITH ROLLUP'
        ]
      },
      {
        title: 'character set quoted ident',
        sql: [
          `CREATE TABLE \`Table\` (
              TableID INTEGER PRIMARY KEY,
              IsAbstract BOOLEAN,
              HasOpenColumns BOOLEAN,
              HasOpenRows BOOLEAN,
              HasOpenSheets BOOLEAN,
              IsNormalised BOOLEAN,
              IsFlat BOOLEAN,
              RowGUID VARCHAR(16)
          ) CHARACTER SET 'UTF8';`,
          'CREATE TABLE `Table` (`TableID` INTEGER PRIMARY KEY, `IsAbstract` BOOLEAN, `HasOpenColumns` BOOLEAN, `HasOpenRows` BOOLEAN, `HasOpenSheets` BOOLEAN, `IsNormalised` BOOLEAN, `IsFlat` BOOLEAN, `RowGUID` VARCHAR(16)) CHARACTER SET \'UTF8\''
        ]
      },
      {
        title: 'collate',
        sql: [
          'select * from test order by id COLLATE utf8mb4_unicode_ci',
          'SELECT * FROM `test` ORDER BY `id` COLLATE utf8mb4_unicode_ci ASC'
        ]
      },
      {
        title: 'collate with symbol and value',
        sql: [
          'select * from test where id COLLATE utf8mb4_unicode_ci = abc',
          'SELECT * FROM `test` WHERE `id` COLLATE utf8mb4_unicode_ci = `abc`'
        ]
      },
      {
        title: 'explain stmt',
        sql: [
          'EXPLAIN SELECT * FROM incidents where id > 10 and is_delete = 0',
          'EXPLAIN SELECT * FROM `incidents` WHERE `id` > 10 AND `is_delete` = 0'
        ]
      },
      {
        title: 'column options order',
        sql: [
          "alter table a modify column b VARCHAR(200) GENERATED ALWAYS AS (json_unquote(json_extract(`json`, '$.b'))) STORED COMMENT 'some comment'",
          "ALTER TABLE `a` MODIFY COLUMN `b` VARCHAR(200) GENERATED ALWAYS AS (json_unquote(json_extract(`json`, '$.b'))) STORED COMMENT 'some comment'"
        ]
      },
      {
        title: 'function name can be wrapped with brackets only',
        sql: [
          `insert into \`test\` (\`t1\`,\`t2\`,\`t3\`,\`t4\`,\`t5\`) values
            (0,1,334,'21.42','   '),
            (0,1,335,'23.lua',' select(\\'#\\', ...)'),
            (0,1,334,'21.42','   ');`,
          "INSERT INTO `test` (t1, t2, t3, t4, t5) VALUES (0,1,334,'21.42','   '), (0,1,335,'23.lua',' select(\\'#\\', ...)'), (0,1,334,'21.42','   ')"
        ]
      },
      {
        title: 'from table alias in parentheses',
        sql: [
          "SELECT DISTINCT `pv`.`text` as product_page_text, `pv`.`lp_url`, `pp`.`short_label` as product_item_text, `pp`.`id` as promoid, `pv`.`id` as visibility_id, `pp`.`tnc` FROM (`product_promotion` pp) JOIN `promotion_visibility` pv ON `pv`.`promotion_id`=`pp`.`id` WHERE `pv`.`property` = 'app_product_page_text' AND `pp`.`start_date` < 1724305037 AND `pp`.`end_date` > 1724305037 AND `pv`.`is_active` = 1 AND `pp`.`is_active` = 1 AND `pp`.`id` IN ('5725,8560') ORDER BY `pp`.`priority` DESC",
          "SELECT DISTINCT `pv`.`text` AS `product_page_text`, `pv`.`lp_url`, `pp`.`short_label` AS `product_item_text`, `pp`.`id` AS `promoid`, `pv`.`id` AS `visibility_id`, `pp`.`tnc` FROM (`product_promotion` AS `pp`) INNER JOIN `promotion_visibility` AS `pv` ON `pv`.`promotion_id` = `pp`.`id` WHERE `pv`.`property` = 'app_product_page_text' AND `pp`.`start_date` < 1724305037 AND `pp`.`end_date` > 1724305037 AND `pv`.`is_active` = 1 AND `pp`.`is_active` = 1 AND `pp`.`id` IN ('5725,8560') ORDER BY `pp`.`priority` DESC",
        ]
      },
      {
        title: 'text data type with length',
        sql: [
          'CREATE TABLE `ys_map_info` (`detail` TEXT(65535));',
          'CREATE TABLE `ys_map_info` (`detail` TEXT(65535))'
        ]
      },
      {
        title: 'convert to signed or unsigned',
        sql: [
          "SELECT * FROM `foo` WHERE CONVERT(REPLACE(id, '123', ''), SIGNED) > 0",
          "SELECT * FROM `foo` WHERE CONVERT(REPLACE(`id`, '123', ''), SIGNED) > 0",
        ]
      },
      {
        title: 'convert additive expr',
        sql: [
          'select convert(a-b,DECIMAL(10,2)) as a from test',
          'SELECT CONVERT(`a` - `b`, DECIMAL(10, 2)) AS `a` FROM `test`'
        ]
      },
      {
        title: 'bit data type',
        sql: [
          'CREATE TABLE visits (done bit);',
          'CREATE TABLE `visits` (`done` BIT)'
        ]
      },
      {
        title: 'column name start with digit',
        sql: [
          'select 4k_pic from table1',
          'SELECT `4k_pic` FROM `table1`'
        ]
      },
      {
        title: 'create table not null position',
        sql: [
          `create table \`d\` (
              \`id\` int (11) primary key auto_increment not null,
              \`d_name\` varchar(15) not null,
              \`d_id\` int(11) generated always as (cast(trim(d_name) as signed) ) virtual not null
          );`,
          'CREATE TABLE `d` (`id` INT(11) NOT NULL AUTO_INCREMENT PRIMARY KEY, `d_name` VARCHAR(15) NOT NULL, `d_id` INT(11) GENERATED ALWAYS AS (CAST(TRIM(`d_name`) AS SIGNED)) VIRTUAL NOT NULL)'
        ]
      },
      {
        title: 'lateral derived tables',
        sql: [
          'SELECT * FROM table1, LATERAL (SELECT * FROM table2 WHERE table2.id = table1.id) AS subquery',
          'SELECT * FROM `table1`, LATERAL (SELECT * FROM `table2` WHERE `table2`.`id` = `table1`.`id`) AS `subquery`'
        ]
      },
      {
        title: 'collate expression with column',
        sql: [
          'SELECT users.id FROM users LEFT JOIN orders ON users.id COLLATE utf8mb4_general_ci = orders.user_id;',
          'SELECT `users`.`id` FROM `users` LEFT JOIN `orders` ON `users`.`id` COLLATE utf8mb4_general_ci = `orders`.`user_id`',
        ]
      },
      {
        title: 'trim expr from',
        sql: [
          `create table \`table1\` (
              \`id\` int primary key not null,
              \`data\` varchar(255) not null,
              \`removed_id\` varchar(55) GENERATED ALWAYS AS (
                    trim(
                        trailing concat('.',substring_index(\`data\`,'.',-(3)))
                        from
                        trim(leading concat(substring_index(\`data\`,'.',3),'.') from \`data\`)
                    )
                ) STORED
          );`,
          "CREATE TABLE `table1` (`id` INT NOT NULL PRIMARY KEY, `data` VARCHAR(255) NOT NULL, `removed_id` VARCHAR(55) GENERATED ALWAYS AS (TRIM(TRAILING concat('.', substring_index(`data`, '.', -(3))) FROM TRIM(LEADING concat(substring_index(`data`, '.', 3), '.') FROM `data`))) STORED)"
        ]
      },
      {
        title: 'assign with alias',
        sql: [
          'SELECT T2.id FROM ( SELECT @r AS _id, (SELECT @r := parent_id FROM product_category WHERE id = _id AND is_active = 1) AS parent_id, @l := @l + 1 AS lvl FROM (SELECT @r := :catId, @l := 0) vars, product_category h WHERE @r <> 0) T1 JOIN product_category T2 ON T1._id = T2.id ORDER BY T1.lvl DESC;',
          'SELECT `T2`.`id` FROM (SELECT @r AS `_id`, (SELECT @r := `parent_id` FROM `product_category` WHERE `id` = `_id` AND `is_active` = 1) AS `parent_id`, @l := @l + 1 AS `lvl` FROM (SELECT @r := :catId, @l := 0) AS `vars`, `product_category` AS `h` WHERE @r <> 0) AS `T1` INNER JOIN `product_category` AS `T2` ON `T1`.`_id` = `T2`.`id` ORDER BY `T1`.`lvl` DESC',
        ]
      },
      {
        title: 'table ref list with join after parentheses',
        sql: [
          'select * from (`table`, `table2` as `t2`, `jacob` as `jacobian`) left join`table3` as `t3` on`t2`.`id` = `t3`.`table2_id`',
          'SELECT * FROM (`table`, `table2` AS `t2`, `jacob` AS `jacobian`) LEFT JOIN `table3` AS `t3` ON `t2`.`id` = `t3`.`table2_id`'
        ]
      },
      {
        title: 'newline in string',
        sql: [
          `SELECT "asd
          "`,
          `SELECT "asd
          "`
        ]
      },
      {
        title: 'join using quoted ident',
        sql: [
          `SELECT * FROM employees
            inner join salaries using (emp_no)
          order by emp_no desc;

          SELECT * FROM \`employees\`
          INNER JOIN \`salaries\` USING (\`emp_no\`)
          ORDER BY \`emp_no\` DESC;`,
          'SELECT * FROM `employees` INNER JOIN `salaries` USING (emp_no) ORDER BY `emp_no` DESC ; SELECT * FROM `employees` INNER JOIN `salaries` USING (`emp_no`) ORDER BY `emp_no` DESC'
        ]
      },
      {
        titel: 'alter table truncate partiton',
        sql: [
          'ALTER TABLE test_table TRUNCATE PARTITION p202503,p202504;',
          'ALTER TABLE `test_table` TRUNCATE PARTITION `p202503`, `p202504`'
        ]
      },
      {
        title: 'alter table add partition',
        sql: [
          'ALTER TABLE test_table ADD PARTITION (PARTITION p202503 VALUES LESS THAN (20250301), PARTITION p202504 VALUES LESS THAN (20250401));',
          'ALTER TABLE `test_table` ADD PARTITION (PARTITION p202503 VALUES LESS THAN (20250301), PARTITION p202504 VALUES LESS THAN (20250401))'
        ]
      },
      {
        title: 'transaction stmt',
        sql: [
          'start transaction',
          'START TRANSACTION'
        ]
      },
      {
        title: 'keyword in database and table name',
        sql: [
          'SELECT * FROM system.tables;',
          'SELECT * FROM `system`.`tables`'
        ]
      },
      {
        title: 'interval expr with parentheses',
        sql: [
          'SELECT * FROM T WHERE date BETWEEN start AND start + INTERVAL (duration + 1) DAY',
          'SELECT * FROM `T` WHERE `date` BETWEEN `start` AND `start` + INTERVAL (`duration` + 1) DAY'
        ]
      },
      {
        title: 'join using clause',
        sql: [
          'SELECT * FROM A JOIN (B JOIN C USING (x)) USING (y)',
          'SELECT * FROM `A` INNER JOIN (`B` INNER JOIN `C` USING (x)) USING (y)'
        ]
      },
      {
        title: 'join on clause',
        sql: [
          'SELECT * FROM A JOIN (B JOIN C ON B.x = C.x) ON A.y = C.y',
          'SELECT * FROM `A` INNER JOIN (`B` INNER JOIN `C` ON `B`.`x` = `C`.`x`) ON `A`.`y` = `C`.`y`'
        ]
      },
      {
        title: 'arithmetic and in expr',
        sql: [
          'SELECT * FROM T1 WHERE a = b IN (SELECT flag FROM T2)',
          'SELECT * FROM `T1` WHERE `a` = `b` IN (SELECT `flag` FROM `T2`)'
        ]
      },
      {
        title: 'with cte recursive',
        sql: [
          `WITH RECURSIVE
          T AS (
              SELECT 'foo'
          ),
          U AS (
              SELECT 'bar'
          )
          SELECT * FROM T, U`,
          "WITH RECURSIVE `T` AS (SELECT 'foo'), `U` AS (SELECT 'bar') SELECT * FROM `T`, `U`"
        ]
      },
      {
        title: 'xor operator',
        sql: [
          "SELECT * FROM T WHERE a LIKE 'foobar%' XOR c = d",
          "SELECT * FROM `T` WHERE `a` LIKE 'foobar%' XOR `c` = `d`"
        ]
      },
      {
        title: 'support accentuated identifiers',
        sql: [
          "SELECT crème AS brûlée FROM café WHERE théâtre = 'Molière'",
          "SELECT `crème` AS `brûlée` FROM `café` WHERE `théâtre` = 'Molière'"
        ]
      },
      {
        title: 'support accentuated identifiers',
        sql: [
          "SELECT crème AS brûlée FROM café WHERE âtre = 'Molière'",
          "SELECT `crème` AS `brûlée` FROM `café` WHERE `âtre` = 'Molière'"
        ]
      },
      {
        title: 'with clause',
        sql: [
          "WITH T AS (VALUES ROW('foobar')) SELECT * FROM T",
          "WITH `T` AS (VALUES ROW('foobar')) SELECT * FROM `T`"
        ]
      },
      {
        title: 'except clause',
        sql: [
          "SELECT * FROM T1 EXCEPT SELECT * FROM T2",
          "SELECT * FROM `T1` EXCEPT SELECT * FROM `T2`"
        ]
      },
      {
        title: 'or and expr in aggr_fun_smma',
        sql: [
          "SELECT SUM(a = 'a' AND b = 1) as foo FROM bar;",
          "SELECT SUM(`a` = 'a' AND `b` = 1) AS `foo` FROM `bar`"
        ]
      },
      {
        title: 'select * with no space between * and select',
        sql: [
          "SELECT* FROM T1",
          "SELECT * FROM `T1`"
        ]
      },
      {
        title: 'null safe equal operator',
        sql: [
          "SELECT * FROM T1 WHERE a <=> b",
          "SELECT * FROM `T1` WHERE `a` <=> `b`"
        ]
      },
      {
        title: 'null safe equal operator with null',
        sql: [
          "SELECT * FROM T1 WHERE a <=> NULL",
          "SELECT * FROM `T1` WHERE `a` <=> NULL"
        ]
      },
    ]
    SQL_LIST.forEach(sqlInfo => {
      const { title, sql } = sqlInfo
      it(`should support ${title}`, () => {
        expect(getParsedSql(sql[0])).to.equal(sql[1])
      })
      it(`should support ${title} in mariadb`, () => {
        expect(getParsedSql(sql[0], mariadb)).to.equal(sql[1])
      })
    })

    it('should throw error when args is not right', () => {
      let sql = `select convert(json_unquote(json_extract('{"thing": "252"}', "$.thing")));`
      expect(parser.astify.bind(parser, sql)).to.throw('Expected "!=", "#", "#-", "#>", "#>>", "%", "&", "&&", "*", "+", ",", "-", "--", "->", "->>", "/", "/*", "<", "<<", "<=", "<=>", "<>", "<@", "=", ">", ">=", ">>", "?", "?&", "?|", "@>", "AND", "BETWEEN", "COLLATE", "IN", "IS", "LIKE", "NOT", "ON", "OR", "OVER", "REGEXP", "RLIKE", "USING", "XOR", "^", "div", "mod", "|", "||", or [ \\t\\n\\r] but ")" found.')
      expect(parser.astify.bind(parser, 'select convert("");')).to.throw('Expected "!=", "#", "#-", "#>", "#>>", "%", "&", "&&", "*", "+", ",", "-", "--", "->", "->>", "/", "/*", "<", "<<", "<=", "<=>", "<>", "<@", "=", ">", ">=", ">>", "?", "?&", "?|", "@>", "AND", "BETWEEN", "COLLATE", "IN", "IS", "LIKE", "NOT", "OR", "REGEXP", "RLIKE", "USING", "XOR", "^", "div", "mod", "|", "||", or [ \\t\\n\\r] but ")" found.')
      sql = 'SELECT AVG(Quantity,age) FROM table1;'
      expect(parser.astify.bind(parser, sql)).to.throw('Expected "!=", "#", "#-", "#>", "#>>", "%", "&", "&&", "(", ")", "*", "+", "-", "--", "->", "->>", ".", "/", "/*", "<", "<<", "<=", "<=>", "<>", "<@", "=", ">", ">=", ">>", "?", "?&", "?|", "@>", "AND", "BETWEEN", "COLLATE", "IN", "IS", "LIKE", "NOT", "OR", "REGEXP", "RLIKE", "XOR", "^", "div", "mod", "|", "||", [ \\t\\n\\r], [A-Za-z0-9_$\\x80-￿], or [A-Za-z0-9_:一-龥À-ſ] but "," found')
    })

    it('should join multiple table with comma', () => {
      const sql = 'SELECT * FROM t1 INNER JOIN t2 ON t1.id = t2.id, t3 AS tbl'
      let ast = parser.astify(sql)
      const tbl = { db: null, table: 't3', as: 'tbl' }
      const backSQL = 'SELECT * FROM `t1` INNER JOIN `t2` ON `t1`.`id` = `t2`.`id`, `t3` AS `tbl`'
      expect(ast.from[2]).to.be.eql(tbl)
      expect(parser.sqlify(ast)).to.be.equal(backSQL)
      ast = parser.astify(sql, mariadb)
      expect(ast.from[2]).to.be.eql(tbl)
      expect(parser.sqlify(ast, mariadb)).to.be.equal(backSQL)
    })

    it('should have spaces between keywords', () => {
      const sql = 'CREATE TABLE `foo` (`id` int UNIQUEKEYONUPDATECASCADE)'
      expect(parser.astify.bind(parser, sql)).to.throw('Expected "#", ")", ",", "--", "/*", "AS", "AUTO_INCREMENT", "CHARACTER", "CHARSET", "CHECK", "COLLATE", "COLUMN_FORMAT", "COMMENT", "CONSTRAINT", "DEFAULT", "GENERATED", "INVISIBLE", "KEY", "NOT NULL", "NULL", "PRIMARY", "REFERENCES", "SRID", "STORAGE", "UNIQUE", "VISIBLE", "WITH", "WITHOUT", or [ \\t\\n\\r] but "O" found.')
      expect(parser.astify.bind(parser, sql, mariadb)).to.throw('Expected "#", ")", ",", "--", "/*", "AUTO_INCREMENT", "CHARACTER", "CHARSET", "CHECK", "COLLATE", "COLUMN_FORMAT", "COMMENT", "CONSTRAINT", "DEFAULT", "GENERATED", "INVISIBLE", "KEY", "NOT NULL", "NULL", "PRIMARY", "REFERENCES", "SRID", "STORAGE", "UNIQUE", "VISIBLE", "WITH", "WITHOUT", or [ \\t\\n\\r] but "O" found.')
    })

    describe('column clause', () => {
      it('should support fulltext search', () => {
        const sqlList = [
          'SELECT MATCH (`label`) AGAINST (?) AS `score` FROM `TABLE` ORDER BY `score` DESC',
          'SELECT MATCH (`label`) AGAINST (?) AS `score`, MATCH (`id`, `name`) AGAINST (?) FROM `TABLE` ORDER BY `score` DESC',
          'SELECT `label` FROM `TABLE` WHERE MATCH (`label`) AGAINST (?) > 0 ORDER BY `label` DESC',
          'SELECT `label`, MATCH (`label`) AGAINST (?) AS `score` FROM `TABLE` ORDER BY `score` DESC',
          'SELECT MATCH (`label`) AGAINST (?) AS `score` FROM `TABLE` WHERE MATCH (`label`) AGAINST (?) > 0 ORDER BY `score` DESC',
          'SELECT `label`, MATCH (`label`) AGAINST (?) AS `score` FROM `TABLE` WHERE MATCH (`label`) AGAINST (?) > 0 ORDER BY `score` DESC',
          'SELECT `label` FROM `TABLE` ORDER BY MATCH (`label`) AGAINST (?) DESC',
          'SELECT MATCH (`label`) AGAINST (? IN BOOLEAN MODE) AS `score` FROM `TABLE` ORDER BY `score` DESC',
          'SELECT `label` FROM `TABLE` WHERE MATCH (`label`) AGAINST (? IN BOOLEAN MODE) > 0 ORDER BY `label` DESC',
          'SELECT `label`, MATCH (`label`) AGAINST (? IN BOOLEAN MODE) AS `score` FROM `TABLE` ORDER BY `score` DESC',
          'SELECT MATCH (`label`) AGAINST (? IN BOOLEAN MODE) AS `score` FROM `TABLE` WHERE MATCH (`label`) AGAINST (? IN BOOLEAN MODE) > 0 ORDER BY `score` DESC',
          'SELECT `label`, MATCH (`label`) AGAINST (? IN BOOLEAN MODE) AS `score` FROM `TABLE` WHERE MATCH (`label`) AGAINST (? IN BOOLEAN MODE) > 0 ORDER BY `score` DESC',
          'SELECT `label` FROM `TABLE` ORDER BY MATCH (`label`) AGAINST (? IN BOOLEAN MODE) DESC',
          'SELECT MATCH (`label`) AGAINST (? IN NATURAL LANGUAGE MODE) AS `score` FROM `TABLE` ORDER BY `score` DESC',
          'SELECT `label` FROM `TABLE` WHERE MATCH (`label`) AGAINST (? IN NATURAL LANGUAGE MODE) > 0 ORDER BY `label` DESC',
          'SELECT `label`, MATCH (`label`) AGAINST (? IN NATURAL LANGUAGE MODE) AS `score` FROM `TABLE` ORDER BY `score` DESC',
          'SELECT MATCH (`label`) AGAINST (? IN NATURAL LANGUAGE MODE) AS `score` FROM `TABLE` WHERE MATCH (`label`) AGAINST (? IN NATURAL LANGUAGE MODE) > 0 ORDER BY `score` DESC',
          'SELECT `label`, MATCH (`label`) AGAINST (? IN NATURAL LANGUAGE MODE) AS `score` FROM `TABLE` WHERE MATCH (`label`) AGAINST (? IN NATURAL LANGUAGE MODE) > 0 ORDER BY `score` DESC',
          'SELECT `label` FROM `TABLE` ORDER BY MATCH (`label`) AGAINST (? IN NATURAL LANGUAGE MODE) DESC',
          'SELECT MATCH (`label`) AGAINST (? IN NATURAL LANGUAGE MODE WITH QUERY EXPANSION) AS `score` FROM `TABLE` ORDER BY `score` DESC',
          'SELECT `label` FROM `TABLE` WHERE MATCH (`label`) AGAINST (? IN NATURAL LANGUAGE MODE WITH QUERY EXPANSION) > 0 ORDER BY `label` DESC',
          'SELECT `label`, MATCH (`label`) AGAINST (? IN NATURAL LANGUAGE MODE WITH QUERY EXPANSION) AS `score` FROM `TABLE` ORDER BY `score` DESC',
          'SELECT MATCH (`label`) AGAINST (? IN NATURAL LANGUAGE MODE WITH QUERY EXPANSION) AS `score` FROM `TABLE` WHERE MATCH (`label`) AGAINST (? IN NATURAL LANGUAGE MODE WITH QUERY EXPANSION) > 0 ORDER BY `score` DESC',
          'SELECT `label`, MATCH (`label`) AGAINST (? IN NATURAL LANGUAGE MODE WITH QUERY EXPANSION) AS `score` FROM `TABLE` WHERE MATCH (`label`) AGAINST (? IN NATURAL LANGUAGE MODE WITH QUERY EXPANSION) > 0 ORDER BY `score` DESC',
          'SELECT `label` FROM `TABLE` ORDER BY MATCH (`label`) AGAINST (? IN NATURAL LANGUAGE MODE WITH QUERY EXPANSION) DESC',
          'SELECT MATCH (`label`) AGAINST (? WITH QUERY EXPANSION) AS `score` FROM `TABLE` ORDER BY `score` DESC',
          'SELECT `label` FROM `TABLE` WHERE MATCH (`label`) AGAINST (? WITH QUERY EXPANSION) > 0 ORDER BY `label` DESC',
          'SELECT `label`, MATCH (`label`) AGAINST (? WITH QUERY EXPANSION) AS `score` FROM `TABLE` ORDER BY `score` DESC',
          'SELECT MATCH (`label`) AGAINST (? WITH QUERY EXPANSION) AS `score` FROM `TABLE` WHERE MATCH (`label`) AGAINST (? WITH QUERY EXPANSION) > 0 ORDER BY `score` DESC',
          'SELECT `label`, MATCH (`label`) AGAINST (? WITH QUERY EXPANSION) AS `score` FROM `TABLE` WHERE MATCH (`label`) AGAINST (? WITH QUERY EXPANSION) > 0 ORDER BY `score` DESC',
          'SELECT `label` FROM `TABLE` ORDER BY MATCH (`label`) AGAINST (? WITH QUERY EXPANSION) DESC',
        ]
        sqlList.forEach(sql => {
          expect(getParsedSql(sql)).to.equal(sql)
          expect(getParsedSql(sql, mariadb)).to.equal(sql)
        })
      })

      it('should throw error when colum is select stmt', () => {
        let sql = 'select\nselect * from test_table'
        let fun = parser.astify.bind(parser, sql)
        expect(fun).to.throw('invalid column clause with select statement')
        sql = 'select\nselect * from test_table and \nselect * from test_table2'
        fun = parser.astify.bind(parser, sql)
        expect(fun).to.throw('invalid column clause with select statement')
      })

      it('should support bit function and operators', () => {
        const sqlList = [
          'SELECT 127 | 128, 128 << 2, BIT_COUNT(15)',
          `SELECT '127' | '128', '128' << 2, BIT_COUNT('15')`,
          `SELECT X'7F' | X'80', X'80' << 2, BIT_COUNT(X'0F')`,
          `SELECT HEX(UUID_TO_BIN('6ccd780c-baba-1026-9564-5b8c656024db'))`,
          `SELECT HEX(INET6_ATON('fe80::219:d1ff:fe91:1a72'))`,
          `SELECT X'40' | X'01', b'11110001' & b'01001111'`,
          `SELECT _BINARY X'40' | X'01', b'11110001' & _BINARY b'01001111'`,
          `SELECT _BINARY X'4040404040404040' | X'0102030405060708'`,
          `SELECT 64 | 1, X'40' | X'01'`,
        ]
        sqlList.forEach(sql => {
          expect(getParsedSql(sql)).to.equal(sql)
          expect(getParsedSql(sql, mariadb)).to.equal(sql)
        })
      })
    })

    describe('into', () => {
      it('should support select into variables', () => {
        let sql = 'SELECT * INTO @myvar FROM t1;'
        let parsedSQL = 'SELECT * INTO @myvar FROM `t1`'
        expect(getParsedSql(sql)).to.equal(parsedSQL)
        expect(getParsedSql(sql, mariadb)).to.equal(parsedSQL)
        sql = 'SELECT * FROM t1 INTO @myvar FOR UPDATE;'
        parsedSQL = 'SELECT * FROM `t1` INTO @myvar FOR UPDATE'
        expect(getParsedSql(sql)).to.equal(parsedSQL)
        expect(getParsedSql(sql, mariadb)).to.equal(parsedSQL)
        sql = 'SELECT * FROM t1 FOR UPDATE INTO @myvar;'
        parsedSQL = 'SELECT * FROM `t1` FOR UPDATE INTO @myvar'
        expect(getParsedSql(sql)).to.equal(parsedSQL)
        expect(getParsedSql(sql, mariadb)).to.equal(parsedSQL)
        sql = 'SELECT id, data INTO @x, @y FROM test.t1 LIMIT 1;'
        parsedSQL = 'SELECT `id`, `data` INTO @x, @y FROM `test`.`t1` LIMIT 1'
        expect(getParsedSql(sql)).to.equal(parsedSQL)
        expect(getParsedSql(sql, mariadb)).to.equal(parsedSQL)
      })

      it('should support select into outfile', () => {
        const sql = `SELECT * FROM (VALUES ROW(1,2,3),ROW(4,5,6),ROW(7,8,9)) AS t
        INTO OUTFILE '/tmp/select-values.txt';`
        const parsedSQL = "SELECT * FROM (VALUES ROW(1,2,3), ROW(4,5,6), ROW(7,8,9)) AS `t` INTO OUTFILE '/tmp/select-values.txt'"
        expect(getParsedSql(sql)).to.equal(parsedSQL)
        expect(getParsedSql(sql, mariadb)).to.equal(parsedSQL)
      })

      it('should support select into dumpfile', () => {
        const sql = `SELECT * FROM (VALUES ROW(1,2,3),ROW(4,5,6),ROW(7,8,9)) AS t
        INTO DUMPFILE '/tmp/select-values.txt';`
        const parsedSQL = "SELECT * FROM (VALUES ROW(1,2,3), ROW(4,5,6), ROW(7,8,9)) AS `t` INTO DUMPFILE '/tmp/select-values.txt'"
        expect(getParsedSql(sql)).to.equal(parsedSQL)
        expect(getParsedSql(sql, mariadb)).to.equal(parsedSQL)
      })

      it('should return empty when into is null', () => {
        expect(selectIntoToSQL()).to.be.undefined
        expect(selectIntoToSQL({})).to.be.undefined
      })
    })
    describe('load data', () => {
      it('should support load data', () => {
        let sql = `LOAD DATA LOCAL INFILE "mycsv.csv" INTO TABLE mytable FIELDS TERMINATED BY ' ^' IGNORE 1 LINES;`
        let parsedSQL = `LOAD DATA LOCAL INFILE "mycsv.csv" INTO TABLE \`mytable\` FIELDS TERMINATED BY ' ^' IGNORE 1 LINES`
        expect(getParsedSql(sql)).to.equal(parsedSQL)
        expect(getParsedSql(sql, mariadb)).to.equal(parsedSQL)
        sql = `LOAD DATA LOW_PRIORITY LOCAL INFILE '/tmp/test.txt' REPLACE INTO TABLE test FIELDS TERMINATED BY '\t' ENCLOSED BY '' ESCAPED BY '\\' LINES TERMINATED BY '\n' STARTING BY ''`
        parsedSQL = "LOAD DATA LOW_PRIORITY LOCAL INFILE '/tmp/test.txt' REPLACE INTO TABLE `test` FIELDS TERMINATED BY '\t' ENCLOSED BY '' ESCAPED BY '\\' LINES STARTING BY '' TERMINATED BY '\n'"
        expect(getParsedSql(sql)).to.equal(parsedSQL)
        expect(getParsedSql(sql, mariadb)).to.equal(parsedSQL)
        sql = `LOAD DATA LOW_PRIORITY LOCAL INFILE '/tmp/test.txt' REPLACE INTO TABLE test FIELDS TERMINATED BY '\t' OPTIONALLY ENCLOSED BY '' ESCAPED BY '\\' IGNORE 1 LINES (column1, @var1) SET column2 = @var1/100;`
        parsedSQL = "LOAD DATA LOW_PRIORITY LOCAL INFILE '/tmp/test.txt' REPLACE INTO TABLE \`test\` FIELDS TERMINATED BY '\t' OPTIONALLY ENCLOSED BY '' ESCAPED BY '\\' IGNORE 1 LINES (`column1`, @var1) SET `column2` = @var1 / 100"
        expect(getParsedSql(sql)).to.equal(parsedSQL)
        expect(getParsedSql(sql, mariadb)).to.equal(parsedSQL)
        sql = `LOAD DATA INFILE 'file.txt' INTO TABLE t1 (column1, column2) SET column3 = CURRENT_TIMESTAMP;`
        parsedSQL = "LOAD DATA INFILE 'file.txt' INTO TABLE `t1` (`column1`, `column2`) SET `column3` = CURRENT_TIMESTAMP"
        expect(getParsedSql(sql)).to.equal(parsedSQL)
        expect(getParsedSql(sql, mariadb)).to.equal(parsedSQL)
      })
    })
  })

  describe('generic data types', () => {
    it('should support data type names from other dialects', () => {
      const sql = 'CREATE TABLE t (a NVARCHAR NOT NULL, b DATETIME2, c UUID, d INET, e BYTEA NOT NULL, f DATETIMEOFFSET)'
      expect(getParsedSql(sql)).to.equal('CREATE TABLE `t` (`a` NVARCHAR NOT NULL, `b` DATETIME2, `c` UUID, `d` INET, `e` BYTEA NOT NULL, `f` DATETIMEOFFSET)')
      expect(getParsedSql('CREATE TABLE t (a NVARCHAR NOT NULL, b DATETIME2, c INET)', mariadb)).to.equal('CREATE TABLE `t` (`a` NVARCHAR NOT NULL, `b` DATETIME2, `c` INET)')
    })

    it('should still parse index definitions with an index method', () => {
      expect(getParsedSql('create table t (id int, index idx using btree (id))')).to.equal('CREATE TABLE `t` (`id` INT, INDEX idx USING BTREE (`id`))')
    })
  })

  describe('mariadb export ddl', () => {
    it('should support create or replace table', () => {
      expect(getParsedSql('CREATE OR REPLACE TABLE `p` (`id` BIGINT AUTO_INCREMENT, PRIMARY KEY(`id`))', mariadb)).to.equal('CREATE OR REPLACE TABLE `p` (`id` BIGINT AUTO_INCREMENT, PRIMARY KEY (`id`))')
      expect(getParsedSql('CREATE OR REPLACE TEMPORARY TABLE t LIKE p', mariadb)).to.equal('CREATE OR REPLACE TEMPORARY TABLE `t` LIKE `p`')
    })

    it('should support alter table add foreign key with or without a constraint name', () => {
      expect(getParsedSql('ALTER TABLE `c`\nADD FOREIGN KEY(`a`, `b`) REFERENCES `p`(`x`, `y`)\nON UPDATE CASCADE ON DELETE SET NULL;', mariadb)).to.equal('ALTER TABLE `c` ADD FOREIGN KEY (`a`, `b`) REFERENCES `p` (`x`, `y`) ON UPDATE CASCADE ON DELETE SET NULL')
      expect(getParsedSql('ALTER TABLE `c` ADD CONSTRAINT `fk` FOREIGN KEY (`a`) REFERENCES `p` (`id`)', mariadb)).to.equal('ALTER TABLE `c` ADD CONSTRAINT `fk` FOREIGN KEY (`a`) REFERENCES `p` (`id`)')
    })
  })

  it('should support a table with no columns', () => {
    expect(getParsedSql('CREATE TABLE IF NOT EXISTS `t` (\n\n);')).to.equal('CREATE TABLE IF NOT EXISTS `t` ()')
    expect(getParsedSql('CREATE OR REPLACE TABLE `t` (\n\n);', mariadb)).to.equal('CREATE OR REPLACE TABLE `t` ()')
  })

  describe('set names', () => {
    it('should support SET NAMES and SET CHARACTER SET', () => {
      ;[undefined, mariadb].forEach(opt => {
        expect(getParsedSql('SET NAMES utf8mb4', opt)).to.equal('SET NAMES utf8mb4')
        expect(getParsedSql('SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci', opt)).to.equal('SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci')
        expect(getParsedSql("SET NAMES 'utf8'", opt)).to.equal("SET NAMES 'utf8'")
        expect(getParsedSql('SET CHARACTER SET latin1', opt)).to.equal('SET CHARACTER SET latin1')
        expect(getParsedSql('SET CHARSET DEFAULT', opt)).to.equal('SET CHARSET DEFAULT')
      })
    })
  })

  describe('insert default values', () => {
    it('should support DEFAULT as a value in insert values', () => {
      ;[undefined, mariadb].forEach(opt => {
        expect(getParsedSql("INSERT INTO `users` VALUES (1,'a',DEFAULT,NULL)", opt)).to.equal("INSERT INTO `users` VALUES (1,'a',DEFAULT,NULL)")
        expect(getParsedSql('INSERT INTO t (a, b) VALUE (DEFAULT, 2), (3, DEFAULT)', opt)).to.equal('INSERT INTO `t` (a, b) VALUES (DEFAULT,2), (3,DEFAULT)')
      })
    })
  })

  describe('character types', () => {
    it('should support national character types', () => {
      ;[undefined, mariadb].forEach(opt => {
        expect(getParsedSql('CREATE TABLE n (a nvarchar(40), b national varchar(10), c nchar(2), d national char(3), e nchar varchar(3), f national character varying(4), g nchar)', opt)).to.equal('CREATE TABLE `n` (`a` NVARCHAR(40), `b` NATIONAL VARCHAR(10), `c` NCHAR(2), `d` NATIONAL CHAR(3), `e` NCHAR VARCHAR(3), `f` NATIONAL CHARACTER VARYING(4), `g` NCHAR)')
      })
    })

    it('should support the BINARY attribute and CHARSET on character columns', () => {
      ;[undefined, mariadb].forEach(opt => {
        expect(getParsedSql("CREATE TABLE n (e char(2) binary not null, f varchar(3) charset utf8 default 'x', h char binary)", opt)).to.equal("CREATE TABLE `n` (`e` CHAR(2) BINARY NOT NULL, `f` VARCHAR(3) DEFAULT 'x' CHARSET utf8, `h` CHAR BINARY)")
      })
    })
  })

  describe('table partitioning', () => {
    it('should support range, list, hash and key partitioning', () => {
      ;[undefined, mariadb].forEach(opt => {
        expect(getParsedSql('CREATE TABLE p (id int, y int) ENGINE=InnoDB PARTITION BY RANGE (y) (PARTITION p0 VALUES LESS THAN (2000) ENGINE = InnoDB, PARTITION p1 VALUES LESS THAN MAXVALUE)', opt)).to.equal('CREATE TABLE `p` (`id` INT, `y` INT) ENGINE = INNODB PARTITION BY RANGE (`y`) (PARTITION `p0` VALUES LESS THAN (2000) ENGINE = INNODB, PARTITION `p1` VALUES LESS THAN MAXVALUE)')
        expect(getParsedSql("CREATE TABLE t (a int, b varchar(3)) PARTITION BY LIST COLUMNS(a,b) (PARTITION p0 VALUES IN ((1,'x'),(2,'y')) COMMENT 'c')", opt)).to.equal("CREATE TABLE `t` (`a` INT, `b` VARCHAR(3)) PARTITION BY LIST COLUMNS (`a`, `b`) (PARTITION `p0` VALUES IN ((1, 'x'), (2, 'y')) COMMENT 'c')")
        expect(getParsedSql('CREATE TABLE t (a int) PARTITION BY HASH(a) PARTITIONS 4', opt)).to.equal('CREATE TABLE `t` (`a` INT) PARTITION BY HASH (`a`) PARTITIONS 4')
        expect(getParsedSql('CREATE TABLE t (a int) PARTITION BY LINEAR KEY ALGORITHM=2 (a) PARTITIONS 3', opt)).to.equal('CREATE TABLE `t` (`a` INT) PARTITION BY LINEAR KEY ALGORITHM = 2 (`a`) PARTITIONS 3')
        expect(getParsedSql('CREATE TABLE t (a int, d date) PARTITION BY RANGE (YEAR(d)) SUBPARTITION BY HASH (TO_DAYS(d)) SUBPARTITIONS 2 (PARTITION p0 VALUES LESS THAN (1990) (SUBPARTITION s0, SUBPARTITION s1), PARTITION p1 VALUES LESS THAN MAXVALUE)', opt)).to.equal('CREATE TABLE `t` (`a` INT, `d` DATE) PARTITION BY RANGE (YEAR(`d`)) SUBPARTITION BY HASH (TO_DAYS(`d`)) SUBPARTITIONS 2 (PARTITION `p0` VALUES LESS THAN (1990) (SUBPARTITION `s0`, SUBPARTITION `s1`), PARTITION `p1` VALUES LESS THAN MAXVALUE)')
      })
    })
  })

  describe('mysqldump preamble', () => {
    it('should skip empty statements left by versioned comments', () => {
      ;[undefined, mariadb].forEach(opt => {
        const sql = '/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;\n/*!40101 SET NAMES utf8mb4 */;\nCREATE TABLE `t` (`pos` point NOT NULL /*!80003 SRID 4326 */);\n/*!40000 ALTER TABLE `t` DISABLE KEYS */;\nLOCK TABLES `t` WRITE;\nUNLOCK TABLES;'
        const ast = parser.astify(sql, opt)
        expect(ast.map(a => a.type)).to.eql(['create', 'lock', 'unlock'])
        expect(parser.sqlify(ast, opt)).to.equal('CREATE TABLE `t` (`pos` POINT NOT NULL) ; LOCK TABLES `t` WRITE ; UNLOCK TABLES')
      })
    })
  })

  describe('more table options', () => {
    it('should support storage and statistics table options', () => {
      ;[undefined, mariadb].forEach(opt => {
        expect(getParsedSql("CREATE TABLE d (a int) ENGINE=MyISAM PACK_KEYS=0 STATS_PERSISTENT=0 STATS_AUTO_RECALC=DEFAULT checksum=1 TABLESPACE=innodb_system ENCRYPTION='N' AUTOEXTEND_SIZE=4m", opt)).to.equal("CREATE TABLE `d` (`a` INT) ENGINE = MYISAM PACK_KEYS = 0 STATS_PERSISTENT = 0 STATS_AUTO_RECALC = DEFAULT CHECKSUM = 1 TABLESPACE = `innodb_system` ENCRYPTION = 'N' AUTOEXTEND_SIZE = 4M")
        expect(getParsedSql('CREATE TABLE v (a int) ENGINE=Aria PAGE_CHECKSUM=1 TRANSACTIONAL=1 ROW_FORMAT=PAGE', opt)).to.equal('CREATE TABLE `v` (`a` INT) ENGINE = ARIA PAGE_CHECKSUM = 1 TRANSACTIONAL = 1 ROW_FORMAT = PAGE')
        expect(getParsedSql('CREATE TABLE m (a int) ENGINE=MRG_MyISAM INSERT_METHOD=LAST UNION=(t1,db.t2)', opt)).to.equal('CREATE TABLE `m` (`a` INT) ENGINE = MRG_MYISAM INSERT_METHOD = LAST UNION = (`t1`, `db`.`t2`)')
      })
    })
  })

  describe('mariadb index definitions', () => {
    it('should parse unique, spatial and fulltext index definitions', () => {
      expect(getParsedSql('CREATE TABLE t (g point, SPATIAL INDEX sp (g), FULLTEXT KEY f (g), UNIQUE INDEX u (g) VISIBLE, CONSTRAINT UNIQUE KEY u2 (g))', mariadb)).to.equal('CREATE TABLE `t` (`g` POINT, SPATIAL INDEX sp (`g`), FULLTEXT KEY f (`g`), UNIQUE INDEX `u` (`g`) VISIBLE, CONSTRAINT UNIQUE KEY `u2` (`g`))')
      expect(getParsedSql('ALTER TABLE t ADD SPATIAL INDEX sp (g), ADD FULLTEXT INDEX ft (n)', mariadb)).to.equal('ALTER TABLE `t` ADD SPATIAL INDEX sp (`g`), ADD FULLTEXT INDEX ft (`n`)')
    })
  })

  describe('more alter table actions', () => {
    it('should support alter column defaults, rename index, column lists, convert and drop check', () => {
      ;[undefined, mariadb].forEach(opt => {
        expect(getParsedSql('ALTER TABLE t ALTER COLUMN a SET DEFAULT 1, ALTER b DROP DEFAULT, ALTER c SET DEFAULT (uuid())', opt)).to.equal('ALTER TABLE `t` ALTER COLUMN `a` SET DEFAULT 1, ALTER `b` DROP DEFAULT, ALTER `c` SET DEFAULT (uuid())')
        expect(getParsedSql('ALTER TABLE t RENAME INDEX a TO b, RENAME KEY `c` TO `d`', opt)).to.equal('ALTER TABLE `t` RENAME INDEX `a` TO `b`, RENAME KEY `c` TO `d`')
        expect(getParsedSql('ALTER TABLE t ADD COLUMN (a int, b int NOT NULL), ADD (c int)', opt)).to.equal('ALTER TABLE `t` ADD COLUMN `a` INT, ADD COLUMN `b` INT NOT NULL, ADD `c` INT')
        expect(getParsedSql('ALTER TABLE t CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci', opt)).to.equal('ALTER TABLE `t` CONVERT TO CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci`')
        expect(getParsedSql('ALTER TABLE t DROP CHECK `chk`, DROP CONSTRAINT c2', opt)).to.equal('ALTER TABLE `t` DROP CHECK `chk`, DROP CONSTRAINT `c2`')
      })
    })
  })

  describe('column attributes and system versioning', () => {
    it('should support SRID, INVISIBLE, PERSISTENT and system versioning', () => {
      ;[undefined, mariadb].forEach(opt => {
        expect(getParsedSql('CREATE TABLE v (id int, a int INVISIBLE, g point NOT NULL SRID 4326, h int WITHOUT SYSTEM VERSIONING, b int GENERATED ALWAYS AS (id + 1) PERSISTENT) WITH SYSTEM VERSIONING', opt)).to.equal('CREATE TABLE `v` (`id` INT, `a` INT INVISIBLE, `g` POINT SRID 4326 NOT NULL, `h` INT WITHOUT SYSTEM VERSIONING, `b` INT GENERATED ALWAYS AS (`id` + 1) PERSISTENT) WITH SYSTEM VERSIONING')
        expect(getParsedSql('CREATE TABLE v (id int, s timestamp(6) GENERATED ALWAYS AS ROW START, e timestamp(6) GENERATED ALWAYS AS ROW END, PERIOD FOR SYSTEM_TIME(s, e), PERIOD FOR app(s,e)) ENGINE=InnoDB WITH SYSTEM VERSIONING', opt)).to.equal('CREATE TABLE `v` (`id` INT, `s` TIMESTAMP(6) GENERATED ALWAYS AS ROW START, `e` TIMESTAMP(6) GENERATED ALWAYS AS ROW END, PERIOD FOR SYSTEM_TIME (`s`, `e`), PERIOD FOR `app` (`s`, `e`)) ENGINE = INNODB WITH SYSTEM VERSIONING')
      })
    })
  })

  it('should support mariadb inet4 and inet6 types', () => {
    expect(getParsedSql("CREATE TABLE n (a inet6 NOT NULL, b inet4 DEFAULT '0.0.0.0', c uuid)", mariadb)).to.equal("CREATE TABLE `n` (`a` INET6 NOT NULL, `b` INET4 DEFAULT '0.0.0.0', `c` UUID)")
  })

  it('should support create table as select without column definitions', () => {
    ;[undefined, mariadb].forEach(opt => {
      expect(getParsedSql('CREATE TABLE t2 AS SELECT * FROM t1', opt)).to.equal('CREATE TABLE `t2` AS SELECT * FROM `t1`')
      expect(getParsedSql('CREATE TABLE db.t2 ENGINE=InnoDB SELECT a, b FROM t1', opt)).to.equal('CREATE TABLE `db`.`t2` ENGINE = INNODB SELECT `a`, `b` FROM `t1`')
    })
    expect(getParsedSql('CREATE OR REPLACE TABLE t2 AS SELECT 1', mariadb)).to.equal('CREATE OR REPLACE TABLE `t2` AS SELECT 1')
  })

  describe('delimiter', () => {
    it('should support DELIMITER directives and custom statement delimiters', () => {
      ;[undefined, mariadb].forEach(opt => {
        const sql = 'DELIMITER ;;\n/*!50003 CREATE*/ /*!50003 TRIGGER `trg` BEFORE INSERT ON `t` FOR EACH ROW SET NEW.a = 1 */;;\nDELIMITER ;\nSELECT 1;\ndelimiter $$\nCREATE TRIGGER trg BEFORE INSERT ON t FOR EACH ROW SET NEW.a = 1$$\nDELIMITER //\nSELECT 2 //\nDELIMITER ;\nSELECT 3'
        expect(getParsedSql(sql, opt)).to.equal('SELECT 1 ; CREATE TRIGGER `trg` BEFORE INSERT ON `t` FOR EACH ROW SET `NEW`.`a` = 1 ; SELECT 2 ; SELECT 3')
      })
    })
  })

  describe('trigger bodies', () => {
    it('should support compound and single statement trigger bodies', () => {
      ;[undefined, mariadb].forEach(opt => {
        const body = "BEGIN\n  DECLARE x INT DEFAULT 0;\n  IF NEW.a IS NULL THEN SET NEW.a = CASE WHEN NEW.b THEN 1 ELSE 2 END; END IF;\n  INSERT INTO log VALUES (NEW.id, 'END;', t.end);\n  lbl: LOOP LEAVE lbl; END LOOP lbl;\n  BEGIN SELECT 1; END;\nEND"
        expect(getParsedSql(`CREATE DEFINER=\`root\`@\`localhost\` TRIGGER \`trg\` AFTER UPDATE ON \`t\` FOR EACH ROW ${body}`, opt)).to.equal(`CREATE DEFINER = \`root\` @ \`localhost\` TRIGGER \`trg\` AFTER UPDATE ON \`t\` FOR EACH ROW ${body}`)
        expect(getParsedSql('CREATE TRIGGER trg AFTER INSERT ON t FOR EACH ROW INSERT INTO log (id) VALUES (NEW.id)', opt)).to.equal('CREATE TRIGGER `trg` AFTER INSERT ON `t` FOR EACH ROW INSERT INTO `log` (id) VALUES (`NEW`.`id`)')
        expect(getParsedSql('CREATE TRIGGER trg AFTER DELETE ON t FOR EACH ROW UPDATE x SET a = a + 1 WHERE id = OLD.id', opt)).to.equal('CREATE TRIGGER `trg` AFTER DELETE ON `t` FOR EACH ROW UPDATE `x` SET `a` = `a` + 1 WHERE `id` = `OLD`.`id`')
        expect(getParsedSql('DELIMITER $$\nCREATE TRIGGER trg BEFORE INSERT ON t FOR EACH ROW BEGIN SET NEW.a = 1; END$$\nDELIMITER ;\nSELECT 1;', opt)).to.equal('CREATE TRIGGER `trg` BEFORE INSERT ON `t` FOR EACH ROW BEGIN SET NEW.a = 1; END ; SELECT 1')
      })
    })
  })

  describe('stored routines', () => {
    it('should support create procedure and function', () => {
      ;[undefined, mariadb].forEach(opt => {
        expect(getParsedSql('CREATE PROCEDURE p(IN a INT, OUT b VARCHAR(10)) BEGIN SELECT a INTO b; END', opt)).to.equal('CREATE PROCEDURE `p`(IN a INT, OUT b VARCHAR(10)) BEGIN SELECT a INTO b; END')
        expect(getParsedSql('CREATE DEFINER=`root`@`localhost` FUNCTION `f`(a INT) RETURNS int(11) READS SQL DATA RETURN a + 1', opt)).to.equal('CREATE DEFINER = `root` @ `localhost` FUNCTION `f`(a INT) RETURNS INT(11) READS SQL DATA RETURN `a` + 1')
        expect(getParsedSql("CREATE FUNCTION f() RETURNS varchar(20) CHARSET utf8mb4 COLLATE utf8mb4_general_ci NOT DETERMINISTIC COMMENT 'c' RETURN 'x'", opt)).to.equal("CREATE FUNCTION `f`() RETURNS VARCHAR(20) CHARSET utf8mb4 COLLATE utf8mb4_general_ci NOT DETERMINISTIC COMMENT 'c' RETURN 'x'")
        expect(getParsedSql("CREATE PROCEDURE db.p() SELECT * FROM t WHERE a = ';'", opt)).to.equal("CREATE PROCEDURE `db`.`p`() SELECT * FROM t WHERE a = ';'")
        expect(getParsedSql('DELIMITER ;;\nCREATE PROCEDURE `p`(INOUT x int)\n    SQL SECURITY INVOKER\nBEGIN\n  IF x THEN SELECT 1; END IF;\nEND ;;\nDELIMITER ;', opt)).to.equal('CREATE PROCEDURE `p`(INOUT x INT) SQL SECURITY INVOKER BEGIN\n  IF x THEN SELECT 1; END IF;\nEND')
      })
    })

    it('should support drop procedure, function and event', () => {
      ;[undefined, mariadb].forEach(opt => {
        expect(getParsedSql('DROP PROCEDURE IF EXISTS p', opt)).to.equal('DROP PROCEDURE IF EXISTS `p`')
        expect(getParsedSql('DROP FUNCTION `f`', opt)).to.equal('DROP FUNCTION `f`')
        expect(getParsedSql('DROP EVENT IF EXISTS e', opt)).to.equal('DROP EVENT IF EXISTS `e`')
      })
    })
  })

  describe('events', () => {
    it('should support create event', () => {
      ;[undefined, mariadb].forEach(opt => {
        expect(getParsedSql('CREATE EVENT e ON SCHEDULE EVERY 1 DAY DO DELETE FROM t WHERE a < NOW()', opt)).to.equal('CREATE EVENT `e` ON SCHEDULE EVERY 1 DAY DO DELETE FROM t WHERE a < NOW()')
        expect(getParsedSql("CREATE DEFINER=`root`@`localhost` EVENT IF NOT EXISTS `db`.`e` ON SCHEDULE EVERY 1 HOUR STARTS '2020-01-01 00:00:00' ENDS CURRENT_TIMESTAMP + INTERVAL 1 YEAR ON COMPLETION NOT PRESERVE DISABLE ON SLAVE COMMENT 'cleanup' DO BEGIN DELETE FROM t; END", opt)).to.equal("CREATE DEFINER = `root` @ `localhost` EVENT IF NOT EXISTS `db`.`e` ON SCHEDULE EVERY 1 HOUR STARTS '2020-01-01 00:00:00' ENDS CURRENT_TIMESTAMP + INTERVAL 1 YEAR ON COMPLETION NOT PRESERVE DISABLE ON SLAVE COMMENT 'cleanup' DO BEGIN DELETE FROM t; END")
        expect(getParsedSql('CREATE EVENT e ON SCHEDULE AT CURRENT_TIMESTAMP + INTERVAL 1 HOUR ON COMPLETION PRESERVE ENABLE DO UPDATE t SET a = 1', opt)).to.equal('CREATE EVENT `e` ON SCHEDULE AT CURRENT_TIMESTAMP + INTERVAL 1 HOUR ON COMPLETION PRESERVE ENABLE DO UPDATE t SET a = 1')
      })
    })
  })

  it('should accept non-reserved keywords as mariadb column names', () => {
    expect(getParsedSql("CREATE TABLE t (status enum('a','b') DEFAULT NULL, local int, global int, session int, json json, contains int, persist int)", mariadb)).to.equal("CREATE TABLE `t` (`status` ENUM('a', 'b') DEFAULT NULL, `local` INT, `global` INT, `session` INT, `json` JSON, `contains` INT, `persist` INT)")
    expect(getParsedSql("SET GLOBAL time_zone = '+00:00'", mariadb)).to.equal("SET GLOBAL time_zone = '+00:00'")
  })

  it('should parse exponent and leading-dot numeric literals', () => {
    ;[undefined, mariadb].forEach(opt => {
      expect(getParsedSql('CREATE TABLE t (a float DEFAULT 1e3, b double DEFAULT -1.5e-3, c decimal DEFAULT .5, e int DEFAULT -.25)', opt)).to.equal('CREATE TABLE `t` (`a` FLOAT DEFAULT 1e3, `b` DOUBLE DEFAULT -1.5e-3, `c` DECIMAL DEFAULT 0.5, `e` INT DEFAULT -0.25)')
      expect(getParsedSql('SELECT 1e3x, 12abc FROM t', opt)).to.equal('SELECT `1e3x`, `12abc` FROM `t`')
    })
  })

  it('should support drop database with a quoted name', () => {
    ;[undefined, mariadb].forEach(opt => {
      expect(getParsedSql('DROP DATABASE IF EXISTS `my-db`', opt)).to.equal('DROP DATABASE IF EXISTS `my-db`')
    })
  })

  it('should support space separated table options in alter table', () => {
    ;[undefined, mariadb].forEach(opt => {
      expect(getParsedSql('ALTER TABLE t DEFAULT CHARACTER SET = utf8mb4 COLLATE = utf8mb4_unicode_ci', opt)).to.equal('ALTER TABLE `t` DEFAULT CHARACTER SET = utf8mb4, COLLATE = utf8mb4_unicode_ci')
      expect(getParsedSql('ALTER TABLE t CHARACTER SET utf8mb4', opt)).to.equal('ALTER TABLE `t` CHARACTER SET utf8mb4')
      expect(getParsedSql("ALTER TABLE t ENGINE=InnoDB AUTO_INCREMENT=5 COMMENT='x'", opt)).to.equal("ALTER TABLE `t` ENGINE = INNODB, AUTO_INCREMENT = 5, COMMENT = 'x'")
    })
  })

  it('should support IF EXISTS and IF NOT EXISTS in alter table', () => {
    ;[undefined, mariadb].forEach(opt => {
      expect(getParsedSql('ALTER TABLE IF EXISTS t ADD COLUMN IF NOT EXISTS a int, DROP COLUMN IF EXISTS b, DROP INDEX IF EXISTS idx, DROP FOREIGN KEY IF EXISTS fk', opt)).to.equal('ALTER TABLE IF EXISTS `t` ADD COLUMN IF NOT EXISTS `a` INT, DROP COLUMN IF EXISTS `b`, DROP INDEX IF EXISTS idx, DROP FOREIGN KEY IF EXISTS `fk`')
    })
  })

  it('should support enforced check constraints, ignored indexes and more table options', () => {
    ;[undefined, mariadb].forEach(opt => {
      expect(getParsedSql('CREATE TABLE t (id int, CONSTRAINT `t_chk_1` CHECK (`id` > 0) NOT ENFORCED, CHECK (id < 9) ENFORCED, KEY k (id) IGNORED, KEY k2 (id) NOT IGNORED) STATS_SAMPLE_PAGES = DEFAULT SECONDARY_ENGINE=RAPID', opt)).to.equal('CREATE TABLE `t` (`id` INT, CONSTRAINT `t_chk_1` CHECK (`id` > 0) NOT ENFORCED, CHECK (`id` < 9) ENFORCED, KEY k (`id`) IGNORED, KEY k2 (`id`) NOT IGNORED) STATS_SAMPLE_PAGES = DEFAULT SECONDARY_ENGINE = RAPID')
    })
  })

  it('should support DEC, FIXED and MIDDLEINT types', () => {
    ;[undefined, mariadb].forEach(opt => {
      expect(getParsedSql('CREATE TABLE t (e dec(5,2) unsigned, f fixed(5), g middleint unsigned zerofill, h dec)', opt)).to.equal('CREATE TABLE `t` (`e` DEC(5, 2) UNSIGNED, `f` FIXED(5), `g` MIDDLEINT UNSIGNED ZEROFILL, `h` DEC)')
    })
  })

  it('should support create sequence', () => {
    expect(getParsedSql('CREATE SEQUENCE s START WITH 10 NOCYCLE')).to.equal('CREATE SEQUENCE `s` START WITH 10 NOCYCLE')
    expect(getParsedSql('CREATE SEQUENCE `s1` start with 1 minvalue 1 maxvalue 9223372036854775806 increment by 1 cache 1000 nocycle ENGINE=InnoDB', mariadb)).to.equal('CREATE SEQUENCE `s1` START WITH 1 MINVALUE 1 MAXVALUE 9223372036854775806 INCREMENT BY 1 CACHE 1000 NOCYCLE ENGINE = INNODB')
    expect(getParsedSql('CREATE TEMPORARY SEQUENCE IF NOT EXISTS db.s INCREMENT = -1 NO MINVALUE NOMAXVALUE NOCACHE CYCLE', mariadb)).to.equal('CREATE TEMPORARY SEQUENCE IF NOT EXISTS `db`.`s` INCREMENT BY -1 NO MINVALUE NOMAXVALUE NOCACHE CYCLE')
  })

  it('should support character set introducers on string literals', () => {
    ;[undefined, mariadb].forEach(opt => {
      expect(getParsedSql("CREATE TABLE t (a varchar(10) DEFAULT (_utf8mb4'abc'), b varchar(10) DEFAULT _latin1'x' COLLATE latin1_bin, n varchar(10) GENERATED ALWAYS AS (json_unquote(json_extract(doc,_utf8mb4'$.n'))) VIRTUAL)", opt)).to.equal("CREATE TABLE `t` (`a` VARCHAR(10) DEFAULT (_UTF8MB4 'abc'), `b` VARCHAR(10) DEFAULT _LATIN1 'x' COLLATE latin1_bin, `n` VARCHAR(10) GENERATED ALWAYS AS (json_unquote(json_extract(`doc`, _UTF8MB4 '$.n'))) VIRTUAL)")
      expect(getParsedSql('SELECT _utf8x, _foo', opt)).to.equal('SELECT `_utf8x`, `_foo`')
    })
  })
})
