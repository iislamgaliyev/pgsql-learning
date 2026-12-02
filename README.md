# pgsql-learning

Learn PostgreSQL by writing SQL. This browser course includes 30 lessons across 10 chapters, 60 graded exercises, and 300 quiz questions. Data types and table creation follow SQL syntax. The learning map shows prerequisites and unlocks new topics as you pass their exercises and quizzes. Choose **Preview anyway** on a locked topic to read ahead and run the examples.

Every lesson opens with three learning outcomes and follows six sections. **Concept** defines the feature and its vocabulary, explains the rule PostgreSQL applies, and illustrates it with a short, self-contained SQL example. Expand **Explain the SQL** to check your interpretation. **Why** examines a decision from four professional perspectives. **Use case** sets a Northwind Traders assignment and identifies the grain and keys of its source tables. Open the worked case there to explore an additional dataset interactively. **Try it** gives you two editable PostgreSQL examples with results to compare. **Pitfalls** pairs a mistake with a diagnostic and a reasoning check. **Challenge** brings together the graded SQL exercises, ten-question quiz and optional LeetCode practice. LeetCode work can be marked solved independently of the lesson grade.

Choose **Guide** in the main navigation or open `#/guide` for the learner instructions. The guide walks through a lesson, explains how SQL submissions and quizzes are graded, and shows how to unlock topics and resume later.

## Study by role

Choose **Study by role** on the welcome page or map for an application developer, data architect, business analyst or data engineer reading sequence. Each of the 30 core lessons includes a professional decision with four selectable perspectives. Each role ends in a two-part SQL workshop with its own starter, worked investigation, result table and explanation. Workshops are optional and ungraded. The curriculum review explains the module revisions, the specialist paths and the proposed server-based topics. [Curriculum review](CURRICULUM.md)

## Run locally

Use Node 24 LTS and npm. Node 22.12 or later in the 22 line also works.

```sh
npm ci
npm run dev
```

Open the URL Vite prints. The SQL playground lets you experiment with Commerce, Workplace, Campus, Library, and Northwind Traders data.

## LeetCode practice and homework

