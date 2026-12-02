import type { ProblemId } from './leetcode'
import type { DatasetId } from './types'

export type ProblemUse = 'Practice' | 'Stretch' | 'Schema warm-up' | 'Related skill'

export interface Assignment { id: ProblemId; use: ProblemUse; focus: string }
function assign(id: ProblemId, focus: string, use: ProblemUse = 'Practice'): Assignment {
  return { id, focus, use }
}
export interface LocalBrief { dataset: DatasetId; title: string; starter: string }
export interface LessonPractice { homework: string; problems: Assignment[]; local?: LocalBrief }

export const practiceByLesson: Readonly<Record<string, LessonPractice>> = {
  'relational-tables': {
    problems: [assign(1757, 'Read the Products schema. Identify the fact represented by one row and the column that identifies it. Return to submit the query after the logic lesson.', 'Schema warm-up')],
    homework: 'Sketch two products with identical flags and different IDs. Explain why counting distinct flag combinations would give the wrong catalog size.',
  },
  'postgresql-syntax': {
    problems: [assign(1667, 'Use a text expression to transform each name and give its output the required column name.', 'Practice')],
    local: { dataset: 'shop', title: 'Read a value, a literal, and an alias', starter: 'SELECT name FROM products WHERE id = 1;' },
    homework: 'Return the product name, the literal word name, and the price multiplied by two. Give each column a meaningful alias. Which heading could change without changing the value beneath it?',
  },
  'create-table': {
    problems: [assign(1757, 'Read the product schema and identify which values are identifiers and which are flags. Practice defining their PostgreSQL types in the local exercise.', 'Schema warm-up')],
    local: { dataset: 'library', title: 'Design a library card table', starter: "SELECT '007'::text AS card_code, DATE '2024-02-29' AS due_on, 2.50::numeric(6,2) AS fee;" },
    homework: 'Create a table that preserves card code 007, a due date of February 29, 2024, and a fee of 2.50. Insert those values and verify that the code retains its zeros and the date supports adding a day.',
  },
  'select-columns': {
    problems: [assign(595, 'Identify the three requested output fields and write the SELECT list. Complete the full query after WHERE and OR in Filtering.', 'Schema warm-up')],
    homework: 'Compare your three-column output with SELECT *. Name an extra field the consumer would receive and explain what adding a new source column would do to each export.',
  },
  'aliases-distinct': {
    problems: [assign(1148, 'Start with the rows where author_id equals viewer_id. Choose the identity to deduplicate and give it the requested output name. After the ordering lesson, sort the final list.')],
    homework: 'Imagine the same author views two of their own articles. Predict what adding article_id to the distinct output would do to the number of rows.',
  },
  'ordering-pagination': {
    problems: [assign(620, 'Sort the movie list by rating first. After the filtering chapter, add the odd-ID and description conditions and submit the full report.'), assign(176, 'Find the second distinct pay level. Account for ties and for a workforce with just one pay level. Revisit after scalar subqueries for the missing-result case.', 'Stretch')],
    homework: 'Design a three-salary example where skipping the first employee produces a different answer from skipping the first pay level. Predict both results.',
  },
  where: {
    problems: [assign(1683, 'Use a character-count expression as the input to a comparison. Test the exact length boundary.')],
    homework: 'Construct one example exactly at the character limit and one just beyond it. Explain which comparison makes the two outcomes differ.',
  },
  'logic-ranges': {
    problems: [assign(1757, 'Turn two independent flags into one eligibility test. Check all four pairs of flag values.'), assign(595, 'Return to the countries schema from SELECT and columns. Decide whether meeting either threshold or both thresholds qualifies a country.'), assign(610, 'Combine the three necessary side-length comparisons into a single decision. Use the CASE lesson when you are ready to label the outcome.', 'Stretch')],
    homework: 'Write a four-row truth table for the two product flags. Mark which extra product types would slip through if AND became OR.',
  },
  'like-ilike': {
    problems: [assign(1527, 'Match a code prefix at the beginning of a token in a space-separated field. Distinguish a token boundary from a substring inside a longer code.')],
    homework: 'Test a matching code first and later in the list, then put the same characters inside an unrelated code. Explain which pattern accepts each case.',
  },
  null: {
    problems: [assign(584, 'Account separately for a known referee and a missing referee when testing eligibility.')],
    homework: 'Predict the truth value of your comparison for referee IDs 2, 3 and NULL. Explain why the missing-referee customer needs deliberate handling.',
  },
  aggregates: {
    problems: [assign(511, 'Identify the earliest observation for one player with MIN, then use the next lesson’s GROUP BY to apply that calculation to every player.'), assign(619, 'After GROUP BY and HAVING, find a maximum among qualifying values. Test the result when the qualifying set is empty.', 'Stretch')],
    homework: 'Give one player two login dates and another just one. Work out each minimum by hand. What would a single minimum over all activity tell you instead?',
  },
  'group-by': {
    problems: [assign(1729, 'Name the output grain before counting relationships. Verify which side of a follower pair identifies the group.'), assign(1741, 'Convert visits to durations and roll them up at the employee-and-day grain.', 'Stretch')],
    homework: 'Start an employee with two visits on one day and one on the next. Predict how many groups remain if you remove the date from the grouping key.',
  },
  having: {
    problems: [assign(182, 'Group the records by email and find groups whose size reveals a repeated address.'), assign(596, 'Apply an inclusive enrollment threshold to each completed class group.', 'Stretch')],
    homework: 'Create groups just below, at and above the class threshold. Explain why a single student row cannot tell you whether its class qualifies.',
  },
  'case-aggregation': {
    problems: [assign(1211, 'Compute an overall measure and a conditional percentage from the same group. Check both denominators.'), assign(1193, 'Build total and approved-only metrics side by side. The month grouping adds a date-formatting step.', 'Stretch')],
    homework: 'Use a group containing one poor rating and one good rating. Predict how filtering poor ratings in WHERE would change the percentage denominator.',
  },
  keys: {
    problems: [assign(1378, 'Trace which employee identifier connects the two tables. Predict the output for a missing mapping, then finish the query after Outer joins.', 'Schema warm-up')],
    homework: 'Draw the link between an employee and their mapped identity. Identify the value that still exists when the mapping row is absent.',
  },
  'inner-join': {
    problems: [assign(1068, 'Attach a product label to each sale using the product reference. Check the grain of the joined result before choosing output columns.')],
    homework: 'Invent two sales of the same product in different years. How many rows should the join return? Explain why the product name can legitimately repeat.',
  },
  'outer-joins': {
    problems: [assign(175, 'Choose the population that must survive a missing match and inspect the fields supplied for an unmatched person.'), assign(1378, 'Return to the employee identity mapping from Keys and relationships. Preserve employees who have no mapped identity.'), assign(577, 'Test how a bonus filter behaves for a low bonus, a high bonus, and a missing bonus row.', 'Stretch')],
    homework: 'Draw one person with an address and one without. Trace both people through INNER JOIN and LEFT JOIN. Identify the exact row that changes the report’s meaning.',
  },
  'multiple-self-joins': {
    problems: [assign(181, 'Give the employee and manager copies of the table different roles. Compare the two salaries after following the reference.'), assign(570, 'Follow the reference in reverse and count direct reports per manager. This also uses grouped filtering.', 'Stretch')],
    homework: 'Sketch a three-person reporting chain. For the employee at the bottom, label which two records supply the salary comparison and which record is irrelevant.',
  },
  constraints: {
    problems: [assign(182, 'Audit repeated email addresses before adding a uniqueness constraint. Decide what existing data would block the change.', 'Related skill')],
    local: { dataset: 'library', title: 'Test three rules on a book request', starter: 'SELECT id, title FROM books ORDER BY id LIMIT 3;' },
    homework: 'Require an existing book ID and a known positive quantity. Try a valid request, a missing quantity, zero, and a nonexistent book in separate runs. Record which rule handles each input.',
  },
  'alter-table': {
    problems: [assign(1965, 'Reconcile employee identities with missing attributes across two tables. Use the same check when validating a backfill before tightening a schema.', 'Related skill')],
    local: { dataset: 'library', title: 'Migrate an archive flag', starter: 'SELECT id, title FROM books ORDER BY id;' },
    homework: 'Add a nullable archived flag and then set its default to false. Compare an existing book with a newly inserted one. Backfill the older rows and verify that SET NOT NULL can now succeed.',
  },
  'insert-returning': {
    problems: [assign(1378, 'Reconcile an employee ID with a separately assigned identifier. The local exercise covers capturing an ID at insert time.', 'Related skill')],
    local: { dataset: 'shop', title: 'Inspect the insert receipt', starter: 'SELECT id, name, attributes FROM products ORDER BY id;' },
    homework: 'Insert a product with a fresh ID, name and price. Omit attributes and use RETURNING to inspect its default. Try a second product with a different ID and name but explicit NULL attributes. Explain the outcome.',
  },
  update: {
    problems: [assign(627, 'Perform an in-place change using each row’s previous value to determine its replacement. Inspect what a second execution would do.')],
    homework: 'Trace each possible starting value through two consecutive executions. Explain what a retry means for this particular update.',
  },
  delete: {
    problems: [assign(196, 'Identify the record to retain for each address, preview the other identities, and submit a DELETE that removes only those records.')],
    homework: 'Give one address three nonconsecutive IDs. List the survivor and the two deletion targets before writing SQL. What should the same deletion do on a second run?',
  },
  upsert: {
    problems: [assign(196, 'Choose one surviving identity for each duplicated email. Relate that business key to the unique conflict target in your local upsert.', 'Related skill')],
    local: { dataset: 'shop', title: 'Replay a category feed', starter: 'SELECT id, name FROM categories ORDER BY id;' },
    homework: 'Upsert category 4 with the label Outlet twice. Verify that one Outlet row remains. Try a new ID with the same label. Which uniqueness rule rejects it, and which rule does your conflict target cover?',
  },
  subqueries: {
    problems: [assign(183, 'Ask whether each customer has any matching order. Check the correlation using a customer with several orders.'), assign(1978, 'Distinguish a missing manager reference from a reference to an employee who has left.', 'Stretch')],
    homework: 'Explain what happens if the order subquery stops referring to the current customer. Test that prediction with two customers and just one order.',
  },
  ctes: {
    problems: [assign(1070, 'Use a named stage for each product’s earliest year, then recover every qualifying sale from that year. A CTE is one possible approach.')],
    homework: 'Give a product two sales in its earliest year. Sketch the rows in your first stage and in the final report. Explain why choosing one arbitrary sale would lose information.',
  },
  windows: {
    problems: [assign(178, 'Compare ranking functions on tied scores and inspect the number assigned after a tie.'), assign(185, 'Rank pay levels within departments while retaining the employee rows that share a qualifying level.', 'Stretch')],
    homework: 'Rank the scores 100, 90, 90 and 70 by hand using both RANK and DENSE_RANK. Point to the first row where the two functions disagree.',
  },
  jsonb: {
    problems: [assign(1795, 'Turn store-specific attributes into rows. Compare this relational representation with the product document you built in Northwind.', 'Related skill')],
    local: { dataset: 'shop', title: 'Audit a JSONB port count', starter: 'SELECT name, attributes FROM products WHERE id = 4;' },
    homework: 'Test two containment patterns on the USB Hub, one with the number 4 and one with the string "4". Extract ports as text and explain how two values that print alike can behave differently.',
  },
  'indexes-explain': {
    problems: [assign(1978, 'Write the employee-to-manager lookup and identify its filter and lookup keys. Inspect an actual PostgreSQL access plan in the Northwind examples.', 'Related skill')],
    local: { dataset: 'northwind', title: 'Read two plans for the same lookup', starter: 'EXPLAIN (ANALYZE, COSTS OFF)\nSELECT order_id FROM orders WHERE order_date = DATE \'1996-07-04\';' },
    homework: 'Capture the scan for this date lookup, create an index on orders(order_date), and compare the plan on the same data. Record the actual rows and the chosen scan in each run. Explain the planner’s choice on this fixture.',
  },
  transactions: {
    problems: [assign(1193, 'Reconcile transaction counts and approved amounts in a ledger. Use Northwind to practice the separate question of which writes survive rollback.', 'Related skill')],
    local: { dataset: 'shop', title: 'Undo one part of a delivery', starter: 'SELECT id, stock, price FROM products WHERE id = 1;' },
    homework: 'In a transaction, add three Desk Lamps, create a savepoint, and change the price. Roll back to the savepoint and commit. Check which values survived. Reset the fixture and compare with a full rollback.',
  },

}

export function localHomeworkPath(topicId: string, local: LocalBrief) {
  return '/playground?' + new URLSearchParams({ dataset: local.dataset, homework: topicId })
}
