-- AlterTable
ALTER TABLE `order_items` ADD COLUMN `seller_fee` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `seller_fee_rate` DOUBLE NOT NULL DEFAULT 0,
    ADD COLUMN `seller_net` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `seller_sold_qty` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `seller_tenure_months` INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE `orders` ADD COLUMN `cancel_reason` TEXT NULL,
    ADD COLUMN `cancelled_at` DATETIME(3) NULL,
    ADD COLUMN `completed_at` DATETIME(3) NULL,
    ADD COLUMN `distance_km` DOUBLE NULL,
    ADD COLUMN `insurance_selected` BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN `midtrans_order_id` VARCHAR(80) NULL,
    ADD COLUMN `midtrans_redirect_url` TEXT NULL,
    ADD COLUMN `midtrans_token` TEXT NULL,
    ADD COLUMN `packing_fee` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `packing_type` VARCHAR(20) NOT NULL DEFAULT 'none',
    ADD COLUMN `paid_at` DATETIME(3) NULL,
    ADD COLUMN `payment_mode` VARCHAR(20) NULL,
    ADD COLUMN `payment_status` VARCHAR(30) NOT NULL DEFAULT 'pending',
    ADD COLUMN `platform_revenue` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `processed_at` DATETIME(3) NULL,
    ADD COLUMN `seller_fee` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `seller_fee_rate` DOUBLE NOT NULL DEFAULT 0,
    ADD COLUMN `shipped_at` DATETIME(3) NULL,
    ADD COLUMN `shipping_breakdown` JSON NULL,
    ADD COLUMN `shipping_deadline` DATETIME(3) NULL,
    ADD COLUMN `shipping_eta` VARCHAR(120) NULL,
    ADD COLUMN `shipping_region` VARCHAR(60) NULL,
    ADD COLUMN `shipping_zone` VARCHAR(30) NULL,
    ADD COLUMN `stock_decremented` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `tracking_number` VARCHAR(120) NULL;

-- AlterTable
ALTER TABLE `products` ADD COLUMN `height_cm` INTEGER NOT NULL DEFAULT 10,
    ADD COLUMN `length_cm` INTEGER NOT NULL DEFAULT 20,
    ADD COLUMN `weight_kg` DOUBLE NOT NULL DEFAULT 1,
    ADD COLUMN `width_cm` INTEGER NOT NULL DEFAULT 15;

-- CreateTable
CREATE TABLE `order_tracking` (
    `id` CHAR(36) NOT NULL,
    `order_id` CHAR(36) NOT NULL,
    `code` VARCHAR(60) NOT NULL,
    `status` VARCHAR(30) NOT NULL,
    `location` VARCHAR(255) NULL,
    `meta` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `order_tracking_order_id_idx`(`order_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `platform_ledger` (
    `id` CHAR(36) NOT NULL,
    `order_id` CHAR(36) NULL,
    `order_number` VARCHAR(60) NULL,
    `seller_id` CHAR(36) NULL,
    `buyer_id` CHAR(36) NULL,
    `type` VARCHAR(30) NOT NULL DEFAULT 'seller_fee',
    `amount` INTEGER NOT NULL DEFAULT 0,
    `status` VARCHAR(30) NOT NULL DEFAULT 'held',
    `description` TEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `platform_ledger_order_id_idx`(`order_id`),
    INDEX `platform_ledger_seller_id_idx`(`seller_id`),
    INDEX `platform_ledger_created_at_idx`(`created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `withdrawals` (
    `id` CHAR(36) NOT NULL,
    `seller_id` CHAR(36) NOT NULL,
    `amount` INTEGER NOT NULL DEFAULT 0,
    `status` VARCHAR(20) NOT NULL DEFAULT 'pending',
    `bank_name` VARCHAR(120) NULL,
    `account_name` VARCHAR(255) NULL,
    `account_number` VARCHAR(60) NULL,
    `note` TEXT NULL,
    `requested_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `processed_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `withdrawals_seller_id_idx`(`seller_id`),
    INDEX `withdrawals_status_idx`(`status`),
    INDEX `withdrawals_created_at_idx`(`created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `platform_payouts` (
    `id` CHAR(36) NOT NULL,
    `recipient_id` CHAR(36) NOT NULL,
    `recipient_role` VARCHAR(20) NOT NULL,
    `amount` INTEGER NOT NULL DEFAULT 0,
    `status` VARCHAR(20) NOT NULL DEFAULT 'completed',
    `note` TEXT NULL,
    `created_by` CHAR(36) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `platform_payouts_recipient_id_idx`(`recipient_id`),
    INDEX `platform_payouts_status_idx`(`status`),
    INDEX `platform_payouts_created_at_idx`(`created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `help_pages` (
    `slug` VARCHAR(60) NOT NULL,
    `data` JSON NOT NULL,
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`slug`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

