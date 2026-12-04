-- AlterTable
ALTER TABLE `orders` ADD COLUMN `admin_midtrans_order_id` VARCHAR(80) NULL,
    ADD COLUMN `admin_midtrans_redirect_url` TEXT NULL,
    ADD COLUMN `admin_midtrans_token` TEXT NULL,
    ADD COLUMN `admin_payment_amount` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `admin_payment_status` VARCHAR(30) NOT NULL DEFAULT 'pending',
    ADD COLUMN `seller_midtrans_order_id` VARCHAR(80) NULL,
    ADD COLUMN `seller_midtrans_redirect_url` TEXT NULL,
    ADD COLUMN `seller_midtrans_token` TEXT NULL,
    ADD COLUMN `seller_payment_amount` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `seller_payment_status` VARCHAR(30) NOT NULL DEFAULT 'pending';
