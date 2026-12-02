export const northwindCases = [
  {
    id: 'catalog', title: 'Read a purchasing record', topics: ['relational-tables', 'create-table', 'select-columns'],
    task: 'Purchasing needs the value of all Chai currently on the shelf. Inspect the price and stock for product 1, then multiply them in a new column called stock_value.',
    sql: 'SELECT product_name, unit_price, units_in_stock\nFROM products WHERE product_id = 1;',
    solution: 'SELECT product_name, unit_price * units_in_stock AS stock_value\nFROM products WHERE product_id = 1;',
    columns: ['product_name', 'stock_value'], rows: [['Chai', '702.00']], explanation: 'Chai has 39 units at 18.00 each. Multiplying a numeric price by an integer produces an exact decimal valuation.',
  },
  {
    id: 'shipping', title: 'Audit a late shipment', topics: ['where', 'logic-ranges', 'null'],
    task: 'Dispatch needs the ID and days late for orders 10260 through 10266 that shipped after their required day. Subtracting two dates gives a whole number of days. A missing shipment date gives no evidence that it shipped late.',
    sql: 'SELECT order_id, required_date, shipped_date\nFROM orders WHERE order_id BETWEEN 10260 AND 10266\nORDER BY order_id;',
    solution: 'SELECT order_id, shipped_date - required_date AS days_late\nFROM orders WHERE order_id BETWEEN 10260 AND 10266\n  AND shipped_date > required_date\nORDER BY order_id;',
    columns: ['order_id', 'days_late'], rows: [[10264, 2]], explanation: 'Order 10264 was required on August 21 and shipped on August 23. A positive difference identifies the missed deadline.',
  },
  {
    id: 'invoice', title: 'Reconcile a discounted invoice', topics: ['aggregates', 'group-by', 'ctes'],
    task: 'Rebuild invoice 10250 from its three detail rows. Return the order ID and the net merchandise total rounded to two decimals. Apply each line’s discount to its quantity and recorded unit price. Freight is billed separately.',
    sql: 'SELECT product_id, unit_price, quantity, discount\nFROM order_details WHERE order_id = 10250 ORDER BY product_id;',
    solution: 'SELECT order_id,\n       round(sum(unit_price * quantity * (1 - discount)), 2) AS net_total\nFROM order_details WHERE order_id = 10250\nGROUP BY order_id;',
    columns: ['order_id', 'net_total'], rows: [[10250, '1552.60']], explanation: 'The three lines contribute 77.00, 1261.40 and 214.20. The 15% discount applies only to the last two. Adding one order-level freight charge to every line would count freight three times.',
  },
  {
    id: 'inactive', title: 'Find customers with no orders', topics: ['keys', 'inner-join', 'outer-joins', 'subqueries'],
    task: 'Sales wants the IDs of customers without a single order, sorted by ID. Use the starting query to inspect a few order counts. Then keep only customers whose count of matched order IDs is zero.',
    sql: 'SELECT c.customer_id, count(o.order_id) AS orders\nFROM customers c LEFT JOIN orders o USING (customer_id)\nGROUP BY c.customer_id ORDER BY c.customer_id LIMIT 10;',
    solution: 'SELECT c.customer_id\nFROM customers c LEFT JOIN orders o USING (customer_id)\nGROUP BY c.customer_id HAVING count(o.order_id) = 0\nORDER BY c.customer_id;',
    columns: ['customer_id'], rows: [['FISSA'], ['PARIS']], explanation: 'Both customers have a directory entry and lack a matching order. COUNT(*) would count the preserved customer row for each of them. NOT EXISTS is another way to answer the same question.',
  },
  {
    id: 'prices', title: 'Rank a buyer’s shortlist', topics: ['ordering-pagination', 'windows'],
    task: 'A buyer is comparing beverage prices. Return product name, price and dense price rank for the three most expensive distinct price levels in category 1. Keep every tie and use product ID to stabilize display order.',
    sql: 'SELECT product_name, unit_price FROM products\nWHERE category_id = 1 ORDER BY unit_price DESC, product_id;',
    solution: 'WITH ranked AS (\n  SELECT product_id, product_name, unit_price,\n         dense_rank() OVER (ORDER BY unit_price DESC) AS price_rank\n  FROM products WHERE category_id = 1\n) SELECT product_name, unit_price, price_rank FROM ranked\nWHERE price_rank <= 3 ORDER BY price_rank, product_id;',
    columns: ['product_name', 'unit_price', 'price_rank'], rows: [['Côte de Blaye', '263.50', 1], ['Ipoh Coffee', '46.00', 2], ['Chang', '19.00', 3]], explanation: 'The ranking compares prices within Beverages. ID breaks ties only when displaying the ranked products. On a future price tie, both products at the cutoff would still qualify.',
  },
]
