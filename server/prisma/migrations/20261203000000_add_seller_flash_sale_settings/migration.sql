ALTER TABLE `products`
    ADD COLUMN `flash_sale_price` INTEGER NULL,
    ADD COLUMN `flash_sale_limit_per_buyer` INTEGER NULL,
    ADD COLUMN `flash_sale_starts_at` DATETIME(3) NULL,
    ADD COLUMN `flash_sale_ends_at` DATETIME(3) NULL,
    ADD COLUMN `flash_sale_enabled` BOOLEAN NOT NULL DEFAULT false;

UPDATE `products`
SET `flash_sale_enabled` = true
WHERE `is_flash_sale` = true;
