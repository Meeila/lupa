CREATE TABLE `allergies` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`pet_id` integer NOT NULL,
	`ingredient` text NOT NULL,
	FOREIGN KEY (`pet_id`) REFERENCES `pets`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `health_logs` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`pet_id` integer NOT NULL,
	`logged_at` integer NOT NULL,
	`bristol` integer,
	`vomit_count` integer DEFAULT 0 NOT NULL,
	`energy` integer,
	`note` text,
	FOREIGN KEY (`pet_id`) REFERENCES `pets`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `health_logs_pet_time` ON `health_logs` (`pet_id`,`logged_at`,`id`);--> statement-breakpoint
CREATE TABLE `pet_profiles` (
	`pet_id` integer PRIMARY KEY NOT NULL,
	`first_time_on_raw` integer DEFAULT false NOT NULL,
	`feeds_bones` integer DEFAULT true NOT NULL,
	`has_veggies` integer DEFAULT true NOT NULL,
	`days_per_purchase` integer DEFAULT 7 NOT NULL,
	`daily_grams_override` integer,
	`notes` text,
	FOREIGN KEY (`pet_id`) REFERENCES `pets`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `pets` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`species` text NOT NULL,
	`birthdate` text NOT NULL,
	`weight_g` integer NOT NULL,
	`weight_unit` text DEFAULT 'kg' NOT NULL,
	`activity_level` text DEFAULT 'moderate' NOT NULL,
	`neutered` integer DEFAULT false NOT NULL,
	`photo_uri` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`archived_at` integer
);
--> statement-breakpoint
CREATE TABLE `protein_prefs` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`pet_id` integer NOT NULL,
	`protein` text NOT NULL,
	`stance` text NOT NULL,
	FOREIGN KEY (`pet_id`) REFERENCES `pets`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `purchases` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`pet_id` integer NOT NULL,
	`purchased_at` integer NOT NULL,
	`grams` integer NOT NULL,
	`source_note` text,
	`covers_days_planned` real,
	`runout_date` integer,
	FOREIGN KEY (`pet_id`) REFERENCES `pets`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `settings` (
	`id` integer PRIMARY KEY DEFAULT 1 NOT NULL,
	`weight_unit_default` text DEFAULT 'kg' NOT NULL,
	`notif_lead_days` integer DEFAULT 3 NOT NULL,
	`notif_hour` integer DEFAULT 9 NOT NULL,
	`active_pet_id` integer,
	FOREIGN KEY (`active_pet_id`) REFERENCES `pets`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE TABLE `stock_state` (
	`pet_id` integer PRIMARY KEY NOT NULL,
	`current_grams` integer DEFAULT 0 NOT NULL,
	`last_purchase_id` integer,
	`runout_date` integer,
	`notif_id` text,
	`notif_scheduled_for` integer,
	FOREIGN KEY (`pet_id`) REFERENCES `pets`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`last_purchase_id`) REFERENCES `purchases`(`id`) ON UPDATE no action ON DELETE set null
);
