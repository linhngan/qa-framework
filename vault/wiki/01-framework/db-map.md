# Database map

Tables, columns, keys and links of the course database, read from catalog metadata only. No rows, counts or personal values. Back to the [map](../../_map.md). Rules: [database checks](../../../.claude/rules/30-db-postgres.md) (DB1–DB8).

## Source and limits
- **Database:** `codemify_sandbox`, schema `public`, login role `student_linhngan` (member of `qa_student`).
- **Read at:** 2026-11-15 18:42 UTC (2026-11-16 01:42, UTC+7).
- **Source:** `execute_sql` of the `postgres` MCP server in restricted mode (`.mcp.json`), on the catalogs `pg_class`, `pg_attribute`, `pg_attrdef` and `pg_constraint`. The queries are under [Refresh](#refresh).
- **Scope:** `public` holds 12 tables and no views, the same 12 tables the mentor's matrix approves (rule 30, DB3).
- **Limits:**
  - This is the database's structure, not the application's rules. The API or a form may require a field the database allows to be empty, reject values it accepts, or fill defaults of its own.
  - UNVERIFIED: that the dev site (`APP_ENV=dev`) uses `codemify_sandbox`. Nothing read here links the two.
  - The structure can change. Trust this map only as of the date above; refresh it before relying on it.

## Areas
Every table has the primary key `id integer`, filled by its own sequence (`<table>_id_seq`). "Links to" lists each foreign key: column → table.column, and what happens to this row when the linked row is deleted.

| Area | Table | Columns | Links to | Other rules |
|---|---|---|---|---|
| Blog | [`categories`](#categories) | 5 | — | `slug` unique |
| | [`articles`](#articles) | 11 | `author_id` → `users.id` (cascade); `category_id` → `categories.id` (set null) | `slug` unique; `status` check |
| | [`comments`](#comments) | 6 | `article_id` → `articles.id` (cascade) | — |
| Accounts | [`users`](#users) | 12 | — | `email` unique; `role` check |
| Store catalog | [`products`](#products) | 10 | — | `sku`, `slug` unique; `category`, `price_cents` checks |
| | [`product_variants`](#product_variants) | 5 | `product_id` → `products.id` (cascade) | `sku` unique; `(product_id, label)` unique; `stock` check |
| | [`coupons`](#coupons) | 7 | — | `code` unique; `kind`, `value` checks |
| Cart and checkout | [`carts`](#carts) | 6 | `user_id` → `users.id` (cascade) | `status` check |
| | [`cart_items`](#cart_items) | 5 | `cart_id` → `carts.id` (cascade); `variant_id` → `product_variants.id` (cascade) | `(cart_id, variant_id)` unique; `qty`, `unit_price_cents` checks |
| | [`orders`](#orders) | 18 | `user_id` → `users.id` (set null); `cart_id` → `carts.id` (set null) | `order_number` unique; `status` check |
| | [`order_items`](#order_items) | 7 | `order_id` → `orders.id` (cascade); `variant_id` → `product_variants.id` (set null) | `qty`, `unit_price_cents` checks |
| | [`payments`](#payments) | 6 | `order_id` → `orders.id` (cascade) | `status` check |

**Personal columns** (marked 🔒 below): metadata only. Never select their values (DB4).

## Tables
Columns: Null = the database accepts an empty value (NULL). Default = what the database stores when the column is left out.

### Blog

#### categories
| Column | Type | Null | Default | Key or rule |
|---|---|---|---|---|
| `id` | integer | no | sequence | primary key |
| `name` | text | no | — | |
| `slug` | text | no | — | unique |
| `description` | text | yes | — | |
| `created_at` | timestamptz | no | `now()` | |

#### articles
| Column | Type | Null | Default | Key or rule |
|---|---|---|---|---|
| `id` | integer | no | sequence | primary key |
| `title` | text | no | — | |
| `slug` | text | no | — | unique |
| `excerpt` | text | yes | — | |
| `body` | text | no | — | |
| `cover_image_url` | text | yes | — | |
| `category_id` | integer | yes | — | → `categories.id`, set null |
| `author_id` | integer | no | — | → `users.id`, cascade |
| `status` | text | no | `'draft'` | `draft` or `published` |
| `created_at` | timestamptz | no | `now()` | |
| `updated_at` | timestamptz | no | `now()` | |

#### comments
| Column | Type | Null | Default | Key or rule |
|---|---|---|---|---|
| `id` | integer | no | sequence | primary key |
| `article_id` | integer | no | — | → `articles.id`, cascade |
| `author_name` 🔒 | text | no | — | |
| `author_email` 🔒 | text | yes | — | |
| `body` | text | no | — | |
| `created_at` | timestamptz | no | `now()` | |

### Accounts

#### users
| Column | Type | Null | Default | Key or rule |
|---|---|---|---|---|
| `id` | integer | no | sequence | primary key |
| `email` 🔒 | text | no | — | unique |
| `password_hash` 🔒 | text | no | — | |
| `display_name` 🔒 | text | no | — | |
| `role` | text | no | `'author'` | `admin` or `author` |
| `bio` 🔒 | text | yes | — | |
| `address_line1` 🔒 | text | yes | — | |
| `address_line2` 🔒 | text | yes | — | |
| `city` 🔒 | text | yes | — | |
| `country` 🔒 | text | yes | — | |
| `postal_code` 🔒 | text | yes | — | |
| `created_at` | timestamptz | no | `now()` | |

### Store catalog

#### products
| Column | Type | Null | Default | Key or rule |
|---|---|---|---|---|
| `id` | integer | no | sequence | primary key |
| `sku` | text | no | — | unique |
| `slug` | text | no | — | unique |
| `name` | text | no | — | |
| `description` | text | no | — | |
| `category` | text | no | `'apparel'` | `apparel`, `drinkware`, `stickers` or `accessories` |
| `price_cents` | integer | no | — | ≥ 0 |
| `image_url` | text | yes | — | |
| `active` | boolean | no | `true` | |
| `created_at` | timestamptz | no | `now()` | |

#### product_variants
| Column | Type | Null | Default | Key or rule |
|---|---|---|---|---|
| `id` | integer | no | sequence | primary key |
| `product_id` | integer | no | — | → `products.id`, cascade; unique with `label` |
| `label` | text | no | — | unique with `product_id` |
| `sku` | text | no | — | unique |
| `stock` | integer | no | `0` | ≥ 0 |

#### coupons
| Column | Type | Null | Default | Key or rule |
|---|---|---|---|---|
| `id` | integer | no | sequence | primary key |
| `code` | text | no | — | unique |
| `kind` | text | no | — | `percent` or `fixed` |
| `value` | integer | no | — | > 0 |
| `min_subtotal_cents` | integer | no | `0` | |
| `active` | boolean | no | `true` | |
| `expires_at` | timestamptz | yes | — | |

### Cart and checkout

#### carts
| Column | Type | Null | Default | Key or rule |
|---|---|---|---|---|
| `id` | integer | no | sequence | primary key |
| `user_id` | integer | yes | — | → `users.id`, cascade |
| `session_token` 🔒 | text | yes | — | |
| `coupon_code` | text | yes | — | no link to `coupons` (see below) |
| `status` | text | no | `'open'` | `open`, `ordered` or `abandoned` |
| `created_at` | timestamptz | no | `now()` | |

#### cart_items
| Column | Type | Null | Default | Key or rule |
|---|---|---|---|---|
| `id` | integer | no | sequence | primary key |
| `cart_id` | integer | no | — | → `carts.id`, cascade; unique with `variant_id` |
| `variant_id` | integer | no | — | → `product_variants.id`, cascade |
| `qty` | integer | no | — | > 0 |
| `unit_price_cents` | integer | no | — | ≥ 0 |

#### orders
| Column | Type | Null | Default | Key or rule |
|---|---|---|---|---|
| `id` | integer | no | sequence | primary key |
| `order_number` | text | no | — | unique |
| `user_id` | integer | yes | — | → `users.id`, set null |
| `cart_id` | integer | yes | — | → `carts.id`, set null |
| `email` 🔒 | text | no | — | |
| `status` | text | no | `'pending'` | `pending`, `paid`, `failed`, `cancelled` or `fulfilled` |
| `coupon_code` | text | yes | — | no link to `coupons` (see below) |
| `subtotal_cents` | integer | no | `0` | |
| `discount_cents` | integer | no | `0` | |
| `shipping_cents` | integer | no | `0` | |
| `tax_cents` | integer | no | `0` | |
| `total_cents` | integer | no | `0` | |
| `ship_name` 🔒 | text | yes | — | |
| `ship_address1` 🔒 | text | yes | — | |
| `ship_city` 🔒 | text | yes | — | |
| `ship_country` 🔒 | text | yes | — | |
| `ship_postal` 🔒 | text | yes | — | |
| `created_at` | timestamptz | no | `now()` | |

#### order_items
| Column | Type | Null | Default | Key or rule |
|---|---|---|---|---|
| `id` | integer | no | sequence | primary key |
| `order_id` | integer | no | — | → `orders.id`, cascade |
| `variant_id` | integer | yes | — | → `product_variants.id`, set null |
| `name_snapshot` | text | no | — | |
| `variant_label` | text | yes | — | |
| `qty` | integer | no | — | > 0 |
| `unit_price_cents` | integer | no | — | ≥ 0 |

#### payments
| Column | Type | Null | Default | Key or rule |
|---|---|---|---|---|
| `id` | integer | no | sequence | primary key |
| `order_id` | integer | no | — | → `orders.id`, cascade |
| `status` | text | no | — | `approved`, `declined` or `error` |
| `card_last4` 🔒 | text | yes | — | |
| `mock_ref` | text | yes | — | |
| `created_at` | timestamptz | no | `now()` | |

## Relationships

### Traced example: an article's category
- Child column: `articles.category_id`, integer, may be empty.
- Parent column: `categories.id`, integer, never empty, primary key of `categories`.
- Link: foreign key `articles_category_id_fkey`, `ON DELETE SET NULL`. The types match.

In plain words: an article belongs to at most one category, and a category can have many articles. An article may also have no category. Deleting a category keeps its articles and empties their category. Compare `comments.article_id` → `articles.id` (cascade): deleting an article deletes its comments too.

### Not linked by the database
- `carts.coupon_code` and `orders.coupon_code` are plain text with no foreign key to `coupons.code`. The database accepts a code that matches no coupon; only the application can refuse it.
- `products.category` is a fixed list of text values, unrelated to the blog's `categories` table.

## Nullable columns: guided practice
NULL means no value is stored. It is not the empty string `''` and not `0`, and it never equals anything, not even another NULL (test it with `IS NULL`, not `= NULL`). A NOT NULL column with a default, such as `articles.status`, is never empty: left out, it gets `'draft'`.

| Column | What empty means in storage | Test-data choice to review against the requirement |
|---|---|---|
| `articles.category_id` | The article has no category. Also set automatically when its category is deleted (set null). | An article without a category: should it appear in the blog list and the category filter, or must every article have one? |
| `articles.excerpt` | No excerpt stored. `''` would be a different, stored value. | Omit the excerpt or send `""`: which does the requirement accept, and what should the list card show? |
| `coupons.expires_at` | No expiry date stored. Whether that means "never expires" is the application's decision. | A coupon without an expiry date: does the requirement call it valid forever, and may the API create one? |

The database accepting NULL does not prove the API or the form accepts an empty field. Check each choice against the requirement and the API before using it as test data.

## Refresh
1. Describe the session and get approval (rule 30, DB6). Metadata only: no rows, no counts, no personal values.
2. Run these three queries through `execute_sql` of the restricted `postgres` server:

   ```sql
   -- Tables and views in public
   SELECT c.relname AS table_name, c.relkind, now() AS read_at
   FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
   WHERE n.nspname = 'public' AND c.relkind IN ('r','p','v','m')
   ORDER BY c.relname;

   -- Columns: type, nullability, default
   SELECT c.relname AS tbl, a.attnum AS pos, a.attname AS col,
          format_type(a.atttypid, a.atttypmod) AS type,
          NOT a.attnotnull AS nullable,
          pg_get_expr(d.adbin, d.adrelid) AS default_expr
   FROM pg_attribute a
   JOIN pg_class c ON c.oid = a.attrelid
   JOIN pg_namespace n ON n.oid = c.relnamespace
   LEFT JOIN pg_attrdef d ON d.adrelid = a.attrelid AND d.adnum = a.attnum
   WHERE n.nspname = 'public' AND c.relkind = 'r' AND a.attnum > 0 AND NOT a.attisdropped
   ORDER BY c.relname, a.attnum;

   -- Primary keys, foreign keys, unique and check rules
   SELECT conrelid::regclass AS tbl, conname, contype,
          pg_get_constraintdef(oid) AS definition
   FROM pg_constraint
   WHERE connamespace = 'public'::regnamespace AND contype IN ('p','f','u','c')
   ORDER BY conrelid::regclass::text, contype, conname;
   ```

3. Compare every table with this map: names, column order, types, Null, defaults, keys and rules. Update what changed, plus **Read at** and the scope line under Source.
4. Run `npm run vault:validate`.
