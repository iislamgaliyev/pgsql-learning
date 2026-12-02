import { checkpoint, model, rejected, sample } from './author'
import type { TeachingGuide } from '../types'

function deliveryTimeline(ending: 'COMMIT' | 'ROLLBACK') {
  const receive = 'UPDATE products SET stock = stock + 3 WHERE id = 1;'
  const changePrice = 'UPDATE products SET price = 50 WHERE id = 1;'
  const events = ['BEGIN;', receive + '\nSAVEPOINT received;', changePrice, 'ROLLBACK TO received;', ending + ';']
  const read = 'SELECT stock, price FROM products WHERE id = 1;'
  const stages: [label: string, stock: number, price: string, observation: string][] = [
    ['Begin', 12, '45.00', 'The session sees the existing stock and price. BEGIN establishes the boundary for the pending writes.'],
    ['Save delivery', 15, '45.00', 'The delivery adds three units. The savepoint marks this moment inside the open transaction.'],
    ['Edit price', 15, '50.00', 'The same connection now sees both pending writes. The provisional price is visible here before commit.'],
    ['Undo price', 15, '45.00', 'Rolling back to received restores the earlier price. The stock increase still belongs to the open transaction.'],
    ending === 'COMMIT'
      ? ['Finish', 15, '45.00', 'Commit retains the three delivered units. The price edit had already been undone.']
      : ['Finish', 12, '45.00', 'A full rollback also removes the delivery. The savepoint never made that earlier change permanent.'],
  ]
  return stages.map(([label, stock, price, observation], index) =>
    sample(label, [...events.slice(0, index + 1), read].join('\n'), ['stock', 'price'], [[stock, price]], observation))
}

