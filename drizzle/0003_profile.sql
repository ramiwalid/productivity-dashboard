CREATE TABLE `canvas_account` (
	`id` integer PRIMARY KEY NOT NULL,
	`origin` text NOT NULL,
	`token` text,
	`name` text
);
--> statement-breakpoint
CREATE TABLE `profile` (
	`id` integer PRIMARY KEY NOT NULL,
	`name` text,
	`email` text,
	`phone` text,
	`location` text,
	`school` text,
	`major` text,
	`graduation` text,
	`linkedin` text,
	`github` text,
	`website` text
);
