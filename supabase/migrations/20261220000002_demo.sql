-- Demo database for the app's "Demo database (Postgres)" option: made-up shop data,
-- queried only through the demo-sql function, logged in as a role that can read nothing else.
create schema demo;
revoke all on schema demo from public, anon, authenticated;

create table demo.customers (id int primary key, name text not null, country text not null, signup_date date not null);
create table demo.products (id int primary key, name text not null, category text not null, price numeric(10, 2) not null);
create table demo.orders (
  id int primary key,
  customer_id int not null references demo.customers,
  product_id int not null references demo.products,
  order_date date not null,
  quantity int not null
);

select setseed(0.42); -- same data on every install

insert into demo.customers
select i,
  (array['Ana','Ben','Chen','Dana','Eli','Fatima','Goran','Hana','Ivan','Julia','Kofi','Lena','Mateo','Nora','Omar','Priya','Quinn','Rosa','Sven','Tara'])[1 + floor(random() * 20)::int]
    || ' ' || (array['Smith','Garcia','Kim','Müller','Rossi','Silva','Novak','Tanaka','Okafor','Dubois','Larsen','Patel'])[1 + floor(random() * 12)::int],
  (array['US','US','US','UK','UK','Germany','France','Brazil','Japan','India','Canada','Australia'])[1 + floor(random() * 12)::int],
  date '2022-06-01' + floor(random() * 1200)::int
from generate_series(1, 2000) i;

insert into demo.products
select row_number() over (order by c.ord, n.ord)::int, n.noun, c.category,
  round((c.lo + random() * (c.hi - c.lo))::numeric, 2)
from (values
  (1, 'Electronics', 25, 450, array['Headphones','Speaker','Monitor','Keyboard','Mouse','Webcam','Charger','Tablet','Router','Smartwatch']),
  (2, 'Furniture',   60, 900, array['Desk','Office chair','Bookshelf','Sofa','Coffee table','Wardrobe','Bed frame','Dresser','Bar stool','Side table']),
  (3, 'Office',       2,  40, array['Notebook','Pen set','Stapler','Desk lamp','Folder pack','Sticky notes','Whiteboard','Planner','Paper ream','Label maker']),
  (4, 'Kitchen',      8, 300, array['Coffee maker','Blender','Knife set','Frying pan','Kettle','Toaster','Cutting board','Mixing bowls','Air fryer','Mug set']),
  (5, 'Outdoor',     10, 500, array['Tent','Sleeping bag','Backpack','Camping stove','Lantern','Hammock','Water bottle','Hiking poles','Cooler','Folding chair'])
) c(ord, category, lo, hi, nouns),
unnest(c.nouns) with ordinality n(noun, ord);

-- Busier customers and a stronger fourth quarter, so there are patterns to find.
insert into demo.orders
select o.i, o.c, o.p, greatest(cu.signup_date, o.d), o.q
from (
  select i,
    1 + floor(power(random(), 2) * 2000)::int c,
    1 + floor(random() * 50)::int p,
    case when random() < 0.2
      then make_date(2023 + floor(random() * 3)::int, 10 + floor(random() * 3)::int, 1 + floor(random() * 28)::int)
      else date '2023-01-01' + floor(random() * 1096)::int end d,
    1 + floor(power(random(), 3) * 5)::int q
  from generate_series(1, 30000) i
) o join demo.customers cu on cu.id = o.c;

-- The login demo-sql uses. Its random password is made here and kept in a schema only the
-- server's own database user can read, so nobody has to see or copy it.
create schema private;
revoke all on schema private from public, anon, authenticated;
create table private.demo_login (password text not null);
do $$
declare pw text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  execute format('create role analyst_readonly login password %L connection limit 10', pw);
  insert into private.demo_login values (pw);
end $$;
grant usage on schema demo to analyst_readonly;
grant select on all tables in schema demo to analyst_readonly;
alter role analyst_readonly set default_transaction_read_only = on;
alter role analyst_readonly set statement_timeout = '5s';
alter role analyst_readonly set search_path = demo;
