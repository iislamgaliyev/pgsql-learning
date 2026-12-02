import type { RoleId } from './professional'
import type { DatasetId, ResultTable } from './types'

interface Investigation extends ResultTable {
  name: string
  task: string
  starter: string
  solution: string
  reasoning: string
}
interface Workshop {
  dataset: DatasetId
  premise: string
  model: string
  investigations: Investigation[]
  handoff: string
  reference: string
}

const guard = 'UPDATE products SET stock = stock - 5\nWHERE id = 1 AND stock >= 5\nRETURNING id, stock;'
const balance = 'SELECT stock FROM products WHERE id = 1;'
const ledger = `CREATE TABLE reservations (
  request_id text PRIMARY KEY,
  product_id integer NOT NULL REFERENCES products(id),
  quantity integer NOT NULL CHECK (quantity > 0)
);`
const reserve = `BEGIN;
WITH eligible AS (
  SELECT id FROM products WHERE id = 1 AND stock >= 5 FOR UPDATE
), accepted AS (
  INSERT INTO reservations (request_id, product_id, quantity)
  SELECT 'cart-17', id, 5 FROM eligible
  ON CONFLICT (request_id) DO NOTHING
  RETURNING product_id, quantity
)
UPDATE products AS p SET stock = p.stock - a.quantity
FROM accepted AS a WHERE p.id = a.product_id;
COMMIT;`
const prices = `SELECT i.order_id, i.product_id, i.quantity,
       i.unit_price AS agreed_price, p.price AS current_price
FROM order_items AS i JOIN products AS p ON p.id = i.product_id
WHERE i.order_id = 101 ORDER BY i.product_id;`
const events = `events(at) AS (
  VALUES (TIMESTAMPTZ '2025-03-01 23:30+00'),
         (TIMESTAMPTZ '2025-03-03 23:15+00'),
         (TIMESTAMPTZ '2025-03-04 08:00+00')
)`
const localDays = "(at AT TIME ZONE 'Europe/Budapest')::date"
const stage = `CREATE TEMP TABLE incoming (sku text, revision integer, price numeric);
INSERT INTO incoming VALUES ('A', 3, 12.00), ('A', 2, 11.00), ('B', 1, 7.00);`
const latest = `SELECT DISTINCT ON (sku) sku, revision, price
FROM incoming ORDER BY sku, revision DESC`
const merge = `INSERT INTO price_book AS target (sku, revision, price)
${latest}
ON CONFLICT (sku) DO UPDATE
  SET revision = EXCLUDED.revision, price = EXCLUDED.price
  WHERE EXCLUDED.revision > target.revision;`

