import { checkpoint, model, rejected, sample } from './author'
import type { TeachingGuide } from '../types'

function rosterCases(minimum: 75000 | 85000) {
  const select = 'SELECT d.name AS team, e.name AS employee\nFROM departments d LEFT JOIN employees e ON e.department_id = d.id'
  const teams = 'WHERE d.id IN (3, 4)'
  const order = 'ORDER BY d.id, e.id;'
  const salary = 'e.salary >= ' + minimum
  const columns = ['team', 'employee']
  const lower = minimum === 75000
  return [
    sample('All staff', [select, teams, order].join('\n'), columns,
      [['Sales', 'Inez'], ['Sales', 'Lee'], ['Research', null]],
      'Sales has two employees. Inez earns 80,000 and Lee earns 68,000. Research contributes one placeholder.'),
    sample('Salary in ON', [select, '  AND ' + salary, teams, order].join('\n'), columns,
      [['Sales', lower ? 'Inez' : null], ['Research', null]],
      lower ? 'Lee falls below the cutoff. Research still appears because the left join preserves every department.'
        : 'No employee reaches 85,000. Each department gets a placeholder, including Sales, which has staff below the cutoff.'),
    sample('Salary in WHERE', [select, teams + ' AND ' + salary, order].join('\n'), columns,
      lower ? [['Sales', 'Inez']] : [],
      lower ? 'The salary test examines finished rows. Research has NULL salary, so its placeholder fails the WHERE test.'
        : 'Both Sales employees fail the salary comparison, and the Research placeholder yields unknown. No row survives WHERE.'),
  ]
}

