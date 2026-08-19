CREATE TABLE `carryover` (
	`pet_id` integer PRIMARY KEY NOT NULL,
	`muscle_g` integer DEFAULT 0 NOT NULL,
	`bone_g` integer DEFAULT 0 NOT NULL,
	`organs_g` integer DEFAULT 0 NOT NULL,
	`liver_g` integer DEFAULT 0 NOT NULL,
	`veg_g` integer DEFAULT 0 NOT NULL,
	`fruits_g` integer DEFAULT 0 NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`pet_id`) REFERENCES `pets`(`id`) ON UPDATE no action ON DELETE cascade
);
