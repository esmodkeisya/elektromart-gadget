-- AlterTable
ALTER TABLE `profiles` MODIFY `role` ENUM('buyer', 'seller', 'admin', 'courier') NOT NULL DEFAULT 'buyer';

-- CreateTable
CREATE TABLE `courier_profiles` (
    `id` CHAR(36) NOT NULL,
    `user_id` CHAR(36) NOT NULL,
    `vehicle_type` VARCHAR(60) NULL,
    `vehicle_brand` VARCHAR(80) NULL,
    `plate_number` VARCHAR(30) NULL,
    `service_area` VARCHAR(160) NULL,
    `is_available` BOOLEAN NOT NULL DEFAULT false,
    `total_deliveries` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `courier_profiles_user_id_key`(`user_id`),
    INDEX `courier_profiles_is_available_idx`(`is_available`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `shipments` (
    `id` CHAR(36) NOT NULL,
    `order_id` CHAR(36) NOT NULL,
    `order_number` VARCHAR(60) NULL,
    `seller_id` CHAR(36) NULL,
    `buyer_id` CHAR(36) NOT NULL,
    `courier_id` CHAR(36) NULL,
    `courier_name` VARCHAR(255) NULL,
    `courier_service` VARCHAR(120) NULL,
    `tracking_number` VARCHAR(120) NULL,
    `status` VARCHAR(30) NOT NULL DEFAULT 'ready_to_ship',
    `recipient_name` VARCHAR(255) NULL,
    `recipient_phone` VARCHAR(32) NULL,
    `destination_address` TEXT NULL,
    `destination_city` VARCHAR(120) NULL,
    `destination_province` VARCHAR(120) NULL,
    `destination_postal` VARCHAR(20) NULL,
    `package_notes` TEXT NULL,
    `weight_kg` DOUBLE NOT NULL DEFAULT 0,
    `shipping_fee` INTEGER NOT NULL DEFAULT 0,
    `proof_url` TEXT NULL,
    `proof_note` TEXT NULL,
    `recipient_note` TEXT NULL,
    `failed_reason` TEXT NULL,
    `claimed_at` DATETIME(3) NULL,
    `picked_up_at` DATETIME(3) NULL,
    `on_delivery_at` DATETIME(3) NULL,
    `delivered_at` DATETIME(3) NULL,
    `failed_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `shipments_order_id_key`(`order_id`),
    INDEX `shipments_courier_id_idx`(`courier_id`),
    INDEX `shipments_status_idx`(`status`),
    INDEX `shipments_seller_id_idx`(`seller_id`),
    INDEX `shipments_buyer_id_idx`(`buyer_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `shipment_events` (
    `id` CHAR(36) NOT NULL,
    `shipment_id` CHAR(36) NOT NULL,
    `order_id` CHAR(36) NOT NULL,
    `actor_id` CHAR(36) NULL,
    `actor_role` VARCHAR(20) NULL,
    `status` VARCHAR(30) NOT NULL,
    `code` VARCHAR(60) NOT NULL,
    `note` TEXT NULL,
    `location` VARCHAR(255) NULL,
    `meta` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `shipment_events_shipment_id_idx`(`shipment_id`),
    INDEX `shipment_events_order_id_idx`(`order_id`),
    INDEX `shipment_events_created_at_idx`(`created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE INDEX `orders_status_idx` ON `orders`(`status`);