export const guides = {
  constraints: {
    opening: 'A missing quantity slips through a rule requiring positive copies. Work out exactly what the database has agreed to enforce.',
    sections: [
      [
        'A constraint defines which database states are admissible',
        'A request for library copies is meaningful only if its book exists, its quantity is known and its quantity is positive. Each statement that writes the request must preserve all three promises. Placing the rules in the schema makes them apply equally to the website, an import job and a librarian entering SQL directly.',
        'Choose the scope of each rule. NOT NULL checks the presence of one value. A row CHECK can relate fields in the same record. UNIQUE compares identities across records. A foreign key requires a supplied reference to match a parent. The scope determines which kinds of bad data the database can actually reject.',
      ],
      [
        'Turn each requirement into a counterexample',
        'For a required positive quantity, try zero, a negative number and a missing value separately. A CHECK rejects an expression that evaluates to false. A NULL quantity makes `copies > 0` unknown, so that check alone permits it. Add NOT NULL when the quantity is mandatory.',
        'Test uniqueness at the right grain as well. A library-wide shelf code calls for a unique code. A code reused at different branches calls for uniqueness on the pair of branch and code. A constraint that is too strict rejects good data just as reliably as bad data.',
      ],
    ],
    model: model('Challenge the positive-copies rule', 'Submit three requests to a table with CHECK (copies > 0). Which inputs can it exclude?', [
      sample(
        'One copy',
        "CREATE TABLE requests (copies integer CHECK (copies > 0));\n\nINSERT INTO\n  requests\nVALUES\n  (1)\nRETURNING\n  copies;",
        ['copies'],
        [[1]],
        'One is the smallest permitted positive quantity. The condition evaluates to true.',
      ),
      rejected(
        'Zero copies',
        'CREATE TABLE requests (copies integer CHECK (copies > 0));\nINSERT INTO requests VALUES (0);',
        '23514',
        'The row violates the positive quantity check.',
        'Zero makes the comparison false and is rejected at the database boundary.',
      ),
      sample(
        'Missing quantity',
        "CREATE TABLE requests (copies integer CHECK (copies > 0));\n\nINSERT INTO\n  requests\nVALUES\n  (NULL)\nRETURNING\n  copies;",
        ['copies'],
        [[null]],
        'Unknown passes this check. The acceptance of NULL identifies a second requirement for this table.',
      ),
    ]),
    check: checkpoint('Two library branches can each have a shelf labeled A1. What exactly should a uniqueness rule cover?', 0, [
      ['The pair of branch ID and shelf code', 'The combination captures local identity. Each branch can use A1 once.'],
      ['Each column separately', 'That would prohibit a branch from having several shelves and prohibit reuse of A1 anywhere.'],
    ]),
    prediction: { question: 'Will this positive-count check admit a request whose number of copies is still missing?', sql: 'CREATE TABLE holds (copies integer CHECK (copies > 0));\nINSERT INTO holds VALUES (NULL);\nSELECT copies, copies > 0 AS check_value FROM holds;', columns: ['copies','check_value'], rows: [[null,null]], explanation: 'The expression evaluates to unknown, so the row is admitted. Reset the database, add NOT NULL to the definition and rerun. PostgreSQL will reject the same insert for a different reason.' },
  },
  'alter-table': {
    opening: 'New books receive an archive flag automatically. Older books still show NULL. Reconstruct the order in which the schema changed.',
    sections: [
      [
        'A migration changes the contract while records already exist',
        'The library introduces an archive flag. What value should a book entered last year display? The database can enforce a new rule on old records, but it cannot infer whether the staff actually reviewed them. Historical meaning, future defaults and validation are three decisions that a migration must make explicitly.',
        'Adding a column with a default makes that value available for the existing rows. Changing the default on an already existing column affects subsequent writes that take the default. An old NULL stays unknown until a backfill changes it.',
      ],
      [
        'Verify the population before tightening the rule',
        'When history is uncertain, add a nullable field, backfill rows supported by evidence, and count the remaining unknowns. If the contract now requires an answer on every row, apply SET NOT NULL after the count reaches zero. A failed check at that point identifies a gap in the migration.',
        'A rename changes the name by which clients refer to a column while preserving its data. Coordinate old and new application versions. On a shared server, DDL can acquire locks even when the table change involves little data movement.',
      ],
    ],
    model: model('Give an older book an archive flag', 'Observe book 1 after each proposed migration. Every case starts from the original library.', [
      sample(
        'Add with default',
        "ALTER TABLE books\nADD COLUMN archived boolean DEFAULT FALSE;\n\nSELECT\n  id,\n  archived\nFROM\n  books\nWHERE\n  id = 1;",
        ['id', 'archived'],
        [[1, false]],
        'The flag has a default at the moment the column is introduced. Existing books read as active.',
      ),
      sample(
        'Set default later',
        "ALTER TABLE books\nADD COLUMN archived boolean;\n\nALTER TABLE books\nALTER COLUMN archived\nSET DEFAULT FALSE;\n\nSELECT\n  id,\n  archived\nFROM\n  books\nWHERE\n  id = 1;",
        ['id', 'archived'],
        [[1, null]],
        'The existing book acquired NULL when the column was added. A later default does not backfill it.',
      ),
      rejected(
        'Require it immediately',
        "ALTER TABLE books\nADD COLUMN archived boolean;\n\nALTER TABLE books\nALTER COLUMN archived\nSET NOT NULL;",
        '23502',
        'Existing books have a missing archive flag.',
        'Validation reads the current records. Establish the historical values before requiring one on every row.',
      ),
    ]),
    check: checkpoint('The default looks correct for newly inserted books, but a report still finds older NULLs. Which action addresses the underlying issue?', 1, [
      ['Run SET DEFAULT a second time', 'Setting a default changes future assignments. Repeating the declaration leaves existing values intact.'],
      ['Backfill the older books using an explicit rule, then validate', 'Historical records require a data change grounded in the library’s policy. Check the remaining unknowns before tightening the schema.'],
    ]),
    prediction: { question: 'After setting a default on an existing nullable column, what does an older book show next to a newly inserted one?', sql: "ALTER TABLE books ADD COLUMN archived boolean;\nALTER TABLE books ALTER COLUMN archived SET DEFAULT false;\nINSERT INTO books (id, title, copies) VALUES (90, 'New Arrival', 1);\nSELECT id, archived FROM books WHERE id IN (1, 90) ORDER BY id;", columns: ['id','archived'], rows: [[1,null],[90,false]], explanation: 'Book 1 acquired a nullable column before a default was specified. Book 90 was inserted later and took the default. A backfill would require an explicit update to the older rows.' },
  },
  subqueries: {
    opening: 'Kai has placed orders but has never paid. Build the question that distinguishes Kai from a customer who has paid and one who has never ordered.',
    sections: [
      [
        'The outer query determines what answer it needs from the inner one',
        'A buyer comparing each product with the catalog average needs a single number. A scalar subquery can supply it. The subquery must return one column and at most one row. Zero rows yields NULL. More than one row is an error because PostgreSQL would have to choose a value for you.',
        'A customer-retention report asks a different inner question: does qualifying evidence exist? EXISTS can answer as soon as there is a match. The values in the inner SELECT list are irrelevant to that yes-or-no result. The relationship in the inner WHERE is what ties the evidence to the right customer.',
      ],
      [
        'Identify which names come from outside the subquery',
        'For a correlated EXISTS, read the outer alias as a variable bound to the current candidate. Replace it mentally with Kai’s ID and inspect the qualifying orders. Repeat for a paying customer. If the inner question stays identical when you change the customer, look for a missing correlation.',
        'NOT EXISTS is useful for asking who lacks a qualifying relationship. A nullable value in the result of NOT IN can instead make an otherwise unmatched comparison unknown. That distinction becomes important as soon as incomplete data enters an exclusion list.',
      ],
    ],
    model: model('Whose paid order is the evidence?', 'Keep a paying customer and a customer with only unpaid orders. Vary the relationship tested by EXISTS.', [
      sample(
        'Any paid order',
        "SELECT\n  c.name,\n  EXISTS (\n    SELECT\n      1\n    FROM\n      orders o\n    WHERE\n      o.status = 'paid'\n  ) AS qualifies\nFROM\n  customers c\nWHERE\n  c.id IN (1, 3)\nORDER BY\n  c.id;",
        ['name', 'qualifies'],
        [['Amira', true], ['Kai', true]],
        'Both candidates see the same shop-wide evidence. The subquery has no reference to c.',
      ),
      sample(
        'Their own paid order',
        "SELECT\n  c.name,\n  EXISTS (\n    SELECT\n      1\n    FROM\n      orders o\n    WHERE\n      o.customer_id = c.id\n      AND o.status = 'paid'\n  ) AS qualifies\nFROM\n  customers c\nWHERE\n  c.id IN (1, 3)\nORDER BY\n  c.id;",
        ['name', 'qualifies'],
        [['Amira', true], ['Kai', false]],
        'The customer reference scopes the search. Kai has orders, but none is paid.',
      ),
      sample(
        'No paid order',
        "SELECT\n  c.id,\n  c.name\nFROM\n  customers c\nWHERE\n  NOT EXISTS (\n    SELECT\n      1\n    FROM\n      orders o\n    WHERE\n      o.customer_id = c.id\n      AND o.status = 'paid'\n  )\nORDER BY\n  c.id;",
        ['id', 'name'],
        [[3, 'Kai'], [6, 'Amira']],
        'A customer with only unpaid orders and a customer with no orders satisfy the same absence test.',
      ),
    ]),
    check: checkpoint('A customer has four matching payments. How many rows does that customer contribute to an outer customer query filtered by EXISTS?', 0, [
      ['One customer row', 'The inner matches supply a Boolean decision for each outer row. Further payments leave that decision true.'],
      ['Four customer rows', 'That multiplication is characteristic of a join to the payment rows. EXISTS only tests whether a match can be found.'],
    ]),
    prediction: { question: 'Kai has orders, while customer 6 has none. Do they both belong on the list of customers who have never paid?', sql: "SELECT c.id, c.name FROM customers c\nWHERE NOT EXISTS (\n  SELECT 1 FROM orders o\n  WHERE o.customer_id = c.id AND o.status = 'paid'\n) ORDER BY c.id;", columns: ['id','name'], rows: [[3,'Kai'],[6,'Amira']], explanation: 'Kai’s draft and cancelled order never qualify inside the subquery. Customer 6 also has no qualifying row. They satisfy the same condition for different reasons, making them good checks on an outreach report.' },
  },
  ctes: {
    opening: 'One customer buys three line items on two receipts. At which stage could a repeat-buyer report accidentally count three purchases?',
    sections: [
      [
        'A named intermediate result gives each stage a contract',
        'A repeat buyer has placed at least two paid orders. The raw sales data includes several line items per order. If you count rows after expanding orders to lines, a single large basket can look like repeat business. Define the unit of each stage before joining more detail.',
        'A WITH clause gives a query result a name for the duration of one statement. Write down the columns it promises and what one row represents. Later stages can now consume a well-defined population and you can inspect each boundary by changing the final SELECT.',
      ],
      [
        'Separate logical structure from physical execution',
        'A name helps the reader reason about the query. It does not by itself promise a separate stored table or an execution boundary. PostgreSQL can fold eligible CTEs into the surrounding query. Use a query plan when the physical execution strategy matters.',
        'To debug an incorrect repeat-buyer count, inspect one known order in the earliest stage. Then check the number of rows belonging to its customer in the next stage. The first boundary at which the count changes unexpectedly identifies where the business meaning drifted.',
      ],
    ],
    model: model('Trace customer 1 through a repeat-buyer report', 'Count lines and orders for the same customer, then inspect the customer-level result.', [
      sample(
        'Receipt lines',
        "SELECT\n  o.id AS receipt,\n  i.product_id\nFROM\n  orders o\n  JOIN order_items i ON i.order_id = o.id\nWHERE\n  o.customer_id = 1\n  AND o.status = 'paid'\nORDER BY\n  o.id,\n  i.product_id;",
        ['receipt', 'product_id'],
        [[101, 1], [101, 4], [103, 2]],
        'There are three lines because receipt 101 contains two products.',
      ),
      sample(
        'Paid orders',
        "WITH\n  paid_orders AS (\n    SELECT\n      id,\n      customer_id\n    FROM\n      orders\n    WHERE\n      status = 'paid'\n  )\nSELECT\n  id,\n  customer_id\nFROM\n  paid_orders\nWHERE\n  customer_id = 1\nORDER BY\n  id;",
        ['id', 'customer_id'],
        [[101, 1], [103, 1]],
        'This stage has one row per paid order. Receipt 101 now appears once.',
      ),
      sample(
        'Customer total',
        "WITH\n  paid_orders AS (\n    SELECT\n      id,\n      customer_id\n    FROM\n      orders\n    WHERE\n      status = 'paid'\n  ),\n  counts AS (\n    SELECT\n      customer_id,\n      count(*) AS purchases\n    FROM\n      paid_orders\n    GROUP BY\n      customer_id\n  )\nSELECT\n  *\nFROM\n  counts\nWHERE\n  customer_id = 1;",
        ['customer_id', 'purchases'],
        [[1, 2]],
        'Grouping the order-level stage yields two purchases. Adding an item to receipt 101 would leave this result intact.',
      ),
    ], { sequence: true }),
    check: checkpoint('A named stage promises one row per order. Which diagnostic directly tests that promise?', 1, [
      ['Check that the stage has a descriptive name', 'A name documents the contract. It cannot enforce the number of records returned for each order.'],
      ['Group its rows by order ID and look for counts above one', 'That exposes duplicate order identities at the boundary where later calculations depend on uniqueness.'],
    ]),
    prediction: { question: 'Which customers reach the second paid order when you count at the order level?', sql: "WITH paid_orders AS (\n  SELECT customer_id FROM orders WHERE status = 'paid'\n), per_customer AS (\n  SELECT customer_id, COUNT(*) AS purchases\n  FROM paid_orders GROUP BY customer_id\n) SELECT * FROM per_customer WHERE purchases >= 2 ORDER BY customer_id;", columns: ['customer_id','purchases'], rows: [[1,2],[2,2]], explanation: 'Customer 1 has orders 101 and 103. Customer 2 has 102 and 108. There is no order-line join at this stage, so an extra product on an order cannot turn a one-time shopper into a repeat buyer.' },
  },
  windows: {
    opening: 'Lin and Sam earn the same salary. Should the next person be ranked third or fourth? The answer depends on what a rank is meant to count.',
    sections: [
      [
        'A window attaches context to each surviving row',
        'A department total has one row per team. A pay review needs one row per person, with a rank relative to colleagues. A window expression evaluates across a set of related rows and attaches a result to the current row. PARTITION BY defines who competes together. ORDER BY inside OVER defines the order used by the calculation.',
        'A second ORDER BY at the end of the query defines presentation. Sorting a printed report alphabetically should not change anyone’s salary rank. Putting an employee ID inside a salary ranking, however, changes which employees count as peers.',
      ],
      [
        'Choose how ties and gaps should be interpreted',
        'For four salaries of 100, 90, 90 and 70, competition ranks are 1, 2, 2 and 4. Dense ranks are 1, 2, 2 and 3 because they count distinct salary levels. ROW_NUMBER assigns unique positions. Add a deterministic tie-breaker when the identity of the second row matters.',
        'Window expressions see the population left after WHERE and grouping. To keep the top earners per department, compute the rank in a subquery or CTE, then filter its output. Removing competing employees before ranking changes the comparison itself.',
      ],
    ],
    model: model('Rank a four-person shortlist', 'Ada, Lin, Sam and Ravi compete in one salary ranking. Lin and Sam are tied at 90,000.', [
      sample(
        'Competition rank',
        "SELECT\n  name,\n  rank() OVER (\n    ORDER BY\n      salary DESC\n  ) AS place\nFROM\n  employees\nWHERE\n  id IN (1, 3, 4, 5)\nORDER BY\n  salary DESC,\n  id;",
        ['name', 'place'],
        [['Ada', 1], ['Lin', 2], ['Sam', 2], ['Ravi', 4]],
        'Three people precede Ravi, so his competition rank is four.',
      ),
      sample(
        'Dense rank',
        "SELECT\n  name,\n  dense_rank() OVER (\n    ORDER BY\n      salary DESC\n  ) AS place\nFROM\n  employees\nWHERE\n  id IN (1, 3, 4, 5)\nORDER BY\n  salary DESC,\n  id;",
        ['name', 'place'],
        [['Ada', 1], ['Lin', 2], ['Sam', 2], ['Ravi', 3]],
        'Only two distinct salary levels exceed Ravi’s. The shared second rank leaves no gap.',
      ),
      sample(
        'Unique position',
        "SELECT\n  name,\n  row_number() OVER (\n    ORDER BY\n      salary DESC,\n      id\n  ) AS place\nFROM\n  employees\nWHERE\n  id IN (1, 3, 4, 5)\nORDER BY\n  place;",
        ['name', 'place'],
        [['Ada', 1], ['Lin', 2], ['Sam', 3], ['Ravi', 4]],
        'The ID decides the order of tied salaries. Every person now occupies a different position.',
      ),
    ]),
    check: checkpoint('Two people with the same salary must share a rank and appear alphabetically within it. Where should name be sorted?', 0, [
      ['In the outer display order, after the rank', 'Name stabilizes presentation while salary alone defines the peers in the window.'],
      ['Inside the RANK window after salary', 'Different names would break the tie inside the calculation and award distinct ranks.'],
    ]),
    prediction: { question: 'Lin and Sam earn the same salary. Can a report assign them distinct row positions while preserving their shared salary rank?', sql: 'SELECT name, RANK() OVER (ORDER BY salary DESC) AS pay_rank,\n       ROW_NUMBER() OVER (ORDER BY salary DESC, id) AS position\nFROM employees WHERE department_id = 1 ORDER BY position;', columns: ['name','pay_rank','position'], rows: [['Ada',1,1],['Lin',2,2],['Sam',2,3]], explanation: 'Salary alone defines the peers for RANK. The second window also compares IDs, making Lin the second row and Sam the third. Each expression answers a separate HR question.' },
  },
  jsonb: {
    opening: 'A product visibly has four ports, yet a filter for “4” returns no match. Inspect the type as well as the printed value.',
    sections: [
      [
        'Extracting a value can also change its type',
        'The USB Hub stores its port count inside a JSONB document. Within that document, the number 4 and the string "4" are different values. The JSON extraction operator keeps a JSON value, including its type. The text extraction operator gives SQL text for display or a subsequent cast.',
        'Read a JSON expression from left to right and ask what type emerges at each arrow. Preserving JSON lets you navigate deeper or test structure. Extracting text early can turn a numeric comparison into a character comparison, where “10” and “2” sort by their first character.',
      ],
      [
        'Choose a column when the database must enforce a shared fact',
        'The shop can keep optional monitor sizes, hub ports and furniture colors in one sparse attributes document. A price used in every sale benefits from a typed numeric column, constraints and predictable arithmetic. JSONB is useful when the variable shape is itself part of the domain.',
        'Containment tests structure and values together. A missing key and a present JSON null can both yield SQL NULL under text extraction. Use the key-existence operator when the application must tell an omitted field from an explicit empty answer.',
      ],
    ],
    model: model('Inspect the type of a port count', 'The stored document is the same in all three cases. Change which representation the query asks for.', [
      sample(
        'JSON value',
        "SELECT jsonb_typeof(attributes -> 'ports') AS kind FROM products WHERE id = 4;",
        ['kind'],
        [['number']],
        'The single arrow returns a JSON value whose own type can still be inspected.',
      ),
      sample(
        'SQL text',
        "SELECT\n  attributes ->> 'ports' AS label,\n  pg_typeof(attributes ->> 'ports')::text AS sql_type\nFROM\n  products\nWHERE\n  id = 4;",
        ['label', 'sql_type'],
        [['4', 'text']],
        'The display label looks numeric, but the SQL expression now has type text.',
      ),
      sample(
        'Containment',
        "SELECT\n  attributes @> '{\"ports\":4}' AS number_matches,\n  attributes @> '{\"ports\":\"4\"}' AS string_matches\nFROM\n  products\nWHERE\n  id = 4;",
        ['number_matches', 'string_matches'],
        [[true, false]],
        'Containment compares JSON structures, so the quoted string fails to match the stored number.',
      ),
    ]),
    check: checkpoint('The application must distinguish an absent color key from a color key containing JSON null. What should it inspect first?', 1, [
      ['Only the text extracted with ->>', 'Both situations can yield SQL NULL from text extraction. That output has already lost the distinction.'],
      ['Whether the document contains the key', 'The key-existence test preserves the presence distinction. The value can then be inspected separately.'],
    ]),
    prediction: { question: 'The USB Hub has four ports. Which containment pattern agrees with the type stored in its attributes?', sql: "SELECT attributes @> '{\"ports\":4}'::jsonb AS numeric_match,\n       attributes @> '{\"ports\":\"4\"}'::jsonb AS text_match,\n       attributes ->> 'ports' AS label\nFROM products WHERE id = 4;", columns: ['numeric_match','text_match','label'], rows: [[true,false,'4']], explanation: 'The stored JSON number matches the numeric pattern. A JSON string containing 4 has a different type. Text extraction produces the label 4, which is suitable for display.' },
  },
  'indexes-explain': {
    opening: 'A price index exists, but PostgreSQL still scans the catalog. Read the plan and decide whether that choice warrants investigation.',
    figure: { image: 'price-plan', width: 990, height: 359, alt: 'PGlite query plan showing a sequential scan on products with three rows returned, one loop and five rows removed by the price filter.', caption: 'One run on the eight-product fixture. Read the scan and its indented filter together. Three products passed and five were discarded, even with a price index available.' },
    sections: [
      [
        'An index adds a possible access path',
        'The report promises all products above a price threshold. A sequential scan can read each row and test its price. A B-tree can locate a range of price keys and follow references to qualifying rows. Both must produce the same answer. The planner estimates the cost of each available path based on table size, statistics and the portion of the table it expects to visit.',
        'An eight-product table is an instructive counterexample to “an index makes a query fast.” Reading the table once can be cheaper than visiting an index and then fetching several product records. The index also consumes space and must be maintained as prices change.',
      ],
      [
        'Treat a plan as a prediction with measurable consequences',
        'Start at the node reading the table. A Filter tests candidates after they reach that node. An Index Cond can bound which entries the index visits. Read the estimated rows, then use EXPLAIN ANALYZE on a safe query to compare them with actual rows and loops. Planner costs are units of estimated work, distinct from elapsed milliseconds.',
        'A forced plan can help demonstrate an alternative, but it supplies no evidence that the alternative is faster in production. Measure the real workload with representative data. EXPLAIN ANALYZE executes writes as well as reads, so choose the statement and transaction boundary deliberately.',
      ],
    ],
    model: model('Inspect the access path for a price lookup', 'Read the plan before and after creating an index, then expose the index alternative on the tiny catalog.', [
      sample(
        'No price index',
        'EXPLAIN (COSTS OFF) SELECT name FROM products WHERE price > 100;',
        ['QUERY PLAN'],
        [['Seq Scan on products'], ["  Filter: (price > '100'::numeric)"]],
        'The scan visits the product table and filters its rows by price.',
      ),
      sample(
        'Index available',
        "CREATE INDEX model_price_idx ON products (price);\n\nEXPLAIN (COSTS OFF)\nSELECT\n  name\nFROM\n  products\nWHERE\n  price > 100;",
        ['QUERY PLAN'],
        [['Seq Scan on products'], ["  Filter: (price > '100'::numeric)"]],
        'For this fixture the planner still chooses the sequential scan. An available index is a candidate.',
      ),
      sample(
        'Discourage sequential scan',
        "CREATE INDEX model_price_idx ON products (price);\n\nSET\n  enable_seqscan = off;\n\nEXPLAIN (COSTS OFF)\nSELECT\n  name\nFROM\n  products\nWHERE\n  price > 100;",
        ['QUERY PLAN'],
        [['Index Scan using model_price_idx on products'], ["  Index Cond: (price > '100'::numeric)"]],
        'The price condition can now navigate the index. This session setting exposes a possible plan for comparison. Timing and selectivity would determine its value on real data.',
      ),
    ]),
    check: checkpoint('A query returns the right rows but reads far more of a large table than expected. Which comparison best investigates the planner’s assumption?', 0, [
      ['Estimated versus actual qualifying rows at the scan', 'A large difference points toward a selectivity estimate worth investigating before forcing an access path.'],
      ['Planner cost versus the number of milliseconds on one run', 'Those use different units. First compare like quantities at the node responsible for reading the data.'],
    ]),
    prediction: { question: 'After indexing price, how many of the eight products still qualify for a price above 100?', sql: 'CREATE INDEX guide_price_idx ON products (price);\nSELECT COUNT(*) AS qualifying FROM products WHERE price > 100;', columns: ['qualifying'], rows: [[3]], explanation: 'Standing Desk, Office Chair and Monitor qualify regardless of access path. Replace the final SELECT with EXPLAIN ANALYZE followed by that SELECT on a fresh run. Inspect the scan below the aggregate node and compare its actual row count with three.' },
  },
  transactions: {
    opening: 'A delivery is approved and a price edit is withdrawn. Decide where to place a savepoint so that only the intended change survives.',
    sections: [
      [
        'Choose which facts must become true together',
        'A delivery adds stock to two bins and creates a receiving record. If only the first update survives a failure, the business has a delivery that never actually happened. BEGIN opens a transaction. Statements can see their own pending changes. COMMIT accepts them as one unit and ROLLBACK discards them.',
        'A savepoint names an intermediate position inside that unit. Rolling back to it discards the work after the marker. The earlier changes remain pending until the enclosing transaction commits. A normal SQL error inside an explicit transaction requires recovery before more work can proceed.',
      ],
      [
        'Distinguish visibility, integrity and persistence',
        'Atomicity gives the changes a shared outcome. Constraints contribute to consistency by checking the rules actually encoded in the database. Isolation governs what other transactions can observe. At Read Committed, an ordinary SELECT in a second session cannot see uncommitted stock changes. Durability concerns the survival of a committed result on persistent storage.',
        'This browser lab provides one connection and a temporary database. You can directly observe your own pending writes and their reversal. Testing another client’s visibility requires concurrent connections to one shared database.',
      ],
    ],
    model: model('Trace a delivery through a savepoint', 'Follow the values visible to this connection at each event. At Finish, switch the transaction ending to see which changes survive.', deliveryTimeline('COMMIT'), {
      sequence: true,
      parameter: { label: 'Transaction ending', initial: 'Commit', alternatives: [
        { value: 'Roll back', cases: deliveryTimeline('ROLLBACK') },
      ] },
    }),
    check: checkpoint('After ROLLBACK TO received, the application issues a full ROLLBACK instead of COMMIT. How many units remain?', 1, [
      ['15, because the savepoint made the stock update permanent', 'A savepoint only marks where partial rollback can stop. It has no independent commit.'],
      ['12, because the delivery was still part of the open transaction', 'Full rollback discards all pending changes since BEGIN, including changes made before a savepoint.'],
    ]),
    prediction: { question: 'The delivery is approved, but the new price is withdrawn. Which values survive this commit?', sql: 'BEGIN;\nUPDATE products SET stock = stock + 3 WHERE id = 1;\nSAVEPOINT delivery_recorded;\nUPDATE products SET price = 50 WHERE id = 1;\nROLLBACK TO delivery_recorded;\nCOMMIT;\nSELECT stock, price FROM products WHERE id = 1;', columns: ['stock','price'], rows: [[15,'45.00']], explanation: 'Stock went from 12 to 15 before the savepoint. The later price edit is undone, restoring 45.00. COMMIT makes the retained stock change visible for the rest of this scratch session.' },
  },
} satisfies Record<string, TeachingGuide>
