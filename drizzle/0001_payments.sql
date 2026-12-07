CREATE TYPE "public"."settlement_status" AS ENUM('open', 'sent', 'settled', 'waived');--> statement-breakpoint
ALTER TYPE "public"."crew_status" ADD VALUE 'dropped';--> statement-breakpoint
ALTER TABLE "payments" ALTER COLUMN "share_cents" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "runs" ADD COLUMN "receipt_subtotal_cents" integer;--> statement-breakpoint
ALTER TABLE "runs" ADD COLUMN "picked_up_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "order_items" ADD COLUMN "substitute_price_cents" integer;--> statement-breakpoint
ALTER TABLE "payment_handles" ADD COLUMN "crew_member_id" uuid;--> statement-breakpoint
ALTER TABLE "payments" ADD COLUMN "prepaid_cents" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "payments" ADD COLUMN "settlement_status" "settlement_status" DEFAULT 'open' NOT NULL;--> statement-breakpoint
ALTER TABLE "payments" ADD COLUMN "settlement_method" "payment_method";--> statement-breakpoint
ALTER TABLE "payments" ADD COLUMN "settled_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "payment_handles" ADD CONSTRAINT "payment_handles_crew_member_id_crew_members_id_fk" FOREIGN KEY ("crew_member_id") REFERENCES "public"."crew_members"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "payment_handles_run_id_idx" ON "payment_handles" USING btree ("run_id");