export const guides = {
  aggregates: {
    opening: 'The same three bins give an average stock level of six or four. Inspect the denominator before deciding which number belongs on the dashboard.',
    sections: [
      [
        'A summary is a claim about a population',
        'Before accepting an average, ask what one observation represents and which observations were available. `AVG(stock)` accumulates known stock measurements and divides by their count. A measured zero participates in that calculation. A missing measurement supplies neither units nor an observation.',
        'SQL aggregates reduce a collection of input rows to a value. Several aggregates can examine the same rows yet use different denominators. Reporting both `COUNT(*)` and `COUNT(stock)` gives the reader the size of the catalog and the coverage of the inventory count.',
      ],
      [
        'An empty population has no observed extreme',
        'Without GROUP BY, a summary query produces a single group even when its WHERE clause finds nothing. COUNT returns zero. SUM, AVG, MIN and MAX return NULL on that empty input. A price report showing zero as its minimum would imply that someone observed a free item.',
        'If the application requires a fallback, decide whether to apply it before or after the aggregate. Substituting zero for each missing measurement changes the population used by AVG. Substituting a display value for a missing final average changes how an absent result is presented.',
      ],
    ],
    model: model('Audit the denominator', 'Use Desk Lamp, USB Hub and Cable Kit. Their stock counts are 12, 0 and NULL.', [
      sample(
        'Count the catalog',
        'SELECT count(*) AS products, count(stock) AS measured FROM products WHERE id IN (1, 4, 6);',
        ['products', 'measured'],
        [[3, 2]],
        'Three product records yield two stock measurements.',
      ),
      sample(
        'Average measured stock',
        'SELECT round(avg(stock), 1) AS mean FROM products WHERE id IN (1, 4, 6);',
        ['mean'],
        [['6.0']],
        'Twelve units divided by two measured bins gives six.',
      ),
      sample(
        'Impute zero first',
        'SELECT round(avg(coalesce(stock, 0)), 1) AS mean FROM products WHERE id IN (1, 4, 6);',
        ['mean'],
        [['4.0']],
        'Treating Cable Kit as an observed zero increases the denominator to three. The new average answers a different business question.',
      ),
    ]),
    check: checkpoint('Returns processing reports an average over 60 orders, but only 12 have a recorded processing time. Which count belongs beside AVG(processing_time)?', 1, [
      ['Only the total of 60 orders', 'That describes the workload, but it obscures how few timings support the mean.'],
      ['The 12 measured orders, alongside the workload of 60', 'Readers can now distinguish the average of observed times from coverage of the whole workload.'],
    ]),
    prediction: { question: 'One of these two bins is empty and the other is uncounted. How many observations contribute to the average?', sql: 'SELECT COUNT(*) AS bins, COUNT(stock) AS measured,\n       AVG(stock)::integer AS mean_units\nFROM products WHERE id IN (4, 6);', columns: ['bins','measured','mean_units'], rows: [[2,1,0]], explanation: 'The known measurement is zero, so the mean is zero over one observation. Filter down to product 6 and run again. The mean becomes NULL while the count of product rows remains one.' },
  },
  'group-by': {
    opening: 'Payroll asks for a line per department. How can one extra column turn that report into a list of individual salaries?',
    sections: [
      [
        'The grouping key defines the unit of the answer',
        'Payroll starts with one row per employee. To get one row per department, partition those rows by department ID and compute each total inside its partition. Everyone sharing an ID contributes to the same output row. Employees with identical salaries still contribute separately.',
        'A grouping column is a design decision. Adding hire date splits a department’s rows into smaller populations. Adding employee ID makes each group a single employee. The query can be valid at all three levels while answering three different questions.',
      ],
      [
        'A group needs at least one contributing row',
        'Grouping employees by department includes a NULL group for employees whose department is missing. It cannot create a group for an empty department, because that department supplied no employee row. A report that must include empty teams needs a department roster as its starting population.',
        'Check the grain by summing the reported headcounts. On the same filtered input they should reconcile to the employee count. To inspect a surprising group, query its individual members before changing the grouping columns.',
      ],
    ],
    model: model('Change the grain of Engineering payroll', 'The same three employees contribute at each level. Inspect which distinctions survive.', [
      sample(
        'Employee records',
        'SELECT name, salary FROM employees WHERE department_id = 1 ORDER BY id;',
        ['name', 'salary'],
        [['Ada', '105000.00'], ['Lin', '90000.00'], ['Sam', '90000.00']],
        'Each line represents one person. Equal salaries remain two contributions.',
      ),
      sample(
        'By department',
        "SELECT\n  department_id,\n  count(*) AS people,\n  sum(salary) AS payroll\nFROM\n  employees\nWHERE\n  department_id = 1\nGROUP BY\n  department_id;",
        ['department_id', 'people', 'payroll'],
        [[1, 3, '285000.00']],
        'The department key has one distinct value. All three salaries feed one sum.',
      ),
      sample(
        'By salary level',
        "SELECT\n  salary,\n  count(*) AS people\nFROM\n  employees\nWHERE\n  department_id = 1\nGROUP BY\n  salary\nORDER BY\n  salary DESC;",
        ['salary', 'people'],
        [['105000.00', 1], ['90000.00', 2]],
        'Two distinct salaries create two groups. The headcounts still reconcile to three.',
      ),
    ]),
    check: checkpoint('Finance wants one line per department. A proposed fix adds employee ID to GROUP BY so that name can be selected. What changes?', 0, [
      ['Each employee now forms a separate group within the department', 'Employee ID is unique. Totals at that grain can no longer be read as department totals.'],
      ['The result simply gains a name beside each department total', 'A team with several employees has no single employee name. The new grouping key changes which rows are summarized together.'],
    ]),
    prediction: { question: 'Lin and Sam were hired on the same day. How many hiring groups does Engineering contribute?', sql: 'SELECT hired_on::text AS hire_day, COUNT(*) AS people\nFROM employees WHERE department_id = 1\nGROUP BY hired_on ORDER BY hired_on;', columns: ['hire_day','people'], rows: [['2020-02-14',1],['2022-03-01',2]], explanation: 'Three employees make two hire-date groups. Both employees on March 1 contribute to the second count. Removing hired_on from the grouping and SELECT would give a single count of three.' },
  },
  having: {
    opening: 'HR wants teams with at least two high earners. Which decisions can you make about one employee, and which must wait for the entire team?',
    sections: [
      [
        'A filter has to operate at the grain of its question',
        '“Departments with two high earners” includes two decisions. Whether someone earns enough is a question about an employee. Whether two such people work together is a question about a group. WHERE decides which employees enter the group. HAVING decides which finished groups enter the report.',
        'Think of the intermediate result as a table you could hand to a colleague. After WHERE it still contains people. After GROUP BY it contains departments and their counts. A predicate involving a new count first makes sense on that second table.',
      ],
      [
        'Expose an intermediate count when a threshold surprises you',
        'Start with a grouped report that shows all counts. Add the group condition only after checking teams near the boundary. A strict `> 2` would discard a team with exactly two qualifying people. Filtering on salary after counting all staff would silently redefine the measure.',
        'The same distinction matters for revenue. Removing small purchases in WHERE changes each customer’s total. Applying a minimum total in HAVING keeps every purchase in the calculation and chooses customers afterward.',
      ],
    ],
    model: model('Find teams with two high earners', 'Set the salary threshold at 90,000 and follow the report from people to departments.', [
      sample(
        'Eligible people',
        'SELECT name, department_id FROM employees WHERE salary >= 90000 ORDER BY id;',
        ['name', 'department_id'],
        [['Ada', 1], ['Grace', 2], ['Lin', 1], ['Sam', 1]],
        'Four people qualify. Operations contributes Grace, even though other staff from Operations are outside this population.',
      ),
      sample(
        'Count by team',
        "SELECT\n  department_id,\n  count(*) AS eligible\nFROM\n  employees\nWHERE\n  salary >= 90000\nGROUP BY\n  department_id\nORDER BY\n  department_id;",
        ['department_id', 'eligible'],
        [[1, 3], [2, 1]],
        'The intermediate result now has one row per represented team.',
      ),
      sample(
        'Keep teams with two',
        "SELECT\n  department_id,\n  count(*) AS eligible\nFROM\n  employees\nWHERE\n  salary >= 90000\nGROUP BY\n  department_id\nHAVING\n  count(*) >= 2;",
        ['department_id', 'eligible'],
        [[1, 3]],
        'Only Engineering qualifies. Its count still includes all three eligible employees.',
      ),
    ], { sequence: true }),
    check: checkpoint('Customers qualify for a loyalty offer when their total paid spend exceeds 500. Where should the paid-status test go?', 1, [
      ['After the sum, in the same group test as the 500 threshold', 'Once paid and unpaid purchases have been mixed into a single total, that total no longer measures paid spend.'],
      ['On the purchase rows before the customer totals are calculated', 'WHERE defines eligible purchases. HAVING can then test the sum of those purchases for each customer.'],
    ]),
    prediction: { question: 'Which department can still meet a two-person threshold after lower salaries have been filtered out?', sql: 'SELECT department_id, COUNT(*) AS qualifying\nFROM employees WHERE salary >= 90000\nGROUP BY department_id HAVING COUNT(*) >= 2;', columns: ['department_id','qualifying'], rows: [[1,3]], explanation: 'Ada, Lin and Sam all qualify for Engineering. Grace qualifies for Operations alone, so that group disappears at the HAVING step. Remove HAVING to inspect the intermediate counts.' },
  },
  'case-aggregation': {
    opening: 'There are two paid orders on March 1, but a paid-order counter reports three. Follow the values that actually reach COUNT.',
    sections: [
      [
        'Each metric can define its own population',
        'A dashboard needs total orders, paid orders, and drafts in the same row. A global WHERE clause would narrow all three populations at once. An aggregate FILTER selects the inputs to just its own aggregate. This lets several measures use the same report population while answering different questions.',
        'CASE works one row at a time. It tests WHEN conditions in order and returns the first matching result. That makes it useful for turning overlapping warehouse rules into a single label or turning a status into a numeric flag. Decide what an unmatched row should contribute before choosing the aggregate.',
      ],
      [
        'Counting a value and adding a value are different operations',
        'Both 1 and 0 are present values. Counting a column of 1s and 0s tells you how many flags exist. Summing those flags tells you how many were set. A CASE expression with no ELSE yields NULL for an unmatched row, which COUNT skips.',
        'For a percentage, calculate numerator and denominator side by side and inspect both. If the paid-order rate is always 100%, check whether an early WHERE removed the unpaid orders from the denominator.',
      ],
    ],
    model: model('Read a daily status counter', 'On March 1 there are two paid orders and one draft. Follow what each aggregate actually receives.', [
      sample(
        'Assign flags',
        "SELECT\n  id,\n  CASE\n    WHEN status = 'paid' THEN 1\n    ELSE 0\n  END AS flag\nFROM\n  orders\nWHERE\n  placed_on = DATE '2025-03-01'\nORDER BY\n  id;",
        ['id', 'flag'],
        [[101, 1], [102, 1], [104, 0]],
        'Every order gets a non-NULL number. The draft carries zero.',
      ),
      sample(
        'Count or sum',
        "SELECT\n  count(flag) AS counted,\n  sum(flag) AS added\nFROM\n  (\n    SELECT\n      CASE\n        WHEN status = 'paid' THEN 1\n        ELSE 0\n      END AS flag\n    FROM\n      orders\n    WHERE\n      placed_on = DATE '2025-03-01'\n  ) AS DAY;",
        ['counted', 'added'],
        [[3, 2]],
        'COUNT sees three numbers. SUM adds their values to two.',
      ),
      sample(
        'Filter one metric',
        "SELECT\n  count(*) AS orders,\n  count(*) FILTER (\n    WHERE\n      status = 'paid'\n  ) AS paid\nFROM\n  orders\nWHERE\n  placed_on = DATE '2025-03-01';",
        ['orders', 'paid'],
        [[3, 2]],
        'The date applies to both measures. The status rule applies only to the paid count.',
      ),
    ]),
    check: checkpoint('A stock label uses WHEN stock > 0 before WHEN stock >= 10. Why does a bin holding twelve never receive the second label?', 0, [
      ['The first true branch already supplies its result', 'Place the more specific high-stock threshold first when the conditions overlap.'],
      ['CASE requires all matching branches to return the same label', 'CASE chooses a single branch in order. Distinct labels for separate stock classes are valid.'],
    ]),
    prediction: { question: 'March 1 has two paid orders and one draft. How can a paid counter accidentally report three?', sql: "SELECT COUNT(CASE WHEN status = 'paid' THEN 1 ELSE 0 END) AS counted_flags,\n       COUNT(*) FILTER (WHERE status = 'paid') AS paid\nFROM orders WHERE placed_on = DATE '2025-03-01';", columns: ['counted_flags','paid'], rows: [[3,2]], explanation: 'The flags are 1, 1 and 0. COUNT sees three values. FILTER excludes the draft from the second aggregate. Change the first COUNT to SUM to add the flag values instead.' },
  },
  keys: {
    opening: 'Could employee 7 belong to department 99? The answer is a property of the schema, even before anyone writes a directory query.',
    sections: [
      [
        'A key makes a reference unambiguous',
        'If a payroll record says Engineering, the label alone tells you little about spelling changes or duplicate names. A primary key gives each department an identity. A foreign key means that a supplied department ID must resolve to an existing department. That contract lets separate tables describe the same organization consistently.',
        'Direction matters. Following an employee’s department ID can find at most one department because the referenced ID is unique. Following a department backward can find any number of employees. This asymmetry predicts what later joins will do to payroll totals.',
      ],
      [
        'Read optionality and uniqueness separately',
        'A foreign key alone permits NULL in a nullable child column. Jo can therefore be present in payroll before receiving a department assignment. `NOT NULL` makes the assignment mandatory. A unique rule on the child column would additionally prevent two people sharing a department, an entirely different business rule.',
        'Some identities need more than one column. An enrollment can use the pair of student ID and course ID to allow many courses per student and many students per course while preventing the same enrollment from being recorded twice.',
      ],
    ],
    model: model('Test the department reference', 'Change only the department assigned to Jo and inspect which writes the schema accepts.', [
      sample(
        'Existing department',
        'UPDATE employees SET department_id = 2 WHERE id = 7 RETURNING name, department_id;',
        ['name', 'department_id'],
        [['Jo', 2]],
        'Department 2 exists. Other employees may reference the same parent.',
      ),
      sample(
        'No assignment',
        'UPDATE employees SET department_id = NULL WHERE id = 7 RETURNING name, department_id;',
        ['name', 'department_id'],
        [['Jo', null]],
        'This column is nullable, so the absence of an assignment is representable.',
      ),
      rejected(
        'Unknown department',
        'UPDATE employees SET department_id = 99 WHERE id = 7;',
        '23503',
        'The referenced department does not exist.',
        'An actual ID must resolve. A foreign key distinguishes an optional relationship from a broken reference.',
      ),
    ]),
    check: checkpoint('Every employee must belong to one department, and a department can employ many people. Which rules belong on employees.department_id?', 1, [
      ['UNIQUE and a foreign key', 'UNIQUE would allow at most one employee per given department and would still permit a missing assignment by default.'],
      ['NOT NULL and a foreign key', 'One rule requires a supplied ID, the other requires a matching parent. Repeating a valid department ID remains allowed.'],
    ]),
    prediction: { question: 'The value 1 identifies one department. How many employee records can legally carry it?', sql: 'SELECT id, name FROM employees\nWHERE department_id = 1 ORDER BY id;', columns: ['id','name'], rows: [[1,'Ada'],[3,'Lin'],[4,'Sam']], explanation: 'Three distinct employee keys point to Engineering. A foreign key validates each reference. Adding uniqueness to the referencing column would impose a very different rule, allowing only one employee per department.' },
  },
  'inner-join': {
    opening: 'A pay-band report counts Grace twice after a raise to exactly 95,000. Find the two pairs that made it through the join.',
    sections: [
      [
        'A join emits one row for every matching pair',
        'Read a join as a pairing rule. For each employee, which department rows make the ON condition true? With a foreign key pointing to a unique department key, an assigned employee has one partner. Jo’s missing assignment has none. If the right side has two matches, one employee contributes two output rows.',
        'This is a model of the result. PostgreSQL may implement it with a hash table, an index lookup or another physical strategy. The required set of matching pairs stays the same.',
      ],
      [
        'Inspect the cardinality before trusting a total',
        'A pay band join uses a range instead of equality. Grace earns exactly 95,000, the point where two bands meet. If both bands claim the endpoint, her salary appears twice. A later SUM would turn a small boundary mistake into inflated payroll.',
        'Test a known match, an unmatched record and a boundary that might match twice. When a join enlarges a report unexpectedly, keep the keys from both sides while investigating. DISTINCT could hide a bad match alongside a legitimate repeated observation.',
      ],
    ],
    model: model('Assign Grace to a pay band', 'Grace earns 95,000. Determine how many pairs the salary rule produces at a shared endpoint.', [
      sample(
        'Inspect adjacent bands',
        "SELECT code, min_salary, max_salary FROM pay_bands WHERE code IN ('B', 'C') ORDER BY code;",
        ['code', 'min_salary', 'max_salary'],
        [['B', '75000', '95000'], ['C', '95000', '200000']],
        'The upper boundary of B is the lower boundary of C.',
      ),
      sample(
        'Include both endpoints',
        "SELECT\n  e.name,\n  b.code\nFROM\n  employees e\n  JOIN pay_bands b ON e.salary BETWEEN b.min_salary AND b.max_salary\nWHERE\n  e.id = 2\nORDER BY\n  b.code;",
        ['name', 'code'],
        [['Grace', 'B'], ['Grace', 'C']],
        'BETWEEN accepts both endpoints. One employee produces two true pairs.',
      ),
      sample(
        'Exclude each upper bound',
        "SELECT\n  e.name,\n  b.code\nFROM\n  employees e\n  JOIN pay_bands b ON e.salary >= b.min_salary\n  AND e.salary < b.max_salary\nWHERE\n  e.id = 2;",
        ['name', 'code'],
        [['Grace', 'C']],
        'The half-open ranges assign the boundary salary exactly once.',
      ),
    ]),
    check: checkpoint('An order has three matching detail rows. After joining orders to details, how many times is the order-level freight visible?', 0, [
      ['Three times, once per matching pair', 'A sum of freight over that join would triple this order’s charge. Aggregate at the appropriate grain.'],
      ['Once, because order ID is unique in orders', 'The order is unique in its source table. Each matching detail creates a separate output pair.'],
    ]),
    prediction: { question: 'Grace earns exactly 95,000. Which pay band contains her salary with this boundary rule?', sql: 'SELECT e.name, b.code\nFROM employees AS e JOIN pay_bands AS b\n  ON e.salary >= b.min_salary AND e.salary < b.max_salary\nWHERE e.id = 2;', columns: ['name','code'], rows: [['Grace','C']], explanation: 'Band B ends at 95,000 and band C begins there. Only C satisfies both comparisons. Replace the upper comparison with <= and see how a single employee can produce two rows.' },
  },
  'outer-joins': {
    opening: 'Research has an open position and no employees. Why does adding a salary condition make an entire department disappear from a hiring report?',
    sections: [
      [
        'A left join promises to preserve the left population',
        'The hiring director wants a roster that includes teams with open positions and nobody hired yet. Start with departments. For each department, a LEFT JOIN emits its matching employees. If there are no matches, PostgreSQL emits one department row with NULL in the employee fields. Research can now appear in the report.',
        'That placeholder has a consequence for counting. `COUNT(*)` sees one output row for Research. `COUNT(e.id)` sees zero employee IDs. Decide which population your measure is supposed to count.',
      ],
      [
        'Decide when a condition should take effect',
        'A condition in ON determines which employees qualify as partners. After those matches have been considered, the left side still receives its preservation guarantee. WHERE operates on the rows that already came out of the join. A salary comparison there can discard the placeholder as unknown.',
        'The same choice applies when a department has employees but none meet a threshold. A FULL OUTER JOIN extends preservation to both inputs, which is useful for reconciling two feeds when either one can contain an unmatched record.',
      ],
    ],
    model: model('Build the high-earner roster', 'Choose a salary cutoff, then move its condition between ON and WHERE. Watch both Sales, which has staff, and Research, which has none.', rosterCases(75000), {
      parameter: { label: 'Minimum salary', initial: '75,000', alternatives: [
        { value: '85,000', cases: rosterCases(85000) },
      ] },
    }),
    check: checkpoint('A department has two employees, both below the cutoff. The director still wants the department listed. Where should the cutoff go?', 1, [
      ['In WHERE, followed by OR employee.id IS NULL', 'The unfiltered join found two real employees, so neither row has a NULL ID. WHERE can discard both without creating a placeholder.'],
      ['In ON alongside the department match', 'Neither employee qualifies as a partner. The left join then emits a placeholder for the department.'],
    ]),
    prediction: { question: 'Research has no staff. What will each counter show for its row?', sql: 'SELECT d.name, COUNT(*) AS roster_rows, COUNT(e.id) AS employees\nFROM departments AS d LEFT JOIN employees AS e ON e.department_id = d.id\nWHERE d.id = 4 GROUP BY d.id, d.name;', columns: ['name','roster_rows','employees'], rows: [['Research',1,0]], explanation: 'The preserved Research record supplies one roster row. Its employee ID is NULL, which contributes nothing to COUNT(e.id). Switch to an inner join to see what would be missing from a hiring report.' },
  },
  'multiple-self-joins': {
    opening: 'Jo has a manager and no assigned team. Can the directory still tell you which department handles an escalation?',
    sections: [
      [
        'An alias names a role in a relationship',
        'A directory line can need two employee records at once: the person doing the work and the person managing it. A self join reads the employees table in both roles. The worker’s manager ID points to the manager’s employee ID. Write those roles in words before abbreviating them as aliases.',
        'Treat a chain of joins as a path. A person can lead to their own department or to their manager and then the manager’s department. Both paths are legal SQL. Only one answers a request for the team that handles escalations.',
      ],
      [
        'Check what a missing link does to the rest of the path',
        'Jo has a manager but no assigned department. If the query demands an inner match to Jo’s team, Jo disappears before the directory can display the manager. A left join lets each optional link contribute its own missing values.',
        'Following several many-to-one links yields at most one match per link. Reversing a link from manager to direct reports can multiply the rows. For a many-to-many association, make the pairing explicit through its bridge table and check how many pairings each starting record has.',
      ],
    ],
    model: model('Follow Jo’s escalation path', 'Change the role at the far end of the lookup. The starting employee remains Jo.', [
      sample(
        'Worker → manager',
        "SELECT\n  e.name AS worker,\n  m.name AS manager\nFROM\n  employees e\n  LEFT JOIN employees m ON m.id = e.manager_id\nWHERE\n  e.id = 7;",
        ['worker', 'manager'],
        [['Jo', 'Grace']],
        'The manager slot is filled by employee 2, Grace.',
      ),
      sample(
        'Worker → team',
        "SELECT\n  e.name AS worker,\n  d.name AS team\nFROM\n  employees e\n  LEFT JOIN departments d ON d.id = e.department_id\nWHERE\n  e.id = 7;",
        ['worker', 'team'],
        [['Jo', null]],
        'Jo has no team assignment. The worker row is preserved.',
      ),
      sample(
        'Manager → team',
        "SELECT\n  e.name AS worker,\n  m.name AS manager,\n  d.name AS team\nFROM\n  employees e\n  LEFT JOIN employees m ON m.id = e.manager_id\n  LEFT JOIN departments d ON d.id = m.department_id\nWHERE\n  e.id = 7;",
        ['worker', 'manager', 'team'],
        [['Jo', 'Grace', 'Operations']],
        'Changing the department reference to m.department_id follows Grace’s assignment to Operations.',
      ),
    ], { sequence: true }),
    check: checkpoint('A directory unexpectedly returns one row per direct report for each manager. Which direction did the join follow?', 0, [
      ['From a manager’s ID to employees who reference that ID', 'Several workers can reference the same manager. Each matching report creates a row.'],
      ['From a worker’s manager ID to the manager’s primary key', 'The primary key identifies at most one manager. That direction alone cannot explain several report rows.'],
    ]),
    prediction: { question: 'Jo has no department but reports to Grace. Which two labels are available on Jo’s directory entry?', sql: 'SELECT e.name, m.name AS manager, d.name AS team\nFROM employees e LEFT JOIN employees m ON m.id = e.manager_id\nLEFT JOIN departments d ON d.id = e.department_id\nWHERE e.id = 7;', columns: ['name','manager','team'], rows: [['Jo','Grace',null]], explanation: 'The two links are independent. Jo’s manager reference resolves to Grace, while the missing department reference leaves team NULL. Try using m.department_id for the last join and explain the new team label.' },
  },
  'insert-returning': {
    opening: 'A new product form leaves attributes blank. Inspect the difference between omitting a field and explicitly sending NULL.',
    sections: [
      [
        'An insert proposes a row and returns the accepted facts',
        'Think of INSERT as two interfaces. The column list says which facts the caller supplies. The table definition says which other values PostgreSQL can supply and which requirements every record must satisfy. Values map positionally to the named columns. A swapped pair of text fields can pass every type check while recording the wrong facts.',
        'Omitting a column requests its default, which can be NULL if no default exists. Explicit NULL supplies a missing value and must itself satisfy the column rules. These produce different outcomes for the catalog’s required JSON attributes.',
      ],
      [
        'Use the stored row as the receipt',
        'RETURNING can expose defaults, generated identifiers and expressions over the new record. The application gets the identity of the row it actually inserted in the same operation. Looking up the largest ID in another statement can pick up another client’s work.',
        'An insert with a fixed primary key generally changes what a retry will do. If the application loses the response, it needs an identity and a conflict policy that distinguish a repeat delivery from a genuinely new record.',
      ],
    ],
    model: model('Inspect the catalog’s default', 'Each case independently proposes a new product. Change only how its attributes are supplied.', [
      sample(
        'Omit attributes',
        "INSERT INTO\n  products (id, name, price)\nVALUES\n  (91, 'Tray', 10)\nRETURNING\n  id,\n  attributes::text AS attributes;",
        ['id', 'attributes'],
        [[91, '{}']],
        'The default supplies an empty JSON object, and RETURNING shows the stored value.',
      ),
      sample(
        'Supply attributes',
        "INSERT INTO\n  products (id, name, price, attributes)\nVALUES\n  (91, 'Tray', 10, '{\"color\":\"blue\"}')\nRETURNING\n  id,\n  attributes ->> 'color' AS color;",
        ['id', 'color'],
        [[91, 'blue']],
        'An explicit object supplies the product-specific color.',
      ),
      rejected(
        'Supply NULL',
        "INSERT INTO products (id, name, price, attributes) VALUES (91, 'Tray', 10, NULL);",
        '23502',
        'The attributes column requires a value.',
        'Explicit NULL does not invoke the default. The NOT NULL rule rejects this proposed row.',
      ),
    ]),
    check: checkpoint('A second insert needs the database-generated ID of the first. How should the application obtain it?', 1, [
      ['Read MAX(id) from the table later', 'Another client can insert a larger ID before the lookup. That result need not identify your record.'],
      ['Request RETURNING id on the first insert', 'The value comes directly from the record this statement stored.'],
    ]),
    prediction: { question: 'This form leaves out attributes. What value does PostgreSQL put in the new catalog record?', sql: "INSERT INTO products (id, name, price)\nVALUES (90, 'Receipt Tray', 12.50)\nRETURNING id, attributes::text AS saved_attributes;", columns: ['id','saved_attributes'], rows: [[90,'{}']], explanation: 'The attributes column has an empty-object default. RETURNING reads the value from the stored record. Reset the database before repeating this insert with ID 90.' },
  },
  update: {
    opening: 'A delivery adds three lamps. The importer loses its response and retries. Will the recorded stock be fifteen or eighteen?',
    sections: [
      [
        'An update combines a target set with a transition',
        'A stock count of fifteen and a delivery of three units can lead to the same final number today. They encode different facts. `SET stock = 15` assigns an observed level. `SET stock = stock + 3` records a movement relative to the value already stored. A replay distinguishes those meanings immediately.',
        'WHERE identifies the target rows. For each target, expressions in SET read that row’s prior values and compute its replacements. Preview the keys and replacement expressions in a SELECT, especially for a batch that could touch more products than intended.',
      ],
      [
        'Verify both the affected population and its new values',
        'RETURNING lets an operator inspect what changed. Zero returned rows often means the target set was empty. A constraint error has a different consequence: a failed statement cannot leave the earlier matching rows partly updated.',
        'Missing information propagates through arithmetic. A delivery of three to a bin with unknown stock leaves the total unknown. Treating the old value as zero is valid only if the business has evidence for that starting count.',
      ],
    ],
    model: model('Replay a delivery message', 'The Desk Lamp starts at 12 units. Compare assignment with addition when the same message arrives twice.', [
      sample(
        'Add once',
        'UPDATE products SET stock = stock + 3 WHERE id = 1 RETURNING stock;',
        ['stock'],
        [[15]],
        'The delivery adds three units to the recorded twelve.',
      ),
      sample(
        'Add twice',
        "UPDATE products\nSET\n  stock = stock + 3\nWHERE\n  id = 1;\n\nUPDATE products\nSET\n  stock = stock + 3\nWHERE\n  id = 1\nRETURNING\n  stock;",
        ['stock'],
        [[18]],
        'The replay reads fifteen as its starting value and records the same delivery again.',
      ),
      sample(
        'Assign twice',
        "UPDATE products\nSET\n  stock = 15\nWHERE\n  id = 1;\n\nUPDATE products\nSET\n  stock = 15\nWHERE\n  id = 1\nRETURNING\n  stock;",
        ['stock'],
        [[15]],
        'A repeated absolute reading still leaves fifteen. This assignment models an absolute stocktake.',
      ),
    ]),
    check: checkpoint('A delivery really is a delta, but the importer may retry. What information would let it recognize a replay?', 0, [
      ['A stable identifier for the delivery event', 'Recording that identity with the stock change lets the system distinguish a repeated event from a second delivery of the same size.'],
      ['The quantity alone', 'Two different shipments can both contain three units. Equal quantities do not establish identity.'],
    ]),
    prediction: { question: 'Both bins receive the same arithmetic expression. Which one ends up with a known count?', sql: 'UPDATE products SET stock = stock + 3 WHERE id IN (4, 6);\nSELECT id, stock FROM products WHERE id IN (4, 6) ORDER BY id;', columns: ['id','stock'], rows: [[4,3],[6,null]], explanation: 'The USB Hub starts at zero and reaches three. Cable Kit starts unknown. The final SELECT checks both stored values in ID order. Run it again on its own to inspect the same two rows without recording another delivery.' },
  },
  delete: {
    opening: 'Support asks to delete a test account named Amira. Two customers share the name and one has paid orders. Resolve the identity before removing a row.',
    sections: [
      [
        'A deletion has consequences along incoming references',
        'Customer 6 is a test account named Amira. Customer 1 is also named Amira and owns real orders. The label identifies a search population, while the primary key identifies the intended account. First select the targets, then inspect the records that still refer to them.',
        'DELETE removes whole rows. A default foreign-key rule can prevent removal of a parent while a child still depends on it. That failure is evidence about an existing relationship. It is a reason to revisit the request before changing the constraint.',
      ],
      [
        'Choose a unit of removal that matches the business action',
        'If an operator is meant to clear an email address, update that one field. If a cancelled order and its lines must be erased together, remove the dependent lines before the order and perform the steps in a transaction. A cascading foreign key would make that removal policy part of the schema.',
        'RETURNING shows values from a departing row. During rehearsal, BEGIN and ROLLBACK let you inspect the affected identities and restore them. Transaction control becomes especially important once an operation touches several tables.',
      ],
    ],
    model: model('Review the Amira deletion', 'Resolve the name, then test deletion of each account independently.', [
      sample(
        'Resolve the name',
        "SELECT id, city FROM customers WHERE name = 'Amira' ORDER BY id;",
        ['id', 'city'],
        [[1, 'Budapest'], [6, 'Paris']],
        'The name alone yields two candidates. Support identified the Paris test account.',
      ),
      rejected(
        'Remove customer 1',
        'DELETE FROM customers WHERE id = 1;',
        '23503',
        'Existing orders reference customer 1.',
        'The foreign key protects order history that still depends on this identity.',
      ),
      sample(
        'Remove customer 6',
        'DELETE FROM customers WHERE id = 6 RETURNING id, name;',
        ['id', 'name'],
        [[6, 'Amira']],
        'Customer 6 has no orders. RETURNING confirms the identity removed by the statement.',
      ),
    ]),
    check: checkpoint('A two-statement cleanup removes order lines, then the parent order. What protects the lines if the parent deletion fails?', 1, [
      ['Using the same WHERE value in both statements', 'Matching the same order ID targets the right records but gives the two writes no shared commit boundary.'],
      ['Executing both changes in one transaction and rolling it back on failure', 'Both changes can share one outcome. A failed parent operation need not leave an order without its original lines.'],
    ]),
    prediction: { question: 'Customers 1 and 6 share a name. Which account is left after the test account is removed?', sql: "DELETE FROM customers WHERE id = 6;\nSELECT id, name FROM customers WHERE name = 'Amira';", columns: ['id','name'], rows: [[1,'Amira']], explanation: 'The deletion matches one stable ID. Customer 1 keeps her account and orders. Run Reset Database in the experiment to restore the removed test record.' },
  },
  upsert: {
    opening: 'The same category arrives in two nightly feeds. Decide who owns the label, what counts as a duplicate and what a replay should do.',
    sections: [
      [
        'A uniqueness rule defines when two submissions refer to one row',
        'A category feed sends ID 4 with a new label. PostgreSQL first attempts the insert. The conflict target identifies the uniqueness rule that can redirect it. A match on that rule gives the statement two versions of the record to reason about: the stored row and the proposed row available through `EXCLUDED`.',
        'The action expresses ownership. A registration feed can keep a locally edited label with DO NOTHING. An authoritative naming feed can replace it with `EXCLUDED.name`. Choose the policy before writing the clause. An unrelated uniqueness violation can still fail the statement.',
      ],
      [
        'Test the second run as carefully as the first',
        'An atomic insert-or-update decision handles a race at a unique key. The resulting assignment still determines what happens on replay. Replacing the label with the supplied label converges to one value. Adding a supplied quantity on every conflict accumulates it repeatedly.',
        'Use a stable business identifier for the conflict target and test an existing ID, a new ID and a collision on another unique field. RETURNING exposes the row actually inserted or updated. A skipped row contributes no receipt.',
      ],
    ],
    model: model('Apply the incoming Outlet label', 'The catalog starts with category 4 named Clearance. Inspect what each feed policy stores.', [
      sample(
        'Register only',
        "INSERT INTO\n  categories\nVALUES\n  (4, 'Outlet')\nON CONFLICT (id) DO NOTHING;\n\nSELECT\n  id,\n  name\nFROM\n  categories\nWHERE\n  id = 4;",
        ['id', 'name'],
        [[4, 'Clearance']],
        'The row already exists, so registration leaves its local label intact.',
      ),
      sample(
        'Refresh label',
        "INSERT INTO\n  categories\nVALUES\n  (4, 'Outlet')\nON CONFLICT (id) DO UPDATE\nSET\n  name = EXCLUDED.name\nRETURNING\n  id,\n  name;",
        ['id', 'name'],
        [[4, 'Outlet']],
        'The stored label is replaced by the proposed one. Repeating this assignment converges to Outlet.',
      ),
      rejected(
        'Different unique key',
        "INSERT INTO categories VALUES (90, 'Clearance') ON CONFLICT (id) DO NOTHING;",
        '23505',
        'The category name already exists.',
        'ID 90 is new. The name uniqueness violation falls outside the specified ID conflict target.',
      ),
    ]),
    check: checkpoint('A refresh job recomputes complete daily revenue. Which conflict action can be replayed safely with the same input?', 1, [
      ['Add the recomputed total to the stored total', 'The input already represents the entire day. Every replay would count the same revenue again.'],
      ['Assign the recomputed total to the stored row', 'The day key selects one record and each replay replaces its value with the same complete total.'],
    ]),
    prediction: { question: 'Category 4 already exists as Clearance. What row would the label feed return on both its first and second run?', sql: "INSERT INTO categories (id, name) VALUES (4, 'Outlet')\nON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name\nRETURNING id, name;", columns: ['id','name'], rows: [[4,'Outlet']], explanation: 'Both runs take the conflict path and assign the same label. Change the action to DO NOTHING after resetting. RETURNING will then have zero rows because the existing category was left alone.' },
  },
} satisfies Record<string, TeachingGuide>
