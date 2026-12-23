CREATE TABLE "applications" (
	"id" serial PRIMARY KEY,
	"reference_no" text NOT NULL UNIQUE,
	"user_id" integer NOT NULL,
	"scheme_id" integer NOT NULL,
	"form_data" jsonb NOT NULL,
	"status" text DEFAULT 'Submitted' NOT NULL,
	"submitted_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "applications_user_id_scheme_id_unique" UNIQUE("user_id","scheme_id")
);
--> statement-breakpoint
CREATE TABLE "schemes" (
	"id" serial PRIMARY KEY,
	"external_id" text NOT NULL UNIQUE,
	"title" text NOT NULL,
	"source_portal" text NOT NULL,
	"portal_url" text NOT NULL,
	"item_type" text NOT NULL,
	"level" text NOT NULL,
	"state" text NOT NULL,
	"field_category" text NOT NULL,
	"benefit_summary" text NOT NULL,
	"last_date" text,
	"eligibility_rules" jsonb NOT NULL,
	"required_documents" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"id" text PRIMARY KEY,
	"user_id" integer NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" serial PRIMARY KEY,
	"otr_id" text NOT NULL UNIQUE,
	"full_name" text NOT NULL,
	"email" text NOT NULL UNIQUE,
	"mobile" text NOT NULL,
	"password_hash" text NOT NULL,
	"role" text DEFAULT 'user' NOT NULL,
	"state" text NOT NULL,
	"district" text NOT NULL,
	"community_category" text NOT NULL,
	"annual_income" integer NOT NULL,
	"occupation" text NOT NULL,
	"education_qualification" text NOT NULL,
	"aadhaar_last4" text,
	"profile_details" jsonb
);
--> statement-breakpoint
CREATE INDEX "sessions_user_id_expires_at_index" ON "sessions" ("user_id","expires_at");--> statement-breakpoint
ALTER TABLE "applications" ADD CONSTRAINT "applications_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id");--> statement-breakpoint
ALTER TABLE "applications" ADD CONSTRAINT "applications_scheme_id_schemes_id_fkey" FOREIGN KEY ("scheme_id") REFERENCES "schemes"("id");--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;