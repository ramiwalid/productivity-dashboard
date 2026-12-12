CREATE TABLE `logos` (
	`id` text PRIMARY KEY NOT NULL,
	`data` blob NOT NULL
);
--> statement-breakpoint
ALTER TABLE `applications` ADD `description` text;--> statement-breakpoint
ALTER TABLE `applications` ADD `posted_date` text;--> statement-breakpoint
ALTER TABLE `applications` ADD `logo_id` text;