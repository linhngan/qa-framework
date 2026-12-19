# Database map

Structure of the course database, grouped by application area. Back to the [map](../../_map.md). Access rules: [rule 30](../../../.claude/rules/30-db-postgres.md).

## Source
- **Server:** the `postgres` MCP server in `.mcp.json`, restricted mode (rule 30, DB1).
- **Database and schema:** `codemify_sandbox`, schema `public`. Only the 12 approved tables (rule 30, DB3 and DB5).
- **Read:** 2026-12-18 19:04:58 UTC through `execute_sql`, from `information_schema.columns` and `pg_constraint` (queries under [Refresh](#refresh)).
- **Metadata only.** No rows, sample values or personal data were read. Columns marked *personal* or *secret* are listed by name only; never select their values (rule 30, DB4).
- **Not shown:** indexes, triggers, row-level security, row counts, and what the API accepts. A column the database allows empty may still be rejected by the API, and the reverse.

## Overview
12 tables, 98 columns, 12 foreign keys. Every `id` is an `integer` primary key filled from its own sequence (`<table>_id_seq`). Every `created_at` is `timestamptz`, not empty, default `now()`.

| Area | Table | Columns | Links to (foreign keys) | Unique |
|---|---|---|---|---|
| Accounts | [users](#users) | 12 | — | `email` |
| Blog | [categories](#categories) | 5 | — | `slug` |
| Blog | [articles](#articles) | 11 | `author_id` → users (cascade), `category_id` → categories (set null) | `slug` |
| Blog | [comments](#comments) | 6 | `article_id` → articles (cascade) | — |
| Store catalog | [products](#products) | 10 | — | `sku`, `slug` |
| Store catalog | [product_variants](#product_variants) | 5 | `product_id` → products (cascade) | `sku`; (`product_id`, `label`) |
| Store cart and checkout | [carts](#carts) | 6 | `user_id` → users (cascade) | — |
| Store cart and checkout | [cart_items](#cart_items) | 5 | `cart_id` → carts (cascade), `variant_id` → product_variants (cascade) | (`cart_id`, `variant_id`) |
| Store cart and checkout | [coupons](#coupons) | 7 | — | `code` |
| Store cart and checkout | [orders](#orders) | 18 | `user_id` → users (set null), `cart_id` → carts (set null) | `order_number` |
| Store cart and checkout | [order_items](#order_items) | 7 | `order_id` → orders (cascade), `variant_id` → product_variants (set null) | — |
| Store cart and checkout | [payments](#payments) | 6 | `order_id` → orders (cascade) | — |

**Cascade:** deleting the referenced row also deletes this row. **Set null:** this row stays and the link becomes empty.

Links that look expected but do not exist:
- `carts.coupon_code` and `orders.coupon_code` are plain text with no foreign key to `coupons.code`.
- `products.category` is a fixed text list, not a link to the blog's `categories` table.

**In plain language:** every comment must point to an existing article (`comments.article_id` cannot be empty). When the article is deleted, PostgreSQL deletes its comments too. A test that deletes its own article therefore also removes its own comments, and nothing else.

## Accounts

### users
| Column | Type | Empty allowed | Default | Notes |
|---|---|---|---|---|
| id | integer | no | sequence | primary key |
| email | text | no | — | unique; *personal* |
| password_hash | text | no | — | *secret*; never select |
| display_name | text | no | — | *personal* |
| role | text | no | `'author'` | check: `admin` or `author` |
| bio | text | yes | — | |
| address_line1 | text | yes | — | *personal* |
| address_line2 | text | yes | — | *personal* |
| city | text | yes | — | *personal* |
| country | text | yes | — | *personal* |
| postal_code | text | yes | — | *personal* |
| created_at | timestamptz | no | `now()` | |

## Blog

### categories
| Column | Type | Empty allowed | Default | Notes |
|---|---|---|---|---|
| id | integer | no | sequence | primary key |
| name | text | no | — | |
| slug | text | no | — | unique |
| description | text | yes | — | |
| created_at | timestamptz | no | `now()` | |

### articles
Blog posts. Owner: `author_id` → users. Category: `category_id` → categories.

| Column | Type | Empty allowed | Default | Notes |
|---|---|---|---|---|
| id | integer | no | sequence | primary key |
| title | text | no | — | |
| slug | text | no | — | unique |
| excerpt | text | yes | — | |
| body | text | no | — | |
| cover_image_url | text | yes | — | |
| category_id | integer | yes | — | → categories.id, set null when the category is deleted |
| author_id | integer | no | — | → users.id, cascade |
| status | text | no | `'draft'` | check: `draft` or `published` |
| created_at | timestamptz | no | `now()` | |
| updated_at | timestamptz | no | `now()` | |

### comments
Guest comments. There is no user column: a comment is not linked to a login.

| Column | Type | Empty allowed | Default | Notes |
|---|---|---|---|---|
| id | integer | no | sequence | primary key |
| article_id | integer | no | — | → articles.id, cascade |
| author_name | text | no | — | *personal* |
| author_email | text | yes | — | *personal*; no format check in the database |
| body | text | no | — | |
| created_at | timestamptz | no | `now()` | |

## Store catalog

### products
| Column | Type | Empty allowed | Default | Notes |
|---|---|---|---|---|
| id | integer | no | sequence | primary key |
| sku | text | no | — | unique |
| slug | text | no | — | unique |
| name | text | no | — | |
| description | text | no | — | |
| category | text | no | `'apparel'` | check: `apparel`, `drinkware`, `stickers` or `accessories` |
| price_cents | integer | no | — | check: ≥ 0 |
| image_url | text | yes | — | |
| active | boolean | no | `true` | |
| created_at | timestamptz | no | `now()` | |

### product_variants
| Column | Type | Empty allowed | Default | Notes |
|---|---|---|---|---|
| id | integer | no | sequence | primary key |
| product_id | integer | no | — | → products.id, cascade; unique together with `label` |
| label | text | no | — | |
| sku | text | no | — | unique |
| stock | integer | no | `0` | check: ≥ 0 |

## Store cart and checkout

### carts
| Column | Type | Empty allowed | Default | Notes |
|---|---|---|---|---|
| id | integer | no | sequence | primary key |
| user_id | integer | yes | — | → users.id, cascade |
| session_token | text | yes | — | *secret*; never select |
| coupon_code | text | yes | — | no foreign key |
| status | text | no | `'open'` | check: `open`, `ordered` or `abandoned` |
| created_at | timestamptz | no | `now()` | |

### cart_items
| Column | Type | Empty allowed | Default | Notes |
|---|---|---|---|---|
| id | integer | no | sequence | primary key |
| cart_id | integer | no | — | → carts.id, cascade; unique together with `variant_id` |
| variant_id | integer | no | — | → product_variants.id, cascade |
| qty | integer | no | — | check: > 0 |
| unit_price_cents | integer | no | — | check: ≥ 0 |

### coupons
| Column | Type | Empty allowed | Default | Notes |
|---|---|---|---|---|
| id | integer | no | sequence | primary key |
| code | text | no | — | unique |
| kind | text | no | — | check: `percent` or `fixed` |
| value | integer | no | — | check: > 0 |
| min_subtotal_cents | integer | no | `0` | |
| active | boolean | no | `true` | |
| expires_at | timestamptz | yes | — | |

### orders
| Column | Type | Empty allowed | Default | Notes |
|---|---|---|---|---|
| id | integer | no | sequence | primary key |
| order_number | text | no | — | unique |
| user_id | integer | yes | — | → users.id, set null |
| cart_id | integer | yes | — | → carts.id, set null |
| email | text | no | — | *personal* |
| status | text | no | `'pending'` | check: `pending`, `paid`, `failed`, `cancelled` or `fulfilled` |
| coupon_code | text | yes | — | no foreign key |
| subtotal_cents | integer | no | `0` | |
| discount_cents | integer | no | `0` | |
| shipping_cents | integer | no | `0` | |
| tax_cents | integer | no | `0` | |
| total_cents | integer | no | `0` | |
| ship_name | text | yes | — | *personal* |
| ship_address1 | text | yes | — | *personal* |
| ship_city | text | yes | — | *personal* |
| ship_country | text | yes | — | *personal* |
| ship_postal | text | yes | — | *personal* |
| created_at | timestamptz | no | `now()` | |

### order_items
| Column | Type | Empty allowed | Default | Notes |
|---|---|---|---|---|
| id | integer | no | sequence | primary key |
| order_id | integer | no | — | → orders.id, cascade |
| variant_id | integer | yes | — | → product_variants.id, set null |
| name_snapshot | text | no | — | |
| variant_label | text | yes | — | |
| qty | integer | no | — | check: > 0 |
| unit_price_cents | integer | no | — | check: ≥ 0 |

### payments
| Column | Type | Empty allowed | Default | Notes |
|---|---|---|---|---|
| id | integer | no | sequence | primary key |
| order_id | integer | no | — | → orders.id, cascade |
| status | text | no | — | check: `approved`, `declined` or `error` |
| card_last4 | text | yes | — | *personal* |
| mock_ref | text | yes | — | |
| created_at | timestamptz | no | `now()` | |

## Empty columns and test data
In storage, "empty" means NULL: no value at all. NULL is not `0` and not the empty string `''`. A text column that allows empty values accepts both NULL and `''`; the database does not tell them apart for you. Database nullability does not prove what the API accepts: the requirement and the API contract set the expected behaviour.

| Column | NULL means | Test-data choice to review against the requirement |
|---|---|---|
| `articles.category_id` | the article has no category; also set automatically when its category is deleted | Create a test article with or without a category? The category filter needs one; the API contract decides whether it is required. |
| `comments.author_email` | the commenter gave no email | Omit it, send `null` or send `""`? The database stores all three; the comment validation requirement decides which the API must reject. |
| `articles.excerpt` | the article has no summary | Cover an article without an excerpt only if the requirement mentions it. |

## Refresh
1. Get approval for the database session (rule 30, DB6).
2. Run these two read-only queries through the restricted `postgres` server:
   ```sql
   SELECT table_name, ordinal_position AS pos, column_name, data_type, udt_name,
          character_maximum_length AS max_len, is_nullable, column_default, now() AS read_at
   FROM information_schema.columns
   WHERE table_schema = 'public'
     AND table_name = ANY (ARRAY['articles','categories','comments','products','product_variants','coupons',
       'carts','cart_items','orders','order_items','payments','users'])
   ORDER BY table_name, ordinal_position;

   SELECT cl.relname AS table_name, co.conname, co.contype, pg_get_constraintdef(co.oid) AS definition
   FROM pg_constraint co
   JOIN pg_class cl ON cl.oid = co.conrelid
   JOIN pg_namespace n ON n.oid = cl.relnamespace
   WHERE n.nspname = 'public' AND co.contype IN ('p','f','u','c')
     AND cl.relname = ANY (ARRAY['articles','categories','comments','products','product_variants','coupons',
       'carts','cart_items','orders','order_items','payments','users'])
   ORDER BY cl.relname, co.contype, co.conname;
   ```
3. Compare the results with this map, update it and the read time under [Source](#source).
4. Record differences as findings. Never change the database to match the map.

Repeatable scripts for these checks belong to Task 7.
