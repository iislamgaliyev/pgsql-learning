import type { ResultTable } from './types'

export interface NorthwindExample {
  title: string
  sql: string
  expected: ResultTable | { planRelation: string }
  observation: string
}
interface NorthwindLesson {
  scenario: string
  brief: string
  probe: string
  examples: [NorthwindExample, NorthwindExample]
}
function example(title: string, sql: string, columns: string[], rows: ResultTable['rows'], observation: string): NorthwindExample {
  return { title, sql, expected: { columns, rows }, observation }
}
function fieldwork(scenario: string, brief: string, probe: string, first: NorthwindExample, second: NorthwindExample): NorthwindLesson {
  return { scenario, brief, probe, examples: [first, second] }
}
const trial = (sql: string) => 'BEGIN;\n' + sql + '\nROLLBACK;'
const orderLines = 'FROM order_details\nWHERE order_id = 10248'
const shortlist = 'FROM products\nWHERE product_id IN (1, 2, 35, 39)'
const stock = 'SELECT units_in_stock FROM products WHERE product_id = 1;'
const invoice = 'round(sum(quantity * unit_price * (1 - discount)), 2)'

// Each pair runs independently against the same five-table Northwind fixture.
export const northwindLessons: Record<string, NorthwindLesson> = {
  'relational-tables': fieldwork('Count products or count units?',
    'The warehouse sees 39 tins of Chai. Purchasing sees one catalog entry. Open both records and identify what the product and category keys describe.',
    'Ask whether adding another tin should add a row or change a value. The answer identifies the grain of this table.',
    example('Read the product', `SELECT product_id, product_name, units_in_stock, category_id
FROM products WHERE product_id = 1;`, ['product_id','product_name','units_in_stock','category_id'], [[1,'Chai',39,1]], 'One row identifies Chai. The stock column records how many units that row describes.'),
    example('Follow its category', `SELECT category_id, category_name
FROM categories WHERE category_id = 1;`, ['category_id','category_name'], [[1,'Beverages']], 'Look up the category_id you saw on Chai’s row. It resolves to a category with its own record. Several products can use the same category label.')),
  'postgresql-syntax': fieldwork('Give purchasing a stock valuation',
    'A buyer wants two figures for Chai. Calculate its shelf value at the listed price and the value after a two-unit price reduction.',
    'Work out the unit price first. Moving the subtraction outside the multiplication discounts the entire shelf only once.',
    example('Value the shelf', `SELECT product_name, unit_price * units_in_stock AS shelf_value
FROM products WHERE product_id = 1;`, ['product_name','shelf_value'], [['Chai','702.00']], 'Multiplication evaluates the two column values on the same row. AS names the calculated output.'),
    example('Change the expression', `SELECT (unit_price - 2) * units_in_stock AS discounted_value
FROM products WHERE product_id = 1;`, ['discounted_value'], [['624.00']], 'The parentheses lower the price of each of the 39 units. Try removing them and explain the new calculation.')),
  'create-table': fieldwork('Design a receiving slip',
    'Receiving needs a product reference, a printed bin code and an exact inventory value. Choose a representation that can preserve the leading zeros on a label.',
    'Round-trip bin 007 and then add one day to a due date. A type must support the operations the warehouse actually performs.',
    example('Inspect the source types', `SELECT pg_typeof(product_id)::text AS id_type,
       pg_typeof(unit_price)::text AS price_type
FROM products WHERE product_id = 1;`, ['id_type','price_type'], [['integer','numeric']], 'The identifier can reference the product key, while the price participates in exact decimal calculations.'),
    example('Create a typed slip', trial(`CREATE TEMP TABLE receiving_slips (product_id integer, bin_code text, value numeric(10,2));
INSERT INTO receiving_slips
SELECT product_id, '007', unit_price * units_in_stock FROM products WHERE product_id = 1;
SELECT * FROM receiving_slips;`), ['product_id','bin_code','value'], [[1,'007','702.00']], 'Text retains every character of the bin code. Rollback removes the demonstration table after you inspect the row.')),
  'select-columns': fieldwork('Publish a warehouse pick list',
    'A scanner reads a product identifier and a label. Accounting wants the shelf value instead. Build each output from the same catalog row.',
    'Compare the output headings and positions with the receiving system’s contract before adding another field.',
    example('Supply the scanner', `SELECT product_id, product_name
FROM products WHERE product_id IN (1, 2)
ORDER BY product_id;`, ['product_id','product_name'], [[1,'Chai'],[2,'Chang']], 'The scanner receives exactly two named fields in its expected order.'),
    example('Supply accounting', `SELECT product_name, units_in_stock * unit_price AS inventory_value
FROM products WHERE product_id IN (1, 2)
ORDER BY product_id;`, ['product_name','inventory_value'], [['Chai','702.00'],['Chang','323.00']], 'Projection changes the shape of each result without changing which source rows qualify.')),
  'aliases-distinct': fieldwork('Issue a destination list',
    'Dispatch needs country labels for the first five orders. Decide whether a destination should appear once per order or once per country.',
    'Add order_id to a DISTINCT country query. The row count grows because the complete selected tuple defines a duplicate.',
    example('Label each shipment', `SELECT order_id, ship_country AS destination
FROM orders WHERE order_id BETWEEN 10248 AND 10252 ORDER BY order_id;`, ['order_id','destination'], [[10248,'France'],[10249,'Germany'],[10250,'Brazil'],[10251,'France'],[10252,'Belgium']], 'France occurs twice because two separate orders go there. The alias changes the heading.'),
    example('Issue unique labels', `SELECT DISTINCT ship_country AS destination
FROM orders WHERE order_id BETWEEN 10248 AND 10252 ORDER BY destination;`, ['destination'], [['Belgium'],['Brazil'],['France'],['Germany']], 'Projecting the country alone collapses the two French destinations into one label.')),
  'ordering-pagination': fieldwork('Page through tied beverage quotes',
    'A buyer scrolls through four beverage offers. Three share a price. Define a tie rule so moving to the second page is repeatable on this snapshot.',
    'Inspect the three equal prices. Price alone leaves their order unspecified even when two test runs happen to agree.',
    example('Read the first page', `SELECT product_id, unit_price
` + shortlist + `
ORDER BY unit_price DESC, product_id LIMIT 2;`, ['product_id','unit_price'], [[2,'19.00'],[1,'18.00']], 'The most expensive offer comes first. Within the 18.00 tier the smaller product ID comes first.'),
    example('Advance one page', `SELECT product_id, unit_price
` + shortlist + `
ORDER BY unit_price DESC, product_id LIMIT 2 OFFSET 2;`, ['product_id','unit_price'], [[35,'18.00'],[39,'18.00']], 'Using the same total ordering puts the other two tied offers on page two.')),
  where: fieldwork('Set a minimum catalog price',
    'Purchasing is reviewing Chai and Chang. A policy says “18.00 or more.” Determine which product is lost if the threshold is implemented as strictly greater.',
    'Put a product exactly at the lower boundary. A test containing only 17.99 and 18.01 cannot distinguish the two predicates.',
    example('Strict threshold', `SELECT product_name FROM products
WHERE product_id IN (1, 2) AND unit_price > 18 ORDER BY product_id;`, ['product_name'], [['Chang']], 'Chai has exactly the threshold price and fails a strict comparison.'),
    example('Include the boundary', `SELECT product_name FROM products
WHERE product_id IN (1, 2) AND unit_price >= 18 ORDER BY product_id;`, ['product_name'], [['Chai'],['Chang']], 'Greater than or equal preserves both eligible catalog entries.')),
  'logic-ranges': fieldwork('Define an order-review queue',
    'Dispatch is auditing a finite batch. Narrow it first by an inclusive range and then by an approved pair of destinations.',
    'Try an OR without grouping it underneath the batch condition. Check whether an order from outside the batch slips into the queue.',
    example('Bound the batch', `SELECT order_id FROM orders
WHERE order_id BETWEEN 10248 AND 10250 ORDER BY order_id;`, ['order_id'], [[10248],[10249],[10250]], 'BETWEEN includes both endpoint orders.'),
    example('Combine the rules', `SELECT order_id, ship_country FROM orders
WHERE order_id BETWEEN 10248 AND 10250
  AND ship_country IN ('France','Brazil') ORDER BY order_id;`, ['order_id','ship_country'], [[10248,'France'],[10250,'Brazil']], 'Both retained orders pass the range test and one of the permitted destinations.')),
  'like-ilike': fieldwork('Match the start of a product name',
    'Customers enter CHAI in capitals. Compare a case-sensitive prefix with a case-insensitive prefix on the product catalog.',
    'Try the pattern Ch_i. The underscore stands for a single character, so a search box promising literal input needs an escaping rule.',
    example('Match exact case', `SELECT product_id, product_name FROM products
WHERE product_name LIKE 'CHAI%' ORDER BY product_id;`, ['product_id','product_name'], [], 'The stored label starts with Chai. The uppercase pattern produces an empty result in this fixture.'),
    example('Accept mixed case', `SELECT product_id, product_name FROM products
WHERE product_name ILIKE 'CHAI%' ORDER BY product_id;`, ['product_id','product_name'], [[1,'Chai']], 'ILIKE accepts the typed capitals. The percent sign permits zero or more trailing characters.')),
  null: fieldwork('Identify shipments awaiting confirmation',
    'A dispatcher needs the count of recorded shipment dates and the orders still missing one. Keep an unknown date distinct from a late delivery.',
    'Compare count(*) with count(shipped_date). An absent date contributes a row only to the first count.',
    example('Measure coverage', `SELECT count(*) AS orders, count(shipped_date) AS dated
FROM orders;`, ['orders','dated'], [[830,809]], 'There are 21 orders whose shipment date is unknown.'),
    example('Find missing dates', `SELECT order_id, shipped_date FROM orders
WHERE shipped_date IS NULL ORDER BY order_id LIMIT 2;`, ['order_id','shipped_date'], [[11008,null],[11019,null]], 'IS NULL tests for a missing value directly. Comparing a value to NULL with equals produces unknown.')),
  aggregates: fieldwork('Reconcile the units on an invoice',
    'The invoice desk needs the number of distinct lines and the quantity actually packed for order 10248. The measures have different units.',
    'Multiply the quantity on one line and explain which should change, the line count or the units shipped.',
    example('Inspect the lines', `SELECT product_id, quantity
` + orderLines + ' ORDER BY product_id;', ['product_id','quantity'], [[11,12],[42,10],[72,5]], 'The invoice contains three observations, one for each product on the order.'),
    example('Calculate both measures', `SELECT count(*) AS lines, sum(quantity) AS units
` + orderLines + ';', ['lines','units'], [[3,27]], 'Counting lines gives 3. Adding the recorded quantities gives 27 units.')),
  'group-by': fieldwork('Count orders by destination',
    'For a five-order shipping batch, the planning team wants one total for the batch and then one total per destination.',
    'Sum the destination counts back to the batch total. A second grouping key changes the meaning of every row.',
    example('Size the batch', `SELECT count(*) AS shipments FROM orders
WHERE order_id BETWEEN 10248 AND 10252;`, ['shipments'], [[5]], 'Without a grouping key the aggregate describes the entire selected batch.'),
    example('Split by country', `SELECT ship_country, count(*) AS shipments FROM orders
WHERE order_id BETWEEN 10248 AND 10252
GROUP BY ship_country ORDER BY ship_country;`, ['ship_country','shipments'], [['Belgium',1],['Brazil',1],['France',2],['Germany',1]], 'The four counts add back to five orders. The group describes a destination, even when two orders share it.')),
  having: fieldwork('Find categories with at least twelve products',
    'A category buyer wants categories carrying at least twelve products. Count each catalog first, then apply the threshold.',
    'Test a category carrying exactly twelve. A strict threshold would quietly remove three qualifying categories.',
    example('Count two categories', `SELECT category_id, count(*) AS items FROM products
WHERE category_id IN (1, 3) GROUP BY category_id ORDER BY category_id;`, ['category_id','items'], [[1,12],[3,13]], 'WHERE chooses the source categories before counting their products.'),
    example('Filter the groups', `SELECT category_id, count(*) AS items FROM products
GROUP BY category_id HAVING count(*) >= 12 ORDER BY category_id;`, ['category_id','items'], [[1,12],[2,12],[3,13],[8,12]], 'HAVING can inspect the completed group count, so three categories at the boundary survive.')),
  'case-aggregation': fieldwork('Audit discontinued stock lines',
    'Purchasing wants the total product count and discontinued count for each of two categories. Both measures must use the same starting population.',
    'Try filtering discontinued products in WHERE first. Inspect what that does to the denominator.',
    example('Classify the lines', `SELECT product_id,
  CASE WHEN discontinued THEN 'retired' ELSE 'active' END AS status
FROM products WHERE product_id IN (4,5) ORDER BY product_id;`, ['product_id','status'], [[4,'active'],[5,'retired']], 'CASE produces a label for each source product.'),
    example('Count conditionally', `SELECT category_id, count(*) AS total,
       sum(CASE WHEN discontinued THEN 1 ELSE 0 END) AS retired
FROM products WHERE category_id IN (1,2)
GROUP BY category_id ORDER BY category_id;`, ['category_id','total','retired'], [[1,12,1],[2,12,1]], 'Each group contains twelve products. Only one in each group contributes a one to its retired count.')),
  keys: fieldwork('Trace an invoice line back to its order',
    'Support receives an order ID and a product ID. Determine why the pair identifies one invoice line while the order ID alone identifies several.',
    'Look up 10248 using just order_id before assuming a one-row result. The child table has a two-column key.',
    example('Follow the parent key', `SELECT order_id, customer_id FROM orders WHERE order_id = 10248;`, ['order_id','customer_id'], [[10248,'VINET']], 'One row owns the customer reference for this order.'),
    example('Identify a single line', `SELECT order_id, product_id, quantity FROM order_details
WHERE order_id = 10248 AND product_id = 11;`, ['order_id','product_id','quantity'], [[10248,11,12]], 'Both parts of the line key are fixed. Other products on this order have their own rows.')),
  'inner-join': fieldwork('Print readable invoice lines',
    'The invoice stores product IDs and agreed prices. Attach the current product label without multiplying lines or repricing the purchase.',
    'Compare the input and output line counts. If an order of three lines returns six, inspect the lookup key before you sum any amounts.',
    example('Inspect the foreign keys', `SELECT product_id, unit_price AS agreed_price
` + orderLines + ' ORDER BY product_id;', ['product_id','agreed_price'], [[11,'14.00'],[42,'9.80'],[72,'34.80']], 'The invoice already owns the historical prices. It needs a lookup only for the labels.'),
    example('Attach the labels', `SELECT d.product_id, p.product_name, d.unit_price AS agreed_price
FROM order_details AS d JOIN products AS p ON p.product_id = d.product_id
WHERE d.order_id = 10248 ORDER BY d.product_id;`, ['product_id','product_name','agreed_price'], [[11,'Queso Cabrales','14.00'],[42,'Singaporean Hokkien Fried Mee','9.80'],[72,'Mozzarella di Giovanni','34.80']], 'Each product key matches once. The three agreed prices still come from the invoice lines.')),
  'outer-joins': fieldwork('Keep accounts with no orders',
    'Account management needs a count for every customer on a three-account shortlist. A zero-order account still needs a row in the report.',
    'Run count(*) beside count(o.order_id). On an unmatched account only the latter returns zero.',
    example('Count matched accounts', `SELECT c.customer_id, count(o.order_id) AS orders
FROM customers c JOIN orders o USING (customer_id)
WHERE c.customer_id IN ('ALFKI','FISSA','PARIS')
GROUP BY c.customer_id ORDER BY c.customer_id;`, ['customer_id','orders'], [['ALFKI',6]], 'The inner join omits FISSA and PARIS because neither has a matching order.'),
    example('Preserve the shortlist', `SELECT c.customer_id, count(o.order_id) AS orders
FROM customers c LEFT JOIN orders o USING (customer_id)
WHERE c.customer_id IN ('ALFKI','FISSA','PARIS')
GROUP BY c.customer_id ORDER BY c.customer_id;`, ['customer_id','orders'], [['ALFKI',6],['FISSA',0],['PARIS',0]], 'The two unmatched customers survive the left join. Their missing order IDs contribute zero to COUNT.')),
  'multiple-self-joins': fieldwork('Suggest products from the same category',
    'A buyer wants to cross-reference Chai with another beverage. Compare following a relationship through three tables with assigning two roles to the same table.',
    'Check whether a product pairs with itself or whether both (A,B) and (B,A) appear in an unordered pair report.',
    example('Follow three tables', `SELECT p.product_name, c.category_name FROM order_details d
JOIN products p ON p.product_id = d.product_id
JOIN categories c ON c.category_id = p.category_id
WHERE d.order_id = 10248 AND d.product_id = 11;`, ['product_name','category_name'], [['Queso Cabrales','Dairy Products']], 'Each link follows a separate key, first from line to product and then from product to category.'),
    example('Pair neighboring products', `SELECT a.product_name AS first, b.product_name AS second
FROM products a JOIN products b
  ON a.category_id = b.category_id AND a.product_id < b.product_id
WHERE a.product_id IN (1,2) AND b.product_id IN (1,2);`, ['first','second'], [['Chai','Chang']], 'The aliases give two roles to products. Ordering the IDs removes self-pairs and mirrored pairs.')),
  constraints: fieldwork('Validate a replenishment request',
    'A warehouse may request several units of Chai, but it can have only one open request per product. Express the quantity rule and the identity rule separately.',
    'Test a missing quantity as well as zero. A CHECK expression that evaluates to unknown passes, so a mandatory quantity also needs NOT NULL.',
    example('Accept an eligible request', trial(`CREATE TEMP TABLE requests (
  product_id integer PRIMARY KEY,
  quantity integer NOT NULL CHECK (quantity > 0)
);
INSERT INTO requests
SELECT product_id, 50 - units_in_stock FROM products WHERE product_id = 1;
SELECT * FROM requests;`), ['product_id','quantity'], [[1,11]], 'The key identifies the open request. The CHECK applies independently to the quantity.'),
    example('Replay the request', trial(`CREATE TEMP TABLE requests (product_id integer PRIMARY KEY, quantity integer NOT NULL CHECK (quantity > 0));
INSERT INTO requests SELECT product_id, 11 FROM products WHERE product_id = 1;
INSERT INTO requests VALUES (1, 12) ON CONFLICT (product_id) DO NOTHING;
SELECT * FROM requests;`), ['product_id','quantity'], [[1,11]], 'The second insert meets the quantity rule but collides with the primary key. The conflict action keeps the original request.')),
  'alter-table': fieldwork('Roll out bin zones to the catalog',
    'Receiving starts recording a zone for each catalog item. Follow the effect of a new default on historical rows before making the field mandatory.',
    'Count the historical NULLs before SET NOT NULL. Setting a default on an existing column changes future writes.',
    example('Introduce a default', trial(`CREATE TEMP TABLE bins AS SELECT product_id FROM products WHERE product_id = 1;
ALTER TABLE bins ADD COLUMN zone text;
ALTER TABLE bins ALTER COLUMN zone SET DEFAULT 'A';
INSERT INTO bins (product_id) SELECT product_id FROM products WHERE product_id = 2;
SELECT * FROM bins ORDER BY product_id;`), ['product_id','zone'], [[1,null],[2,'A']], 'Only the new receipt used the default. Product 1 was present before the default existed.'),
    example('Backfill and require', trial(`CREATE TEMP TABLE bins AS SELECT product_id FROM products WHERE product_id IN (1,2);
ALTER TABLE bins ADD COLUMN zone text;
UPDATE bins SET zone = 'A' WHERE zone IS NULL;
ALTER TABLE bins ALTER COLUMN zone SET NOT NULL;
SELECT zone, count(*) AS catalog_items FROM bins GROUP BY zone;`), ['zone','catalog_items'], [['A',2]], 'The backfill gives each existing row a value before PostgreSQL validates the constraint.')),
  'insert-returning': fieldwork('Issue receiving ticket numbers',
    'The warehouse app needs each new ticket number immediately so it can print a label. Let the insert tell the app which values were stored.',
    'Do two tickets have to return in a particular order? Identify each ticket by the returned product key.',
    example('Issue one ticket', trial(`CREATE TEMP TABLE tickets (ticket integer GENERATED ALWAYS AS IDENTITY, product_id integer, status text DEFAULT 'open');
INSERT INTO tickets (product_id)
SELECT product_id FROM products WHERE product_id = 1
RETURNING ticket, product_id, status;`), ['ticket','product_id','status'], [[1,1,'open']], 'RETURNING exposes both the generated ticket and the stored default from the new row.'),
    example('Issue a batch', trial(`CREATE TEMP TABLE tickets (ticket integer GENERATED ALWAYS AS IDENTITY, product_id integer);
WITH issued AS (
  INSERT INTO tickets (product_id)
  SELECT product_id FROM products WHERE product_id IN (1,2) ORDER BY product_id
  RETURNING ticket, product_id
)
SELECT ticket, product_id FROM issued ORDER BY ticket;`), ['ticket','product_id'], [[1,1],[2,2]], 'INSERT … SELECT can create several rows. Each returned product ID identifies its own ticket.')),
  update: fieldwork('Reserve Chai from current stock',
    'A sales rep must reserve units only when the warehouse can fill the whole request. Put availability and deduction into a single statement.',
    'An empty RETURNING result means the reservation did not happen. Have the caller distinguish that outcome from success.',
    example('Reserve five units', trial(`UPDATE products SET units_in_stock = units_in_stock - 5
WHERE product_id = 1 AND units_in_stock >= 5
RETURNING product_name, units_in_stock;`), ['product_name','units_in_stock'], [['Chai',34]], 'The qualifying row supplies its current stock to the subtraction. RETURNING shows the balance after reserving five.'),
    example('Request forty units', trial(`UPDATE products SET units_in_stock = units_in_stock - 40
WHERE product_id = 1 AND units_in_stock >= 40
RETURNING product_name, units_in_stock;`), ['product_name','units_in_stock'], [], 'Only 39 units are available. No row meets both predicates, so the statement makes no reservation.')),
  delete: fieldwork('Retire discontinued pick labels',
    'Two products have printed labels in a staging table. Remove the discontinued label while keeping the live catalog and the active label.',
    'Preview the targets using the same predicate as the delete. Read RETURNING to identify which label actually disappeared.',
    example('Preview the target', `SELECT product_id, discontinued FROM products
WHERE product_id IN (1,5) ORDER BY product_id;`, ['product_id','discontinued'], [[1,false],[5,true]], 'Only product 5 meets the retirement rule. Product 1 is a control row.'),
    example('Retire the staging label', trial(`CREATE TEMP TABLE pick_labels AS SELECT product_id FROM products WHERE product_id IN (1,5);
DELETE FROM pick_labels AS l USING products AS p
WHERE l.product_id = p.product_id AND p.discontinued
RETURNING l.product_id AS removed_label;`), ['removed_label'], [[5]], 'USING reads the catalog for eligibility. DELETE affects the matching row in pick_labels alone.')),
  upsert: fieldwork('Replay a category feed',
    'An inbound catalog file contains the existing Beverages ID and a revised label. Decide whether the importer should preserve the stored value or accept the incoming name.',
    'Try a replay with the same input. Replacing a label can be idempotent, while incrementing a balance on conflict would apply the change again.',
    example('Keep the first label', trial(`INSERT INTO categories (category_id, category_name) VALUES (1, 'Drinks')
ON CONFLICT (category_id) DO NOTHING;
SELECT category_name FROM categories WHERE category_id = 1;`), ['category_name'], [['Beverages']], 'The unique identifier detects the collision and the stored name survives.'),
    example('Accept the incoming label', trial(`INSERT INTO categories (category_id, category_name) VALUES (1, 'Drinks')
ON CONFLICT (category_id) DO UPDATE SET category_name = EXCLUDED.category_name
RETURNING category_id, category_name;`), ['category_id','category_name'], [[1,'Drinks']], 'EXCLUDED supplies the proposed name. The same conflict target now identifies a row to update.')),
  subqueries: fieldwork('Build a customer outreach list',
    'Sales has shortlisted three accounts. It needs one list for repeat outreach and another for prospects who have never ordered.',
    'Trace the inner predicate for each customer. Removing the correlation tests whether anyone has placed an order.',
    example('Find customers with orders', `SELECT c.customer_id FROM customers c
WHERE c.customer_id IN ('ALFKI','FISSA','PARIS')
  AND EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.customer_id)
ORDER BY c.customer_id;`, ['customer_id'], [['ALFKI']], 'Six orders can witness the existence test for ALFKI. The outer query still returns one customer row.'),
    example('Find customers without orders', `SELECT c.customer_id FROM customers c
WHERE c.customer_id IN ('ALFKI','FISSA','PARIS')
  AND NOT EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.customer_id)
ORDER BY c.customer_id;`, ['customer_id'], [['FISSA'],['PARIS']], 'These two outer rows survive because no order satisfies their correlated lookup.')),
  ctes: fieldwork('Reconcile an invoice in stages',
    'Finance disputes order 10248. Expose the line values before summing so the reviewer can trace the total back to a product.',
    'State what one row represents at each stage. An order header joined to three line rows will repeat header-level amounts three times.',
    example('Inspect line amounts', `WITH lines AS (
  SELECT product_id, quantity * unit_price AS amount
  FROM order_details WHERE order_id = 10248
)
SELECT product_id, amount FROM lines ORDER BY product_id;`, ['product_id','amount'], [[11,'168.00'],[42,'98.00'],[72,'174.00']], 'The named stage has one row per invoice line. These source lines have zero discount.'),
    example('Roll up the invoice', `WITH lines AS (
  SELECT order_id, quantity * unit_price * (1 - discount) AS net
  FROM order_details WHERE order_id = 10248
), totals AS (
  SELECT order_id, round(sum(net), 2) AS net_total FROM lines GROUP BY order_id
)
SELECT * FROM totals;`, ['order_id','net_total'], [[10248,'440.00']], 'Grouping changes the grain from three lines to one invoice. The named intermediate can be inspected independently.')),
  windows: fieldwork('Rank tied catalog offers',
    'A buyer wants every shortlisted product with a price rank. The export also needs one unambiguous position per product.',
    'Add the product ID inside DENSE_RANK’s ordering and inspect what happens to the tied prices. Use a separate ordering when numbering individual rows.',
    example('Rank price bands', `SELECT product_id, dense_rank() OVER (ORDER BY unit_price DESC) AS price_band
` + shortlist + ` ORDER BY price_band, product_id;`, ['product_id','price_band'], [[2,1],[1,2],[35,2],[39,2]], 'Three equal prices share the second band. Each product keeps its own output row.'),
    example('Assign export positions', `SELECT product_id, row_number() OVER (ORDER BY unit_price DESC, product_id) AS position
` + shortlist + ` ORDER BY position;`, ['product_id','position'], [[2,1],[1,2],[35,3],[39,4]], 'The product ID resolves ties inside the window so each item receives a stable position.')),
  jsonb: fieldwork('Publish a typed stock document',
    'A supplier API receives Chai stock as a JSON document. Check both its displayed value and the JSON type a consumer must match.',
    'Two values can look identical in a UI after text extraction. Inspect jsonb_typeof before writing a containment filter.',
    example('Inspect the payload', `WITH feed AS (
  SELECT jsonb_build_object('stock', units_in_stock) AS payload FROM products WHERE product_id = 1
)
SELECT payload ->> 'stock' AS displayed, jsonb_typeof(payload -> 'stock') AS json_type FROM feed;`, ['displayed','json_type'], [['39','number']], 'The text extractor yields printable characters. The JSON value inside the document retains its numeric type.'),
    example('Match the JSON type', `WITH feed AS (
  SELECT jsonb_build_object('stock', units_in_stock) AS payload FROM products WHERE product_id = 1
)
SELECT payload @> '{"stock":39}' AS numeric_match,
       payload @> '{"stock":"39"}' AS string_match FROM feed;`, ['numeric_match','string_match'], [[true,false]], 'Containment checks the JSON value and type. The quoted string fails to match the stored number.')),
  'indexes-explain': fieldwork('Investigate a dispatch date lookup',
    'Dispatch repeatedly retrieves one day of orders. Compare the access path before and after giving the planner a date index on the same data.',
    'Find the predicate in the plan. A sequential scan may still be cheaper when many rows qualify. An estimated plan alone cannot establish elapsed time.',
    { title: 'Read the baseline plan', sql: `EXPLAIN (COSTS OFF)
SELECT order_id FROM orders WHERE order_date = DATE '1996-07-04';`, expected: { planRelation: 'orders' }, observation: 'Find how PostgreSQL reads orders and where it checks the date. EXPLAIN describes the plan without returning matching orders.' },
    { title: 'Offer a date index', sql: trial(`CREATE INDEX shipping_date_lookup ON orders (order_date);
ANALYZE orders;
EXPLAIN (COSTS OFF)
SELECT order_id FROM orders WHERE order_date = DATE '1996-07-04';`), expected: { planRelation: 'orders' }, observation: 'Look for the index name and an Index Cond if the planner chooses the index. PostgreSQL can choose a different path as statistics or selectivity change.' }),
  transactions: fieldwork('Rehearse a stock correction',
    'Receiving adds three units of Chai and then discovers an unrelated deduction was entered by mistake. Decide how much work to roll back.',
    'Identify the transaction boundary. Rolling back to a savepoint keeps earlier work pending until the outer transaction commits or rolls back.',
    example('Undo the whole receipt', `BEGIN;
UPDATE products SET units_in_stock = units_in_stock + 3 WHERE product_id = 1;
ROLLBACK;
` + stock, ['units_in_stock'], [[39]], 'After the full rollback a fresh read sees the original stock. The provisional three units never became durable.'),
    example('Undo only the deduction', trial(`UPDATE products SET units_in_stock = units_in_stock + 3 WHERE product_id = 1;
SAVEPOINT received;
UPDATE products SET units_in_stock = units_in_stock - 5 WHERE product_id = 1;
ROLLBACK TO SAVEPOINT received;
` + stock), ['units_in_stock'], [[42]], 'Inside the transaction the receipt survives the partial rollback. The final outer rollback resets the demonstration.')),

}
