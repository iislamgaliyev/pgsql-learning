import type { Difficulty, Topic } from './types'

type TopicEntry = [id: string, title: string, description: string, objectives: string[]]
type ChapterEntry = [id: string, title: string, difficulty: Difficulty, prerequisites: string[], topics: TopicEntry[]]

const entries: ChapterEntry[] = [
  ['foundations', 'Relational foundations', 'Beginner', [], [
    ['relational-tables', 'Databases and relational tables', 'Define the grain of a catalog record and trace the facts it owns.', ["Describe the grain of a table and distinguish a row from a column", "Explain how a key identifies rows that share other values", "Retrieve selected attributes with SELECT and FROM"]],
    ['postgresql-syntax', 'PostgreSQL and SQL syntax', 'Trace how types, operators and aliases determine the value a client receives.', ["Distinguish keywords, identifiers and literal values", "Read a SELECT expression and its output alias", "Predict how operand types change division"]],
    ['create-table', 'PostgreSQL data types and CREATE TABLE', 'Choose types that preserve identifiers, exact amounts and calendar meaning.', ["Distinguish exact decimals, approximate numbers, text and Boolean values", "Choose between a calendar date, a local timestamp and an instant", "Read a CREATE TABLE declaration and predict which values its columns accept"]],
  ]],
  ['retrieval', 'Query results and pagination', 'Beginner', ['create-table'], [
    ['select-columns', 'SELECT and columns', 'Design an explicit output shape that a downstream consumer can rely on.', ["Identify the input rows supplied by FROM", "Choose the names and positions of output columns", "Predict the row count after selecting expressions"]],
    ['aliases-distinct', 'Aliases and DISTINCT', 'Distinguish an entity from the tuple of values used to deduplicate an export.', ["Give a column or table reference an alias", "Identify which values DISTINCT compares", "Predict how adding a column affects duplicate removal"]],
    ['ordering-pagination', 'ORDER BY, LIMIT, and OFFSET', 'Build a stable sort, handle ties and explain how a page boundary can move.', ["Construct a sort order with explicit directions and tie-breakers", "Predict which rows OFFSET skips and LIMIT retains", "Explain when rows can move between pages"]],
  ]],
  ['filtering', 'Predicates and missing values', 'Beginner', ['ordering-pagination'], [
    ['where', 'WHERE and comparisons', 'Specify inclusive and exclusive boundaries and test the records at their edges.', ["Identify the predicate in a WHERE clause", "Distinguish strict and inclusive comparison boundaries", "Predict which rows survive a comparison with NULL"]],
    ['logic-ranges', 'Logic, IN, and BETWEEN', 'Translate a business rule into predicates and expose misplaced parentheses.', ["Group AND, OR and NOT to express a condition precisely", "Explain IN membership and inclusive BETWEEN bounds", "Predict how a missing comparison affects the result"]],
    ['like-ilike', 'LIKE and ILIKE', 'Separate literal user input from wildcard patterns and choose case semantics.', ["Translate a text pattern using % and _", "Choose case-sensitive or case-insensitive matching", "Escape a wildcard to search for its literal character"]],
    ['null', 'Working with NULL', 'Decide how unknown values affect eligibility, measurement and reporting.', ["Predict the difference between a null test and equality", "Explain how WHERE treats unknown conditions", "Use COALESCE to supply a typed fallback"]],
  ]],
  ['aggregation', 'Aggregation and metric design', 'Intermediate', ['null'], [
    ['aggregates', 'Aggregate functions', 'Account for the observations and denominator behind a summary.', ["Choose a function for a count, total, mean or extreme", "Identify the inputs counted by COUNT(*) and COUNT(column)", "Predict an aggregate result for missing or empty inputs"]],
    ['group-by', 'GROUP BY', 'Define the grain of a report before grouping transactions into entities.', ["Define the grain of a grouped result", "Choose expressions that are legal in a grouped select list", "Predict the effect of adding another grouping key"]],
    ['having', 'HAVING', 'Distinguish the population entering an aggregate from the groups that qualify.', ["Distinguish a row filter from a group filter", "Express a threshold using HAVING and an aggregate", "Trace how an earlier WHERE clause changes a group result"]],
    ['case-aggregation', 'CASE and conditional aggregation', 'Calculate conditional measures while keeping the intended denominator.', ["Trace which CASE branch produces a value", "Choose a fallback appropriate to SUM, COUNT or AVG", "Compute a conditional measure alongside a total"]],
  ]],
  ['relationships', 'Keys, joins and cardinality', 'Intermediate', ['null'], [
    ['keys', 'Keys and relationships', 'Separate stable identity, mutable labels and the cardinality of a reference.', ["Distinguish primary, composite and foreign keys", "Infer permitted row relationships from uniqueness and nullability", "Follow a foreign key to the row it references"]],
    ['inner-join', 'INNER JOIN', 'Trace matching pairs and reconcile the detail grain after a join.', ["Write a join condition between two row sources", "Predict output multiplicity for repeated and unmatched keys", "Explain how USING affects a shared key column"]],
    ['outer-joins', 'Outer joins', 'Preserve the promised population when a matching record is absent or ineligible.', ["Identify which side LEFT, RIGHT and FULL JOIN preserve", "Predict the columns of an unmatched row", "Explain how moving a predicate between ON and WHERE changes the result"]],
    ['multiple-self-joins', 'Multiple joins and self joins', 'Follow a relationship chain and distinguish each occurrence of an entity.', ["Assign a distinct role and alias to each table occurrence", "Follow a join chain through a bridge table", "Trace a self-reference from a child row to its parent"]],
  ]],
  ['structure', 'Schema design and migrations', 'Intermediate', ['multiple-self-joins'], [
    ['constraints', 'Constraints', 'Turn a business invariant into rules that cover missing and boundary values.', ["Choose a constraint for a value, a row, a unique key or a reference", "Predict how CHECK and UNIQUE treat missing values", "Combine rules to enforce a required positive value"]],
    ['alter-table', 'ALTER TABLE', 'Migrate a populated table while existing writers and historical rows coexist.', ["Read an ALTER TABLE action and identify what it changes", "Distinguish historical values from defaults for future writes", "Order a backfill and a new constraint correctly"]],
  ]],
  ['modification', 'Writes, conflicts and retries', 'Intermediate', ['alter-table'], [
    ['insert-returning', 'INSERT and RETURNING', 'Use the affected row to return generated identities and stored defaults.', ["Map input expressions to a named target column list", "Predict how omitted columns get their values", "Use RETURNING to read generated and stored values"]],
    ['update', 'UPDATE', 'Express eligibility and mutation together and interpret an empty result.', ["Trace which rows satisfy an update condition", "Compute new values from the original row", "Interpret zero or more rows returned by UPDATE"]],
    ['delete', 'DELETE', 'Identify deletion targets and reason through their dependent records.', ["Identify the target and predicate of DELETE", "Read the values returned for deleted rows", "Predict how a referencing foreign key can affect deletion"]],
    ['upsert', 'ON CONFLICT', 'Choose a conflict target and predict the effect of replaying an input.', ["Identify the uniqueness rule that detects a conflict", "Distinguish stored values from EXCLUDED values", "Predict the effect of replaying a conflict action"]],
  ]],
  ['advanced', 'Multi-stage analysis', 'Advanced', ['case-aggregation', 'multiple-self-joins'], [
    ['subqueries', 'Subqueries and EXISTS', 'Test existence at the outer grain and handle missing references explicitly.', ["Distinguish scalar and existence subqueries", "Trace a correlated predicate for one outer row", "Predict empty and multiple-row outcomes"]],
    ['ctes', 'Common table expressions', 'Name intermediate grains and reconcile a report one stage at a time.', ["Read the scope and columns of a named CTE", "Trace the grain from one query stage to the next", "Distinguish logical stages from materialization"]],
    ['windows', 'Window functions and ranking', 'Distinguish ties, partitions and frame boundaries while retaining detail rows.', ["Define a partition, ordering and window frame", "Predict row numbers and ranks when values tie", "Explain why a window calculation preserves detail rows"]],
  ]],
  ['postgresql', 'Document data with JSONB', 'Advanced', ['windows'], [
    ['jsonb', 'JSONB', 'Decide when a document attribute needs a stable type and a column of its own.', ["Distinguish JSON values, extracted text and SQL NULL", "Select an object field with -> or ->>", "Predict type-sensitive JSONB containment"]],
  ]],
  ['reliability', 'Query plans and transaction control', 'Advanced', ['upsert', 'windows'], [
    ['indexes-explain', 'Indexes and EXPLAIN', 'Compare estimated and observed work before choosing an access path.', ["Identify scan, lookup and filter conditions in a plan", "Distinguish estimates from observed work in EXPLAIN ANALYZE", "Explain why PostgreSQL may choose a sequential scan"]],
    ['transactions', 'Transactions and ACID', 'Choose a commit boundary and reason about recovery after partial work.', ["Explain the four ACID properties and the role of isolation", "Trace pending and committed changes across transaction boundaries", "Use a savepoint to undo part of a transaction"]],
  ]],
]

export const chapters = entries.map(([id, title, difficulty]) => ({ id, title, difficulty }))
export const curriculum: Topic[] = entries.flatMap(([chapter, , difficulty, firstPrerequisites, topics]) =>
  topics.map(([id, title, description, objectives], index) => ({
    id, slug: id, title, description, objectives, chapter, difficulty,
    minutes: difficulty === 'Advanced' ? 25 : difficulty === 'Intermediate' ? 20 : 15,
    prerequisites: index === 0 ? firstPrerequisites : [topics[index - 1][0]],
  })),
)

export const topicById = new Map(curriculum.map(topic => [topic.id, topic]))
export const topicBySlug = new Map(curriculum.map(topic => [topic.slug, topic]))
export const lessonPath = (topic: Topic) => '/lesson/' + topic.slug
export const lessonPreviewPath = (topic: Topic) => lessonPath(topic) + '?preview=1'