Open **Practice → LeetCode SQL** to browse 323 problems by chapter and lesson. The November 24, 2026 snapshot includes 113 Easy, 144 Medium and 66 Hard problems. Filter by difficulty, Free or Premium access, and solved status. You can also search by lesson, problem title or number. Each problem has one primary lesson in the catalog. Individual lessons recommend selected problems with homework prompts. [LeetCode Database catalog](https://leetcode.com/problemset/database/)

Solve the problem on LeetCode, then choose **Mark solved** in the catalog or lesson. Select **Solved** on that problem to undo. This personal checklist is saved in the browser and included in the dashboard, Settings backup, import and reset. Course unlocks use the built-in graded exercises and quiz.

Choose **Playground homework** for local PostgreSQL assignments on topics such as JSONB and transaction control. Each brief opens with its dataset and starting query.

## Practice with Northwind Traders

Each of the 30 lessons has a pair of Northwind examples. Both editors keep their SQL and results as you switch between them during a visit. Examples that modify data wrap the changes in a transaction and roll them back. For further practice, choose **Northwind Traders** in the standalone SQL playground. Five guided investigations cover stock valuation, late shipments, invoice discounts, inactive customers and price ranking. Start by inspecting the rows, edit the query to answer the brief, then open the worked answer to compare your reasoning.

The local PostgreSQL adaptation includes all rows from five Northwind tables, with selected columns, snake-case names, typed dates and decimal prices. It includes 8 categories, 77 products, 91 customers, 830 orders and 2,155 line items. The original SQL Server sample and its MIT notice are credited in the bundled fixture. [Microsoft Northwind sample](https://github.com/microsoft/sql-server-samples/tree/master/samples/databases/northwind-pubs)

## Verify and build

```sh
npm test
npx playwright install chromium webkit
npm run build
npm run test:e2e
npm run preview
```

Vitest covers curriculum data, progress, and actual PostgreSQL execution. Playwright serves the production build under `/pgsql-learning/` and runs the learner journeys in Chromium and mobile WebKit.

## Deploy

This repository is configured for the GitHub Pages project path `/pgsql-learning/`. React Router uses hash URLs, so lesson links such as `#/lesson/relational-tables` work on static hosting.

1. In the GitHub repository, open **Settings → Pages** and select **GitHub Actions** as the source.
2. Push or merge the workflow into `main`. On each push, **Deploy to GitHub Pages** installs dependencies, runs the test suite, and publishes the compiled `dist/` folder. You can also run the workflow manually from **Actions** on `main`.
3. Open the link in the successful deployment and run a query in the playground to verify PostgreSQL starts.

[GitHub Pages publishing settings](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## SQL and progress

PGlite runs PostgreSQL in dedicated Web Workers with in-memory fixtures. Each worked example, practice exercise, and playground session has its own database. **Run Query** runs the current SQL in that scratch session. **Check Answer** runs the submitted SQL and a reference solution on fresh databases, so scratch changes cannot affect grading. Resetting a database restores its fixtures and keeps the SQL draft.

The application stores progress, quiz attempts, passed exercises, SQL drafts, and the theme in versioned browser storage under `pgsql-learning:v1`. Lessons require all of their exercises and at least 8 correct answers on the 10-question quiz. Use **Review answers** after submitting to see explanations one at a time. Export a JSON backup in **Settings** before clearing browser data or moving to a different browser.

## Add content

1. Add the topic and its prerequisites to the appropriate chapter in `src/content/curriculum.ts`. New prerequisites must appear earlier in the manifest.
2. Add the lesson to its difficulty module under `src/content/`. Write observable outcomes in the curriculum entry. Author a theory-first concept with a definition, named terms, an operating rule, and SQL that works on an empty database with its interpretation. Add the applied opening question, model, SQL cases with expected rows or SQLSTATE, and an ungraded checkpoint with feedback for each choice in `src/content/guides/`. Add a runnable prediction with its expected columns and rows on a fresh fixture, a worked example, two exercises, and ten quiz questions with answer explanations. Use unique lesson and exercise IDs. In `src/content/northwind-lessons.ts`, add the use case, a diagnostic and two repeatable examples with expected result columns and rows or a plan relation. In `src/content/decisions.ts`, explain the professional decision and its consequences.
3. Reuse a dataset from `src/content/datasets.ts` or add an ID, fixture SQL, variant SQL, and playground examples. Put NULLs, ties, and duplicate values where they help teach the concept.
4. For each query exercise, include a reference answer and specify whether order or column names are required. For a write exercise, add trusted queries that inspect the expected table or catalog state. Mark an exercise’s variant as `false` only where a second fixture would provide no useful coverage.
5. Maintain titles, official slugs, difficulty, Premium access and primary lessons in `src/content/leetcode.ts`. Refresh metadata from LeetCode’s public `questionList` with `categorySlug: "database"`, paging to `totalNum`. Update the snapshot counts in the catalog test and README when the list changes. Use `src/content/extra-practice.ts` for lesson recommendations, playground assignments and homework prompts.
6. Run `npm test` to check curriculum references and execute every example and reference answer against real PostgreSQL.

## Limits and content roadmap

The SQL engine requires a modern browser with WebAssembly, module workers, BroadcastChannel, and Web Locks in a secure context. Localhost works for development. The engine loads on first use and its data is temporary. The application requires access to its static assets and does not include an offline service worker.

PGlite exposes a single connection in each practice database. The transaction lesson covers transaction control with SQL and explains concurrent visibility without simulating multiple clients connected to a shared server. In-browser exercise grading is designed for learning and feedback.

Planned topics include PostgreSQL arrays, advanced date and time functions, deeper EXPLAIN analysis, isolation levels, and additional employee and customer analytics projects.

See [ARCHITECTURE.md](ARCHITECTURE.md) for the application design.

## Visual database modeler

Open **Playground → Visual modeler** to design a schema. Choose **New model** to start with a blank subject or an editable **Library lending**, **Online shop**, **Course enrollment**, or **Project tracker** preset. Each new design is a separate model saved in this browser.

Select a table name to edit its columns, types and primary key. Drag its grip or use the grip’s arrow keys to move it. Select a primary-key icon and then a highlighted foreign-key column, or choose **Connect tables** to create a compatible column. A connecting line shows the referenced and referencing ends. A bridge table models a many-to-many relationship using two foreign keys.

Choose a relationship and **Try this join** to compare LEFT and INNER JOIN on generated sample records in the browser’s PostgreSQL engine. The editor also accepts your own queries. **PostgreSQL schema** exposes the DDL and a SQL download. Named designs and diagram positions are stored separately from course progress. Scratch rows and SQL edits stay in the SQL lab session.
