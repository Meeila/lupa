ALTER TABLE `pets` ADD `weight_goal` text DEFAULT 'maintain' NOT NULL;--> statement-breakpoint
UPDATE `pets` SET `weight_goal` = `activity_level`, `activity_level` = 'moderate' WHERE `activity_level` IN ('weight_loss', 'weight_gain');
