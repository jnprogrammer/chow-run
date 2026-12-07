CREATE TABLE "menu_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"squad_id" uuid NOT NULL,
	"restaurant_key" text NOT NULL,
	"item_name" text NOT NULL,
	"options" text DEFAULT '' NOT NULL,
	"price_cents" integer,
	"times_ordered" integer DEFAULT 1 NOT NULL,
	"last_ordered_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "menu_items_squad_restaurant_item_unique" UNIQUE("squad_id","restaurant_key","item_name","options")
);
--> statement-breakpoint
ALTER TABLE "menu_items" ADD CONSTRAINT "menu_items_squad_id_squads_id_fk" FOREIGN KEY ("squad_id") REFERENCES "public"."squads"("id") ON DELETE cascade ON UPDATE no action;