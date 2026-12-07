-- Step 1: deduplicate existing CartItem rows keeping the highest-quantity copy.
-- For every (cartId, productId, NULL variantId) group that has more than one row,
-- sum the quantities into the oldest row and delete the rest.
WITH ranked AS (
  SELECT
    id,
    "cartId",
    "productId",
    "variantId",
    quantity,
    ROW_NUMBER() OVER (
      PARTITION BY "cartId", "productId",
        COALESCE("variantId", '___null___')
      ORDER BY id
    ) AS rn,
    SUM(quantity) OVER (
      PARTITION BY "cartId", "productId",
        COALESCE("variantId", '___null___')
    ) AS total_qty
  FROM "CartItem"
),
to_keep AS (
  SELECT id, total_qty FROM ranked WHERE rn = 1
)
UPDATE "CartItem" ci
SET quantity = tk.total_qty
FROM to_keep tk
WHERE ci.id = tk.id;

DELETE FROM "CartItem"
WHERE id IN (
  SELECT id FROM (
    SELECT
      id,
      ROW_NUMBER() OVER (
        PARTITION BY "cartId", "productId",
          COALESCE("variantId", '___null___')
        ORDER BY id
      ) AS rn
    FROM "CartItem"
  ) sub
  WHERE rn > 1
);

-- Step 2: replace the old unique index (which treats NULL as always-distinct)
-- with two partial indexes that handle NULL and non-NULL variants separately.
DROP INDEX IF EXISTS "CartItem_cartId_productId_variantId_key";

CREATE UNIQUE INDEX "CartItem_no_variant_unique"
  ON "CartItem" ("cartId", "productId")
  WHERE "variantId" IS NULL;

CREATE UNIQUE INDEX "CartItem_with_variant_unique"
  ON "CartItem" ("cartId", "productId", "variantId")
  WHERE "variantId" IS NOT NULL;

-- Step 3: add a plain index on cartId for fast lookups.
CREATE INDEX IF NOT EXISTS "CartItem_cartId_idx" ON "CartItem" ("cartId");
