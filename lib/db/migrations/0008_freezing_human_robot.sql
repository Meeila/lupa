CREATE TABLE `scan_events` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`occurred_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`outcome` text NOT NULL,
	`provider` text NOT NULL,
	`part_id` text
);
