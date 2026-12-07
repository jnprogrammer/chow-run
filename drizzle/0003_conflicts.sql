CREATE TYPE "public"."appeal_status" AS ENUM('pending', 'accepted');--> statement-breakpoint
ALTER TABLE "runs" ADD COLUMN "pay_first_guests" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "crew_members" ADD COLUMN "pay_first" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "crew_members" ADD COLUMN "warning_ack" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "crew_members" ADD COLUMN "appeal_status" "appeal_status";--> statement-breakpoint
ALTER TABLE "crew_members" ADD COLUMN "appeal_note" text;--> statement-breakpoint
ALTER TABLE "crew_members" ADD COLUMN "appeal_tip_cents" integer;--> statement-breakpoint
ALTER TABLE "crew_members" ADD COLUMN "appealed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "payments" ADD COLUMN "last_nudged_at" timestamp with time zone;