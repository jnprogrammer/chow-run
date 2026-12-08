CREATE TABLE "squad_schedules" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"squad_id" uuid NOT NULL,
	"restaurant_name" text NOT NULL,
	"days" integer NOT NULL,
	"minute_utc" integer NOT NULL,
	"created_by" uuid,
	"last_prompted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "squad_schedules" ADD CONSTRAINT "squad_schedules_squad_id_squads_id_fk" FOREIGN KEY ("squad_id") REFERENCES "public"."squads"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "squad_schedules" ADD CONSTRAINT "squad_schedules_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "squad_schedules_squad_id_idx" ON "squad_schedules" USING btree ("squad_id");