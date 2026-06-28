CREATE TABLE `stock_up_plans` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`pet_id` integer NOT NULL,
	`target_days` integer NOT NULL,
	`daily_grams_snapshot` integer NOT NULL,
	`target_muscle_g` integer NOT NULL,
	`target_bone_g` integer NOT NULL,
	`target_organs_g` integer NOT NULL,
	`target_liver_g` integer NOT NULL,
	`target_veg_g` integer NOT NULL,
	`target_fruits_g` integer NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`completed_at` integer,
	`archived_at` integer,
	FOREIGN KEY (`pet_id`) REFERENCES `pets`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
ALTER TABLE `purchases` ADD `stock_up_id` integer;