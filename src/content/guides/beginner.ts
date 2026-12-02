import { checkpoint, model, rejected, sample } from './author'
import type { TeachingGuide } from '../types'

export const guides = {
  'relational-tables': {
    opening: 'The warehouse counts twelve Desk Lamps. The catalog returns one row. What exactly did each count measure?',
    figure: { image: 'categories', width: 1029, height: 705, alt: 'The schema explorer lists id and name as required columns. In the category rows, ID 2 has the name Furniture.', caption: 'In the schema explorer, read the column definitions above the preview and the stored values below. Follow category 2 from Office Chair to Furniture.' },
    sections: [
      [
        'What does one row stand for?',
        'A relational database organizes facts in named tables. In the shop’s products table, look up Desk Lamp and you find one record with 12 in its `stock` column. That record describes a catalog item. A warehouse that tracks each physical lamp individually would need a different kind of record. The phrase “one row per product” defines the table’s grain.',
        'A column describes the same kind of fact for every row. The key identifies which record owns those facts. Before writing a query, finish the sentence “Each row in my answer will represent one …”. That sentence will guide your choice of table and, later, every join and sum.',
      ],
      [
        'Separate facts that change independently',
        'The Office Chair belongs to Furniture. Its product row holds a category ID, and the category table holds the name attached to that ID. The shop can rename Furniture once while every product keeps its category assignment.',
        'Open the schema explorer below. Its column definitions describe what every category row can contain. Its table preview shows which categories actually exist today. An empty table would still have those definitions.',
      ],
      [
        'Find the table your session is reading',
        'A PostgreSQL client connects to a database. Inside it, schemas give related objects names that can coexist. Two schemas can each contain a table called products. In the course fixture the table is `public.products`. When you write an unqualified name such as `products`, PostgreSQL uses the session’s search path to resolve it.',
        'Try `SELECT current_database(), current_schema()` in the example editor. Those functions identify the database and current schema for this connection. Then read `SELECT id, name FROM public.products ORDER BY id`. Qualifying the table makes the intended source explicit in a migration or report.',
      ],
    ],
    model: model('Follow a product to its category', 'Choose a product. Follow its category ID to the category table, then trace that ID back to all the products that share it.', [
      sample(
        'Product record',
        'SELECT id, name, category_id FROM products WHERE id = 3;',
        ['id', 'name', 'category_id'],
        [[3, 'Office Chair', 2]],
        '3 identifies this product. The 2 in category_id identifies a record in a different table.',
      ),
      sample(
        'Category record',
        'SELECT id, name FROM categories WHERE id = 2;',
        ['id', 'name'],
        [[2, 'Furniture']],
        'The category row owns the label Furniture. Its ID gives the chair a stable reference even if that label changes.',
      ),
      sample(
        'Related products',
        'SELECT id, name FROM products WHERE category_id = 2 ORDER BY id;',
        ['id', 'name'],
        [[2, 'Standing Desk'], [3, 'Office Chair']],
        'Following the reference back finds two products. A single category row can describe many catalog entries.',
      ),
    ], {
      sequence: true,
      parameter: { label: 'Catalog product', initial: 'Office Chair', alternatives: [
        { value: 'USB Hub', cases: [
          sample(
            'Product record',
            'SELECT id, name, category_id FROM products WHERE id = 4;',
            ['id', 'name', 'category_id'],
            [[4, 'USB Hub', 1]],
            'The USB Hub points to category 1. Its own product ID is 4.',
          ),
          sample(
            'Category record',
            'SELECT id, name FROM categories WHERE id = 1;',
            ['id', 'name'],
            [[1, 'Accessories']],
            'Following ID 1 resolves to Accessories. Product and category IDs are interpreted within their own tables.',
          ),
          sample(
            'Related products',
            'SELECT id, name FROM products WHERE category_id = 1 ORDER BY id;',
            ['id', 'name'],
            [[1, 'Desk Lamp'], [4, 'USB Hub'], [6, 'Cable Kit']],
            'Three distinct products refer to this category. One shared ID is enough to retrieve the entire group.',
          ),
        ] },
      ] },
    }),
    check: checkpoint('The shop receives another Office Chair of the same model. Which change preserves the grain of this catalog?', 1, [
      ['Add a second Office Chair product row', 'That would give two catalog identities to one model and make a product count misleading.'],
      ['Increase stock on product 3 by one', 'The product identity stays the same. The delivery changes the number of units held for that product.'],
    ]),
    prediction: { question: 'There are twelve Desk Lamps on the shelf. How many rows should this lookup return, and where will you see the twelve?', sql: 'SELECT name, stock\nFROM products\nWHERE id = 1;', columns: ['name', 'stock'], rows: [['Desk Lamp', 12]], explanation: 'The ID identifies one catalog entry. Its stock cell records the number of units. Try selecting price alongside stock to read another fact about the same product.' },
  },
  'postgresql-syntax': {
    opening: 'A price-label query runs successfully, but the export has one column where you expected two. Learn to read the statement the way PostgreSQL parses it.',
    sections: [
      [
        'An expression produces a value for each input row',
        'Read `SELECT price * 2 AS pair_price FROM products` in three parts. `FROM` supplies product rows. For each row the expression reads its price and multiplies by two. `AS` gives the resulting column a heading. PostgreSQL can also evaluate a SELECT of constants once without a table.',
        'Before debugging a long statement, predict its shape. How many expressions did you list? Where do their inputs come from? A query can run successfully and still return the wrong shape because a word was parsed as a label.',
      ],
      [
        'Quotes tell PostgreSQL how to interpret a token',
        'In a SELECT list, `name` asks for the value of a column. Single quotes supply literal text. Double quotes preserve an exact identifier, useful for an output heading containing a space. Use two adjacent apostrophes inside a quoted string to represent one apostrophe in the value.',
        'When a parser error points at FROM, inspect the preceding expression. A comma promises another expression, so a trailing comma can make an otherwise valid FROM clause the first place the parser gets stuck.',
      ],
    ],
    model: model('Three readings of the word name', 'Keep product 1 fixed and change how the SELECT list spells its request.', [
      sample(
        'Read a column',
        'SELECT name FROM products WHERE id = 1;',
        ['name'],
        [['Desk Lamp']],
        'The identifier resolves against the product row and yields its stored value.',
      ),
      sample(
        'Supply a literal',
        "SELECT 'name' AS label FROM products WHERE id = 1;",
        ['label'],
        [['name']],
        'The output now contains the four characters in the SQL statement. Changing the product would still produce the same characters.',
      ),
      sample(
        'Rename the output',
        'SELECT name AS "Shelf label" FROM products WHERE id = 1;',
        ['Shelf label'],
        [['Desk Lamp']],
        'The expression still reads the product name. The quoted identifier changes the heading the client receives.',
      ),
    ]),
    check: checkpoint('Why can SELECT name price FROM products succeed yet return only one column?', 0, [
      ['PostgreSQL can read price as an alias for name', 'An alias can omit AS. A comma between the identifiers would request two separate expressions.'],
      ['PostgreSQL hides columns with duplicate values', 'Repeated values remain in the result. Look at the separator between the two identifiers.'],
    ]),
    prediction: { question: 'A carton holds 12 units. How do the parentheses change the number of units on the packing slip?', sql: 'SELECT 2 + 3 * 12 AS loose_and_packed,\n       (2 + 3) * 12 AS all_packed;', columns: ['loose_and_packed', 'all_packed'], rows: [[38,60]], explanation: 'In the first expression, three cartons contribute 36 and two loose items bring the total to 38. In the second, all five groups are cartons. Parentheses encode a different description of the shipment.' },
  },
  'create-table': {
    opening: 'A library card reads 007, a loan is due on leap day, and a fee is 2.50. Which facts must survive the trip from a paper form into a table?',
    sections: [
      [
        'A type defines what a value can mean',
        'A library card printed with 007 and a stack of seven books can look alike on a form. A card code must round-trip with its leading zeros. A stack must support addition. Storing both as integers would lose information the library needs. Choose types by listing the comparisons, calculations and distinctions each fact must support.',
        'The same reasoning guides fees and due dates. Exact decimal amounts belong in `numeric`. A precision and scale such as `numeric(6,2)` set the maximum total digits and the decimal places, with rounding on assignment. Use `date` for a lending day and `timestamptz` for an event at a particular instant.',
      ],
      [
        'A table definition is a contract for later writes',
        '`CREATE TABLE` gives each column a name and a type. The table starts empty. Each INSERT must supply values PostgreSQL can assign to those types. A valid date column rules out impossible calendar dates, while a separate business rule would be needed to rule out a due date in the past.',
        'Use a cast to test a proposed representation before creating the table. Try a boundary such as leap day, a code with leading zeros, or a fee with an extra fractional digit. A successful conversion can still discard a distinction you needed.',
      ],
    ],
    model: model('Choose a representation for 007', 'Watch what survives when the same three input characters enter different typed columns.', [
      sample(
        'Card code',
        "SELECT '007'::text AS card_code, length('007') AS characters;",
        ['card_code', 'characters'],
        [['007', 3]],
        'Text preserves the printed code. The leading zeros remain available to the scanner.',
      ),
      sample(
        'Copy count',
        "SELECT '007'::integer AS copies, '007'::integer + 1 AS after_delivery;",
        ['copies', 'after_delivery'],
        [[7, 8]],
        'An integer supports quantity arithmetic. Its stored value carries no record of the original padding.',
      ),
      rejected(
        'Invalid count',
        "SELECT '7A'::integer AS copies;",
        '22P02',
        'The input cannot be converted to an integer.',
        'A letter may be meaningful inside a card code. Assignment to an integer rejects it before it can become a count.',
      ),
    ]),
    check: checkpoint('A branch code consists of digits today, must retain its width, and may contain a letter next year. Which type fits the requirement?', 1, [
      ['integer, with padding added by the report', 'That assumes a numeric value and a known display width. It also rules out the planned letter.'],
      ['text, with a separate validation rule if needed', 'The code is an identifier. Text preserves its spelling, while a constraint can express whichever formats the library accepts.'],
    ]),
    prediction: { question: 'Which part of a card number disappears when it becomes an integer? What day follows February 28 in this leap year?', sql: "SELECT '007'::text AS card_code,\n       '007'::integer AS copies,\n       (DATE '2024-02-28' + 1)::text AS next_day;", columns: ['card_code','copies','next_day'], rows: [['007',7,'2024-02-29']], explanation: 'The text column retains all three characters. The integer carries the quantity seven. The date expression crosses into leap day, and the final cast displays the calculated date as text.' },
  },
  'select-columns': {
    opening: 'Two entries in a customer export say Amira. Before removing either one, find out what the export stopped showing.',
    sections: [
      [
        'The SELECT list defines a result schema',
        'An export contract specifies the headings, their order and the meaning of each field. In a simple row-by-row query, each expression in the SELECT list contributes one column in that order. PostgreSQL evaluates the expressions for each input row. Returning fewer fields can make different records look identical while both records still exist in the output.',
        'Projection is the name for this change in shape. It can expose a stored value, calculate a new one, or emit the same value twice under different names. None of these choices updates the source table.',
      ],
      [
        'Keep an identifier while you validate',
        'Support has two customers named Amira. Keep the customer ID on screen while checking a directory. Once you understand why both entries exist, you can decide whether the consumer needs the ID in the final export.',
        'Selecting columns explicitly also makes the output stable when a table gains a column. `SELECT *` is useful during discovery. A scheduled export whose fields are read by position needs an explicit list.',
      ],
    ],
    model: model('Design the support directory', 'The input is always customers 1 and 6. Change only the output list.', [
      sample(
        'Identity',
        'SELECT id, name FROM customers WHERE id IN (1, 6) ORDER BY id;',
        ['id', 'name'],
        [[1, 'Amira'], [6, 'Amira']],
        'Two customer identities share a name. The ID gives support a reliable way to distinguish their records.',
      ),
      sample(
        'Name only',
        'SELECT name FROM customers WHERE id IN (1, 6) ORDER BY id;',
        ['name'],
        [['Amira'], ['Amira']],
        'There are still two rows. Removing the ID from the output removes evidence of the difference.',
      ),
      sample(
        'Mailing fields',
        'SELECT city, name FROM customers WHERE id IN (1, 6) ORDER BY id;',
        ['city', 'name'],
        [['Budapest', 'Amira'], ['Paris', 'Amira']],
        'Putting city first changes the file layout. The two original customer records still supply its rows.',
      ),
    ]),
    check: checkpoint('A query selecting city returns Paris twice. What can you safely conclude?', 0, [
      ['At least two input rows produced Paris', 'Projection preserves both rows in this simple query. You need more fields to identify what differs between them.'],
      ['The customer table contains a duplicate customer', 'Two different customers can live in the same city. The displayed fields are insufficient to diagnose duplicate records.'],
    ]),
    prediction: { question: 'For product 6, will the name still appear alongside a missing stock count? Which column comes first?', sql: 'SELECT stock, name\nFROM products\nWHERE id = 6;', columns: ['stock','name'], rows: [[null,'Cable Kit']], explanation: 'Projection keeps the record. The SELECT list puts the missing stock value first, then the product name. Swap the expressions and observe which part of the result changes.' },
  },
  'aliases-distinct': {
    opening: 'Dispatch needs a menu of cities. Support needs a list of customers. Starting with the same rows, when is it correct to discard a duplicate?',
    sections: [
      [
        'DISTINCT compares the entire output tuple',
        'A route menu needs one entry per destination. A mailing file needs one entry per customer. Both can read the same customers table, yet duplicates have a different meaning in each result. First specify the columns that define equality for this particular question.',
        'Logically, PostgreSQL evaluates the SELECT expressions and then eliminates repeated combinations when you request `DISTINCT`. An alias changes a column heading. Adding a column changes the combination being compared. Two missing values in the same position can collapse into a single distinct result.',
      ],
      [
        'Decide what evidence you can discard',
        'A city list intentionally drops the information that several customers live there. A count of customers needs that multiplicity. Applying DISTINCT to fix surprising report totals can hide a join problem, particularly when the discarded rows represent separate purchases of the same amount.',
        'To investigate, add the source identifiers and inspect the records that appeared identical. Then decide whether a distinct list, a count by group, or a correction to the matching rule answers the question.',
      ],
    ],
    model: model('Build a destination menu', 'Customers 1 and 4 share a city. Change the output key and see when their rows become distinguishable.', [
      sample(
        'All destinations',
        'SELECT city AS destination FROM customers WHERE id IN (1, 4);',
        ['destination'],
        [['Budapest'], ['Budapest']],
        'The alias names the field. Each customer still contributes one destination.',
      ),
      sample(
        'Distinct cities',
        'SELECT DISTINCT city AS destination FROM customers WHERE id IN (1, 4);',
        ['destination'],
        [['Budapest']],
        'Both output values are equal, so one menu entry represents the city.',
      ),
      sample(
        'Distinct pairs',
        'SELECT DISTINCT city AS destination, id FROM customers WHERE id IN (1, 4) ORDER BY id;',
        ['destination', 'id'],
        [['Budapest', 1], ['Budapest', 4]],
        'The pairs differ in their second field. Each one survives duplicate elimination.',
      ),
    ]),
    check: checkpoint('Two different orders contain the same product and quantity. Should an audit keep both identical-looking lines?', 1, [
      ['Collapse them with DISTINCT', 'That would erase evidence of a second purchase. Identical displayed values can belong to different events.'],
      ['Keep both lines and include the order identity', 'The audit tracks purchases. Order identity makes the two events visible and preserves their contribution to totals.'],
    ]),
    prediction: { question: 'Customers 1 and 4 both live in Budapest. How many destination labels survive?', sql: 'SELECT DISTINCT city AS destination\nFROM customers\nWHERE id IN (1, 4);', columns: ['destination'], rows: [['Budapest']], explanation: 'Both selected rows produce exactly the same one-column result. Add id after destination and run again. The additional column makes two distinct pairs.' },
  },
  'ordering-pagination': {
    opening: 'A buyer sees the same product on two pages of a price list. Reconstruct the ordering at the page boundary.',
    sections: [
      [
        'A page is a slice of a specified order',
        '“The second page” only has meaning once the report defines which row precedes which. An ORDER BY list compares the first key, then uses the next key whenever values tie. A unique final key gives every row a definite position for a fixed dataset. LIMIT and OFFSET can then describe a slice.',
        'Ties become visible at page boundaries. If two products share a price and only one fits at the end of a page, PostgreSQL is free to choose either until the query supplies a tie-breaker. An apparent ordering seen during testing is a weak basis for an export contract.',
      ],
      [
        'Decide what the page number promises over time',
        'A unique sort order settles ties within a result. The next request can still see a changed catalog. If a more expensive product arrives between page requests, the old second item moves to third, and OFFSET can show the buyer an item twice.',
        'For a continuing feed, an application can keep the last price and ID as a cursor and ask for rows after that pair in the same sort order. For an exact historical export, the application also needs a consistent view of which data belongs in the run.',
      ],
    ],
    model: model('Put a price tie on the page boundary', 'Office Chair and Monitor both cost 175. Compare the page slices for a two-item page.', [
      sample(
        'Sorted prefix',
        'SELECT id, name FROM products ORDER BY price DESC, id ASC LIMIT 3;',
        ['id', 'name'],
        [[2, 'Standing Desk'], [3, 'Office Chair'], [5, 'Monitor']],
        'Price puts the desk first. The smaller ID places Office Chair ahead of Monitor.',
      ),
      sample(
        'Second page',
        'SELECT id, name FROM products ORDER BY price DESC, id ASC LIMIT 2 OFFSET 2;',
        ['id', 'name'],
        [[5, 'Monitor'], [8, 'Display Arm']],
        'Skipping two rows leaves Monitor at the top of the next page. OFFSET counts positions in the sorted result.',
      ),
      sample(
        'Reverse the tie-break',
        'SELECT id, name FROM products ORDER BY price DESC, id DESC LIMIT 2 OFFSET 2;',
        ['id', 'name'],
        [[3, 'Office Chair'], [8, 'Display Arm']],
        'The set of prices is identical. Reversing the rule within the tie moves Office Chair across the boundary.',
      ),
    ]),
    check: checkpoint('A dashboard sorts only by purchase date. Which addition gives repeatable pages when several purchases share a date?', 0, [
      ['Include a unique purchase ID in ORDER BY', 'The pair of date and ID identifies a definite position for each purchase in an unchanged dataset.'],
      ['Increase the page size', 'A larger page just moves the boundary. It still leaves the relative order of equal dates unspecified.'],
    ]),
    prediction: { question: 'The two most expensive rows occupy page one. Which of the tied products starts page two?', sql: 'SELECT id, name\nFROM products\nORDER BY price DESC, id ASC\nLIMIT 1 OFFSET 2;', columns: ['id','name'], rows: [[5,'Monitor']], explanation: 'The sorted prefix is Standing Desk (2), Office Chair (3), Monitor (5). Skipping two lands on Monitor. Reverse only the ID sort direction and see which tied item crosses the boundary.' },
  },
  where: {
    opening: 'Two buyers disagree about whether a product priced at exactly 100 belongs in a report. Turn their wording into a condition you can test.',
    sections: [
      [
        'A predicate makes a decision for every candidate row',
        'A buyer asks for products over 100. Translate that request into a question whose answer you can evaluate for one product. For a price of 175 the answer is true. For a price of precisely 100, the word “over” makes the answer false. WHERE retains a row only when the answer is true.',
        'You can move the comparison into the SELECT list during development. Seeing each price next to its Boolean result often diagnoses the mistake faster than examining a list of survivors. A missing operand may yield unknown, which also fails the WHERE test.',
      ],
      [
        'Use the boundary as a test case',
        'Ask the buyer to classify an example just below the cutoff, one exactly on it and one above. A disagreement on the middle example is a specification question. Changing a comparison operator only makes sense after that question has an answer.',
        'Place the comparison on the underlying numeric value when building the report. Rounding a price for display before comparing it introduces a different boundary and can move a product into another group.',
      ],
    ],
    model: model('Audit a purchasing threshold', 'The same two catalog items go through three versions of the report.', [
      sample(
        'Inspect the inputs',
        'SELECT name, price FROM products WHERE id IN (5, 8) ORDER BY id;',
        ['name', 'price'],
        [['Monitor', '175.00'], ['Display Arm', '100.00']],
        'Display Arm sits exactly on the cutoff. It distinguishes two plausible interpretations of the request.',
      ),
      sample(
        'Over 100',
        'SELECT name FROM products WHERE id IN (5, 8) AND price > 100 ORDER BY id;',
        ['name'],
        [['Monitor']],
        'Only Monitor satisfies the strict inequality.',
      ),
      sample(
        'At least 100',
        'SELECT name FROM products WHERE id IN (5, 8) AND price >= 100 ORDER BY id;',
        ['name'],
        [['Monitor'], ['Display Arm']],
        'Including equality admits the boundary item. No product price changed.',
      ),
    ]),
    check: checkpoint('A requirement says “no more than 12 units.” Which stock count exposes an accidental use of < 12?', 1, [
      ['11 units', 'Both < 12 and <= 12 include eleven. This test cannot distinguish them.'],
      ['12 units', 'Exactly twelve satisfies the requirement and fails the strict comparison. It is the decisive boundary case.'],
    ]),
    prediction: { question: 'Display Arm costs exactly 100. Which of these two buyer reports would include it?', sql: 'SELECT name, price > 100 AS over_budget,\n       price >= 100 AS at_least_100\nFROM products WHERE id = 8;', columns: ['name','over_budget','at_least_100'], rows: [['Display Arm',false,true]], explanation: 'A price equal to the boundary fails the strict test and passes the inclusive one. Move either expression into WHERE and the difference becomes a missing or retained row.' },
  },
  'logic-ranges': {
    opening: 'A March 1 report quietly includes paid orders from March 2. Trace which part of its status condition escaped the date restriction.',
    sections: [
      [
        'Parentheses determine which conditions travel together',
        'Operations wants March 1 orders whose status is either paid or draft. The date applies to the whole set of allowed statuses. In Boolean terms, membership in that set is one test and being on March 1 is another. Separating the two tests makes it easier to spot a date restriction that accidentally applies to only one status.',
        '`AND` binds more tightly than `OR`. Read an unparenthesized expression by drawing its implied parentheses. `IN` is often a clearer way to write several equality alternatives against the same column.',
      ],
      [
        'Give adjacent reporting intervals a clean boundary',
        '`BETWEEN` includes both endpoints. That is convenient for a span of whole calendar dates. For timestamps, a midnight upper endpoint can omit the rest of the last day. A half-open interval includes its starting instant and excludes the next interval’s start.',
        'When testing a compound rule, include a row that fails only the status test and another that fails only the time test. A fixture containing exclusively eligible orders cannot expose a missing condition.',
      ],
    ],
    model: model('Find a leaking OR condition', 'Follow order 103, a paid order from March 2, through the March 1 report.', [
      sample(
        'Ungrouped OR',
        "SELECT\n  id\nFROM\n  orders\nWHERE\n  status = 'paid'\n  OR status = 'draft'\n  AND placed_on = DATE '2025-03-01'\nORDER BY\n  id;",
        ['id'],
        [[101], [102], [103], [104], [106], [107], [108]],
        'Every paid order passes the first alternative. The date currently restricts only drafts.',
      ),
      sample(
        'Group the statuses',
        "SELECT\n  id\nFROM\n  orders\nWHERE\n  (\n    status = 'paid'\n    OR status = 'draft'\n  )\n  AND placed_on = DATE '2025-03-01'\nORDER BY\n  id;",
        ['id'],
        [[101], [102], [104]],
        'Now both statuses are subject to the date. Order 103 drops out.',
      ),
      sample(
        'Use membership',
        "SELECT\n  id\nFROM\n  orders\nWHERE\n  status IN ('paid', 'draft')\n  AND placed_on = DATE '2025-03-01'\nORDER BY\n  id;",
        ['id'],
        [[101], [102], [104]],
        'IN expresses the status set directly and produces the same three IDs.',
      ),
    ]),
    check: checkpoint('A daily timestamp report will run for March 1 and then March 2. Which interval assigns midnight on March 2 exactly once?', 0, [
      ['Include each day’s start and exclude the next day’s start', 'Midnight belongs to March 2. The March 1 query ends immediately before that boundary.'],
      ['Use BETWEEN each day’s start and the next day’s start', 'Both endpoints are included. Midnight on March 2 would satisfy both daily intervals.'],
    ]),
    prediction: { question: 'On March 2, the shop has a cancelled order and two paid orders. Which IDs survive both tests?', sql: "SELECT id FROM orders\nWHERE status IN ('paid', 'draft')\n  AND placed_on BETWEEN DATE '2025-03-02' AND DATE '2025-03-02'\nORDER BY id;", columns: ['id'], rows: [[103],[106]], explanation: 'A range with equal endpoints includes that exact day. Orders 103 and 106 are paid. Order 105 meets the date test but its cancelled status excludes it.' },
  },
  'like-ilike': {
    opening: 'A search for desk finds Desk Lamp and misses Standing Desk. What did the pattern actually promise to match?',
    sections: [
      [
        'A pattern describes an entire candidate string',
        'For a product name to match LIKE, the pattern must account for every character. Ordinary letters consume themselves. An underscore consumes exactly one character. A percent sign consumes any number, including zero. Read the pattern from the first letter of the name to the last and ask what consumes each part.',
        'ILIKE uses case-insensitive matching according to the active locale. Changing case sensitivity and adding wildcards solve separate problems. One determines which letters compare as equal. The other determines where the literal part may occur.',
      ],
      [
        'Write the search promise before building the pattern',
        'An autocomplete box promising names beginning with desk can use a trailing wildcard. A catalog search promising the word anywhere also needs a leading wildcard. A catalog code containing an actual underscore or percent sign needs escaping if the user intends that character literally.',
        'Test at least one name with the term at the beginning and one with it at the end. Then try a longer name that merely contains the letters. A substring search alone cannot enforce a word boundary.',
      ],
    ],
    model: model('Move the wildcard around desk', 'The search term stays lowercase. Look for which ends of the name each pattern permits.', [
      sample(
        'Prefix',
        "SELECT name FROM products WHERE name ILIKE 'desk%' ORDER BY id;",
        ['name'],
        [['Desk Lamp']],
        'The first four characters must spell desk. The wildcard absorbs the remaining space and Lamp.',
      ),
      sample(
        'Suffix',
        "SELECT name FROM products WHERE name ILIKE '%desk' ORDER BY id;",
        ['name'],
        [['Standing Desk']],
        'The wildcard absorbs Standing and its following space. The name must finish with desk.',
      ),
      sample(
        'Anywhere',
        "SELECT name FROM products WHERE name ILIKE '%desk%' ORDER BY id;",
        ['name'],
        [['Desk Lamp'], ['Standing Desk']],
        'Each side may consume an empty string. A prefix and a suffix match therefore both qualify.',
      ),
    ]),
    check: checkpoint('The search pattern is p_d. Why can it match pad but leave padded out?', 1, [
      ['The underscore can consume any number of letters', 'That is the behavior of percent. An underscore has a fixed width.'],
      ['The underscore consumes one character and the final d must end the string', 'All three characters in pad are accounted for. The longer name has characters left over.'],
    ]),
    prediction: { question: 'Both names contain Desk. Which one passes a case-insensitive prefix search?', sql: "SELECT name, name ILIKE 'desk%' AS starts_here\nFROM products WHERE id IN (1, 2)\nORDER BY id;", columns: ['name','starts_here'], rows: [['Desk Lamp',true],['Standing Desk',false]], explanation: 'The lowercase search can match the capital D. Prefix matching still requires the first letters of the name to spell desk. Add a leading percent sign to keep both products.' },
  },
  null: {
    opening: 'One bin is empty. Another has never been counted. A warehouse report needs to tell those situations apart.',
    sections: [
      [
        'Missing information changes what you can conclude',
        'An inventory report has three potential answers to “Is this bin empty?” A count of zero proves yes. A count of twelve proves no. An unrecorded count provides no answer. SQL represents the missing measurement with NULL, and a comparison against it generally produces the third truth value, unknown.',
        'WHERE retains true. Both false and unknown are omitted. Consequently, `stock = 0` and `stock <> 0` can both leave the same product off their lists. `IS NULL` asks a different, fully answerable question about whether a value was recorded.',
      ],
      [
        'Choose when to turn uncertainty into a value',
        '`COALESCE` takes the first non-NULL argument. In a shipping label, replacing a missing city with the word Unknown helps a reader. In an inventory calculation, replacing a missing count with zero asserts the bin is empty. That decision changes averages and can trigger a reorder.',
        'Carry the original value far enough through a report that people can audit the substitution. A count of known measurements next to an average tells the reader how much evidence supports it.',
      ],
    ],
    model: model('Route two bins through the stock report', 'USB Hub has zero units. Cable Kit has no recorded count. Change the question asked of each bin.', [
      sample(
        'Is it empty?',
        'SELECT name, stock = 0 AS answer FROM products WHERE id IN (4, 6) ORDER BY id;',
        ['name', 'answer'],
        [['USB Hub', true], ['Cable Kit', null]],
        'Only the counted bin can answer this comparison.',
      ),
      sample(
        'Is it nonempty?',
        'SELECT name, stock <> 0 AS answer FROM products WHERE id IN (4, 6) ORDER BY id;',
        ['name', 'answer'],
        [['USB Hub', false], ['Cable Kit', null]],
        'Reversing the comparison flips the known answer. Cable Kit still lacks a measurement.',
      ),
      sample(
        'Does it need counting?',
        'SELECT name, stock IS NULL AS answer FROM products WHERE id IN (4, 6) ORDER BY id;',
        ['name', 'answer'],
        [['USB Hub', false], ['Cable Kit', true]],
        'IS NULL gives a definite answer for each row. Cable Kit belongs in the counting queue.',
      ),
    ]),
    check: checkpoint('A manager divides products into empty and nonempty using two comparisons. Their totals fall short of the catalog count. Where should you look first?', 0, [
      ['Products whose stock count is NULL', 'Both comparisons yield unknown for those products. Give uncounted bins their own category.'],
      ['Products with exactly one unit', 'One is a known nonzero count. Those products satisfy the nonempty comparison.'],
    ]),
    prediction: { question: 'How many products look empty in the display column? For how many does the database actually know stock is zero?', sql: 'SELECT name, stock = 0 AS known_empty,\n       COALESCE(stock, 0) AS displayed_stock\nFROM products WHERE id IN (4, 6) ORDER BY id;', columns: ['name','known_empty','displayed_stock'], rows: [['USB Hub',true,0],['Cable Kit',null,0]], explanation: 'Both display as zero, but only USB Hub has a true comparison. Keep the unknown result visible when someone must distinguish a stockout from a missing inventory count.' },
  },
} satisfies Record<string, TeachingGuide>