export const workshops: Record<RoleId, Workshop> = {
  developer: {
    dataset: 'shop',
    premise: 'Checkout reserves five lamps. The database commits, but the client loses the response and sends the same request again. Can it safely tell the customer that five lamps were reserved?',
    model: 'Two questions need different evidence. A stock predicate decides whether an amount fits. A durable request identity tells the server whether it already processed this purchase. Keep the request record and the stock change in one transaction so a failure rolls them back together.',
    investigations: [
      { name: 'Replay a guarded decrement', task: 'The fixture starts with 12 lamps. Run the decrement twice and predict the remaining stock before inspecting it.', starter: guard, solution: guard + '\n' + guard + '\n' + balance,
        columns: ['stock'], rows: [[2]], reasoning: 'Both attempts can buy five. The guard protects the lower bound, but it cannot recognize that the two attempts describe the same purchase.' },
      { name: 'Consume one request identity', task: 'On a fresh fixture, record cart-17 once and subtract stock only for a newly accepted request. Replay the transaction and inspect both the balance and the ledger.', starter: ledger + '\n' + balance,
        solution: ledger + '\n' + reserve + '\n' + reserve + '\nSELECT stock, (SELECT count(*) FROM reservations) AS reservations FROM products WHERE id = 1;',
        columns: ['stock', 'reservations'], rows: [[7, 1]], reasoning: 'The stock condition excludes unknown and insufficient balances. Locking the eligible row keeps the check and decrement together. The second insert returns no IDs, so its update has no input. A handler can look up the existing request to answer a replay. It must check that the stored product and quantity agree with what the caller sent.' },
    ],
    handoff: 'Write the API contract for a successful replay, a reused key with a changed quantity and an insufficient balance. Identify the durable record that backs each response.',
    reference: 'sql-insert.html',
  },
  architect: {
    dataset: 'shop',
    premise: 'Finance reprints invoice 101 after a catalog price change. Sales expects the catalog to show the new price. Finance expects the invoice amount to stay the same.',
    model: 'A current price depends on the product. An agreed unit price depends on an order line. These facts can have different values at the same instant. Put each fact at its own grain, constrain the line key, and expose a view with an explicit reporting contract.',
    investigations: [
      { name: 'Trace two price histories', task: 'Inspect order 101. Identify the product whose catalog and recorded prices already disagree, then predict the difference across its quantity.', starter: prices, solution: prices,
        columns: ['order_id', 'product_id', 'quantity', 'agreed_price', 'current_price'], rows: [[101,1,2,'40.00','45.00'],[101,4,1,'29.00','29.00']],
        reasoning: 'Two lamps were sold at 40.00. The catalog now lists 45.00. Replacing the line price with a catalog lookup would add 10.00 to this invoice.' },
      { name: 'Expose a stable invoice view', task: 'Create a view reporting one total per order. Change the catalog price of a lamp to 50.00 and use the view to verify invoice 101.', starter: 'SELECT order_id, product_id, quantity, unit_price FROM order_items WHERE order_id = 101;',
        solution: `CREATE TEMP VIEW invoice_totals AS
SELECT order_id, sum(quantity * unit_price) AS total
FROM order_items GROUP BY order_id;
UPDATE products SET price = 50 WHERE id = 1;
SELECT order_id, total FROM invoice_totals WHERE order_id = 101;`,
        columns: ['order_id','total'], rows: [[101,'109.00']], reasoning: 'The view runs its defining query each time. Its answer survives a catalog edit because it reads the agreed line price. Editing the stored order line itself would change the view. Historical immutability needs a separate write policy.' },
    ],
    handoff: 'Draw the keys for product, order and order line. State who may correct an agreed price and how Finance will identify that correction.',
    reference: 'sql-createview.html',
  },
  analyst: {
    dataset: 'shop',
    premise: 'Operations counts purchases on local business days in Budapest. A UTC export shows one purchase each on March 1, 3 and 4. How many purchases will the dashboard show on each local day?',
    model: 'An instant acquires a reporting date only after a time zone is chosen. Convert each instant into local time before extracting its date. A group can summarize observed events, but it cannot invent a day with no events. Build the promised calendar first, then attach the counts.',
    investigations: [
      { name: 'Find the local reporting date', task: 'Compare each purchase’s UTC date with its Budapest date. Which two records move into the next reporting day?', starter: 'WITH ' + events + '\nSELECT at FROM events ORDER BY at;',
        solution: 'WITH ' + events + "\nSELECT to_char(at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS utc_day,\n       to_char(at AT TIME ZONE 'Europe/Budapest', 'YYYY-MM-DD') AS business_day\nFROM events ORDER BY at;",
        columns: ['utc_day','business_day'], rows: [['2025-03-01','2025-03-02'],['2025-03-03','2025-03-04'],['2025-03-04','2025-03-04']], reasoning: 'Both late UTC events fall after local midnight. An explicit named zone makes the definition independent of the viewer’s session setting and applies the zone’s rules for the date.' },
      { name: 'Publish the complete calendar', task: 'Return one row per local day from March 2 through March 4, including a zero for March 3. Verify the counts still add up to three.', starter: 'WITH ' + events + '\nSELECT ' + localDays + ' AS day, count(*) FROM events GROUP BY 1 ORDER BY 1;',
        solution: 'WITH ' + events + `, days AS (
  SELECT DATE '2025-03-02' + n AS day FROM generate_series(0, 2) AS g(n)
)
SELECT to_char(d.day, 'YYYY-MM-DD') AS day, count(e.at) AS purchases
FROM days AS d LEFT JOIN events AS e ON (e.at AT TIME ZONE 'Europe/Budapest')::date = d.day
GROUP BY d.day ORDER BY d.day;`, columns: ['day','purchases'], rows: [['2025-03-02',1],['2025-03-03',0],['2025-03-04',2]],
        reasoning: 'The calendar supplies three rows. Counting non-null event instants counts zero matches on the silent day. Across these three fully observed days, the daily mean is 1. Restricting the denominator to the two active days gives 1.5.' },
    ],
    handoff: 'Give the dashboard owner a metric definition naming the event, time zone, calendar and denominator. Explain how you would distinguish a genuine zero from a missing source delivery.',
    reference: 'functions-datetime.html',
  },
  engineer: {
    dataset: 'shop',
    premise: 'A supplier sends revisions 3 and 2 for the same SKU in one delivery. Tomorrow an older delivery may arrive again. Arrival order alone cannot identify the current price.',
    model: 'A business key identifies the entity. A source revision orders the facts about that entity. First reduce the batch to one candidate per key. Then compare each candidate with the target’s revision. These steps handle duplicates within a delivery and stale deliveries across runs.',
    investigations: [
      { name: 'Choose a source revision', task: 'Find the latest price for each SKU. Inspect both revisions for A before deciding which one can be published.', starter: stage + '\nSELECT * FROM incoming ORDER BY sku, revision;',
        solution: stage + '\n' + latest + ';', columns: ['sku','revision','price'], rows: [['A',3,'12.00'],['B',1,'7.00']],
        reasoning: 'DISTINCT ON keeps the first row under the specified ordering. The fixture assumes one price per SKU and revision. Conflicting payloads at an equal revision require an explicit source rule or quarantine.' },
      { name: 'Replay and deliver an older batch', task: 'Publish the latest candidates twice. Replace the staging rows with an older price for A and publish again. Inspect the target after all three writes.', starter: stage + '\nSELECT sku, max(revision) FROM incoming GROUP BY sku;',
        solution: stage + '\nCREATE TEMP TABLE price_book (sku text PRIMARY KEY, revision integer NOT NULL, price numeric NOT NULL);\n' + merge + '\n' + merge + "\nTRUNCATE incoming;\nINSERT INTO incoming VALUES ('A', 1, 9.00);\n" + merge + '\nSELECT sku, revision, price FROM price_book ORDER BY sku;',
        columns: ['sku','revision','price'], rows: [['A',3,'12.00'],['B',1,'7.00']], reasoning: 'The key prevents duplicate target rows. The revision predicate makes a replay or a stale delivery leave a newer row intact. The target retains B because this input is a change feed, where absence carries no deletion instruction.' },
    ],
    handoff: 'Specify the source key, revision ordering, equal-revision policy and deletion signal. Add a fixture for each before trusting an incremental load.',
    reference: 'sql-select.html',
  },
}
