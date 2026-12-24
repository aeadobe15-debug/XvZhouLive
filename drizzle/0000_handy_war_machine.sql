CREATE TABLE `works` (
	`id` text PRIMARY KEY NOT NULL,
	`land` text NOT NULL,
	`creator` text NOT NULL,
	`nickname` text NOT NULL,
	`title` text NOT NULL,
	`story` text NOT NULL,
	`media` text NOT NULL,
	`mime` text NOT NULL,
	`size` integer NOT NULL,
	`preview` integer NOT NULL,
	`created` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `works_land_created` ON `works` (`land`,`created`);--> statement-breakpoint
CREATE INDEX `works_creator` ON `works` (`creator`);--> statement-breakpoint
CREATE INDEX `works_latest` ON `works` (`created`);