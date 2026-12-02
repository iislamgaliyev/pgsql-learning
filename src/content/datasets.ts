import { northwindCases } from './northwind'
import type { DatasetId } from './types'

export interface Dataset {
  id: DatasetId
  name: string
  description: string
  sql: string | (() => Promise<string>)
  variantSql: string
  examples: { title: string; sql: string }[]
}

export function fixtureSql(dataset: Pick<Dataset, 'sql'>) {
  return typeof dataset.sql === 'string' ? dataset.sql : dataset.sql()
}

export const datasets = {
  northwind: {
    id: 'northwind', name: 'Northwind Traders', description: 'Explore 830 orders, 2,155 order lines, 91 customers and 77 products in a five-table PostgreSQL adaptation of Microsoft’s sample database.',
    sql: () => import('./fixtures/northwind.sql?raw').then(module => module.default),
    variantSql: '', examples: northwindCases,
  },
  shop: {
    id: 'shop', name: 'Commerce', description: 'A product catalog, customers, and order lines with discounts, ties, and missing information.',
    sql: `
CREATE TABLE categories (id integer PRIMARY KEY, name text NOT NULL UNIQUE);
CREATE TABLE products (
  id integer PRIMARY KEY, name text NOT NULL UNIQUE, category_id integer REFERENCES categories(id),
  price numeric(8,2) NOT NULL CHECK (price >= 0), stock integer CHECK (stock >= 0),
  attributes jsonb NOT NULL DEFAULT '{}'
);
CREATE TABLE customers (id integer PRIMARY KEY, name text NOT NULL, city text, email text UNIQUE);
CREATE TABLE orders (
  id integer PRIMARY KEY, customer_id integer NOT NULL REFERENCES customers(id),
  status text NOT NULL CHECK (status IN ('paid', 'draft', 'cancelled')), placed_on date NOT NULL
);
CREATE TABLE order_items (
  order_id integer REFERENCES orders(id), product_id integer REFERENCES products(id),
  quantity integer NOT NULL CHECK (quantity > 0), unit_price numeric(8,2) NOT NULL,
  PRIMARY KEY (order_id, product_id)
);
INSERT INTO categories VALUES (1,'Accessories'),(2,'Furniture'),(3,'Displays'),(4,'Clearance');
INSERT INTO products VALUES
  (1,'Desk Lamp',1,45,12,'{"color":"black","tags":["desk","lighting"]}'),
  (2,'Standing Desk',2,350,4,'{"color":"oak","tags":["desk"]}'),
  (3,'Office Chair',2,175,8,'{"color":"black","ergonomic":true}'),
  (4,'USB Hub',1,29,0,'{"ports":4}'),
  (5,'Monitor',3,175,7,'{"color":"black","inches":27}'),
  (6,'Cable Kit',1,15,NULL,'{"tags":["desk","cables"]}'),
  (7,'pad',NULL,15,30,'{"color":"blue"}'),
  (8,'Display Arm',3,100,2,'{"color":"black"}');
INSERT INTO customers VALUES
  (1,'Amira','Budapest','amira@example.test'),(2,'Luca','Rome','luca@example.test'),
  (3,'Kai',NULL,NULL),(4,'Nora','Budapest','nora@example.test'),
  (5,'Tariq','Paris',NULL),(6,'Amira','Paris',NULL);
INSERT INTO orders VALUES
  (101,1,'paid','2025-03-01'),(102,2,'paid','2025-03-01'),(103,1,'paid','2025-03-02'),
  (104,3,'draft','2025-03-01'),(105,3,'cancelled','2025-03-02'),(106,4,'paid','2025-03-02'),
  (107,5,'paid','2025-03-03'),(108,2,'paid','2025-03-03');
INSERT INTO order_items VALUES
  (101,1,2,40),(101,4,1,29),(102,3,1,175),(103,2,1,325),
  (104,5,2,170),(105,6,2,15),(106,5,1,175),(107,6,3,15),(108,8,1,100);
`,
    variantSql: `
INSERT INTO products VALUES (9,'Mat',NULL,101,NULL,'{"color":"black","tags":["desk"]}');
INSERT INTO customers VALUES (7,'Mira','Rome',NULL),(8,'Ola',NULL,NULL);
INSERT INTO orders VALUES (109,7,'paid','2025-03-01'),(110,1,'draft','2025-03-04');
INSERT INTO order_items VALUES (109,9,2,93),(110,2,2,350);
UPDATE products SET price = 99 WHERE id = 1;
`,
    examples: [
      { title: 'Browse the catalog', sql: 'SELECT id, name, price FROM products ORDER BY id;' },
      { title: 'Find expensive products', sql: 'SELECT name, price FROM products WHERE price > 100 ORDER BY price DESC, id;' },
      { title: 'Calculate paid revenue', sql: "SELECT SUM(i.quantity * i.unit_price) AS paid_revenue\nFROM orders AS o JOIN order_items AS i ON i.order_id = o.id\nWHERE o.status = 'paid';" },
    ],
  },
  people: {
    id: 'people', name: 'Workplace', description: 'Employees, departments, pay bands, and a management hierarchy.',
    sql: `
CREATE TABLE departments (id integer PRIMARY KEY, name text NOT NULL UNIQUE);
CREATE TABLE employees (
  id integer PRIMARY KEY, name text NOT NULL, department_id integer REFERENCES departments(id),
  manager_id integer REFERENCES employees(id), salary numeric(10,2) NOT NULL, hired_on date NOT NULL
);
CREATE TABLE pay_bands (code text PRIMARY KEY, min_salary numeric NOT NULL, max_salary numeric NOT NULL);
INSERT INTO departments VALUES (1,'Engineering'),(2,'Operations'),(3,'Sales'),(4,'Research');
INSERT INTO employees VALUES (1,'Ada',1,NULL,105000,'2020-02-14'),(2,'Grace',2,NULL,95000,'2021-01-18');
INSERT INTO employees VALUES
  (3,'Lin',1,1,90000,'2022-03-01'),(4,'Sam',1,1,90000,'2022-03-01'),
  (5,'Ravi',2,2,75000,'2023-08-01'),(6,'Inez',3,NULL,80000,'2022-04-03'),
  (7,'Jo',NULL,2,70000,'2024-09-01'),(8,'Lee',3,6,68000,'2024-11-07');
INSERT INTO pay_bands VALUES ('A',0,75000),('B',75000,95000),('C',95000,200000);
`,
    variantSql: "INSERT INTO employees VALUES (9,'Zoe',1,3,105000,'2024-08-01'),(10,'Zed',NULL,NULL,68000,'2024-12-01'); INSERT INTO departments VALUES (5,'Field Services');",
    examples: [{ title: 'Browse employees', sql: 'SELECT name, department_id, salary FROM employees ORDER BY id;' }],
  },
  school: {
    id: 'school', name: 'Campus', description: 'Students and courses linked through enrollments, with ungraded work and courses without students.',
    sql: `
CREATE TABLE students (id integer PRIMARY KEY, name text NOT NULL, cohort text);
CREATE TABLE courses (id integer PRIMARY KEY, title text NOT NULL UNIQUE, credits integer NOT NULL CHECK (credits > 0));
CREATE TABLE enrollments (
  student_id integer REFERENCES students(id), course_id integer REFERENCES courses(id),
  grade integer CHECK (grade BETWEEN 0 AND 100), PRIMARY KEY (student_id, course_id)
);
INSERT INTO students VALUES (1,'Eli','2025'),(2,'Sana','2025'),(3,'Paz','2024'),(4,'Miki',NULL),(5,'Bea','2024');
INSERT INTO courses VALUES (1,'Databases',4),(2,'Statistics',3),(3,'History',3),(4,'Networking',4);
INSERT INTO enrollments VALUES (1,1,88),(1,2,92),(2,1,88),(3,1,NULL),(3,3,80),(4,2,92);
`,
    variantSql: "INSERT INTO students VALUES (6,'Remy','2025'); INSERT INTO enrollments VALUES (6,1,97),(6,4,NULL);",
    examples: [{ title: 'Inspect grades', sql: 'SELECT * FROM enrollments ORDER BY student_id, course_id;' }],
  },
  library: {
    id: 'library', name: 'Library', description: 'Authors and books with an unpublished title and books that share a publication year.',
    sql: `
CREATE TABLE authors (id integer PRIMARY KEY, name text NOT NULL);
CREATE TABLE books (
  id integer PRIMARY KEY, title text NOT NULL, author_id integer REFERENCES authors(id),
  published_year integer, copies integer NOT NULL CHECK (copies >= 0)
);
INSERT INTO authors VALUES (1,'Mina Park'),(2,'Luis Vera'),(3,'Asha Devi'),(4,'Iris Cook');
INSERT INTO books VALUES
  (1,'River Atlas',1,2021,5),(2,'Light Steps',2,2022,2),(3,'Stone Signals',1,2022,2),
  (4,'Quiet Orchard',3,NULL,0),(5,'Anonymous Letters',NULL,2020,1),(6,'Field Notes',3,2023,4);
`,
    variantSql: "INSERT INTO books VALUES (7,'Late Arrival',2,2023,4),(8,'New Map',1,NULL,0);",
    examples: [{ title: 'Browse the books', sql: 'SELECT title, published_year, copies FROM books ORDER BY id;' }],
  },
} satisfies Record<DatasetId, Dataset>
