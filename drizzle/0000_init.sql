CREATE TYPE "public"."pay_mode" AS ENUM('pay_first', 'pay_after');--> statement-breakpoint
CREATE TYPE "public"."run_status" AS ENUM('open', 'locked', 'picked_up', 'closed');--> statement-breakpoint
CREATE TYPE "public"."crew_role" AS ENUM('runner', 'crew');--> statement-breakpoint
CREATE TYPE "public"."crew_status" AS ENUM('joined', 'declined');--> statement-breakpoint
CREATE TYPE "public"."pickup_status" AS ENUM('pending', 'got', 'substituted', 'unavailable');--> statement-breakpoint
CREATE TYPE "public"."payment_method" AS ENUM('venmo', 'cashapp', 'paypal', 'zelle', 'cash');--> statement-breakpoint
CREATE TYPE "public"."payment_status" AS ENUM('owed', 'sent', 'confirmed');--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text,
	"display_name" text NOT NULL,
	"avatar_seed" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "runs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"short_code" text NOT NULL,
	"title" text NOT NULL,
	"restaurant_name" text,
	"nickname" text,
	"status" "run_status" DEFAULT 'open' NOT NULL,
	"cutoff_at" timestamp with time zone,
	"pay_mode" "pay_mode" DEFAULT 'pay_first' NOT NULL,
	"est_tax_bps" integer DEFAULT 800 NOT NULL,
	"tax_cents" integer DEFAULT 0 NOT NULL,
	"restaurant_tip_cents" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	CONSTRAINT "runs_short_code_unique" UNIQUE("short_code")
);
--> statement-breakpoint
CREATE TABLE "crew_members" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"run_id" uuid NOT NULL,
	"user_id" uuid,
	"role" "crew_role" DEFAULT 'crew' NOT NULL,
	"display_name" text NOT NULL,
	"avatar_seed" text NOT NULL,
	"status" "crew_status" DEFAULT 'joined' NOT NULL,
	"guest_token_hash" text,
	"joined_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "order_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"crew_member_id" uuid NOT NULL,
	"item_name" text NOT NULL,
	"options" text,
	"notes" text,
	"qty" integer DEFAULT 1 NOT NULL,
	"price_cents" integer,
	"backup_choice" text,
	"pickup_status" "pickup_status" DEFAULT 'pending' NOT NULL,
	"substitute_note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "payment_handles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid,
	"run_id" uuid,
	"method" "payment_method" NOT NULL,
	"handle" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "payments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"run_id" uuid NOT NULL,
	"crew_member_id" uuid NOT NULL,
	"share_cents" integer NOT NULL,
	"runner_tip_cents" integer DEFAULT 0 NOT NULL,
	"status" "payment_status" DEFAULT 'owed' NOT NULL,
	"method" "payment_method",
	"sent_at" timestamp with time zone,
	"confirmed_at" timestamp with time zone,
	CONSTRAINT "payments_crew_member_id_unique" UNIQUE("crew_member_id")
);
--> statement-breakpoint
ALTER TABLE "crew_members" ADD CONSTRAINT "crew_members_run_id_runs_id_fk" FOREIGN KEY ("run_id") REFERENCES "public"."runs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "crew_members" ADD CONSTRAINT "crew_members_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_crew_member_id_crew_members_id_fk" FOREIGN KEY ("crew_member_id") REFERENCES "public"."crew_members"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_handles" ADD CONSTRAINT "payment_handles_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_handles" ADD CONSTRAINT "payment_handles_run_id_runs_id_fk" FOREIGN KEY ("run_id") REFERENCES "public"."runs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_run_id_runs_id_fk" FOREIGN KEY ("run_id") REFERENCES "public"."runs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_crew_member_id_crew_members_id_fk" FOREIGN KEY ("crew_member_id") REFERENCES "public"."crew_members"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "crew_members_run_id_idx" ON "crew_members" USING btree ("run_id");--> statement-breakpoint
CREATE INDEX "order_items_crew_member_id_idx" ON "order_items" USING btree ("crew_member_id");