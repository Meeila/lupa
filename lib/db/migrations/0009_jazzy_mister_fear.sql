ALTER TABLE `scan_events` ADD `method` text;--> statement-breakpoint
ALTER TABLE `scan_events` ADD `grams` integer;--> statement-breakpoint
ALTER TABLE `scan_events` ADD `chosen` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `scan_events` ADD `duration_ms` integer;