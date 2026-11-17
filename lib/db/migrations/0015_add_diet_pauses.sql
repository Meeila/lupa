CREATE TABLE `diet_pauses` (
	`pet_id` integer NOT NULL,
	`day` text NOT NULL,
	PRIMARY KEY(`pet_id`, `day`),
	FOREIGN KEY (`pet_id`) REFERENCES `pets`(`id`) ON UPDATE no action ON DELETE cascade
);
