CREATE TABLE "cv_reviews" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"client_name" text NOT NULL,
	"target_role" text,
	"source_filename" text NOT NULL,
	"source_storage_key" text NOT NULL,
	"source_mime" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"review" jsonb,
	"improved" jsonb,
	"removed_claims" jsonb,
	"output_storage_key" text,
	"error" text,
	"ai_decision_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "cv_reviews" ADD CONSTRAINT "cv_reviews_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "cv_reviews_user_idx" ON "cv_reviews" USING btree ("user_id","created_at");