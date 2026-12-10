SET local check_function_bodies = off;

CREATE TABLE "public"."problem_tags" (
  "problem_number" integer NOT NULL,
  "tag_id"         bigint  NOT NULL,
  CONSTRAINT "problem_tags_pkey" PRIMARY KEY (problem_number, tag_id)
);

ALTER TABLE "public"."problem_tags"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."tags" (
  "tag_id"   bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
  "tag_name" text   NOT NULL,
  CONSTRAINT "tags_pkey" PRIMARY KEY (tag_id),
  CONSTRAINT "tags_tag_name_check" CHECK ((length(TRIM(BOTH FROM tag_name)) > 0)),
  CONSTRAINT "tags_tag_name_key" UNIQUE (tag_name)
);

ALTER TABLE "public"."tags"
  ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."posts"
  ADD COLUMN "user_space_complexity" text;

ALTER TABLE "public"."posts"
  ADD COLUMN "solution_url" text;

CREATE OR REPLACE FUNCTION public.rls_auto_enable()
  RETURNS event_trigger
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'pg_catalog'
  AS $function$DECLARE
  cmd record;
  tbl name;
BEGIN
  FOR cmd IN
    SELECT *
    FROM pg_event_trigger_ddl_commands()
    WHERE command_tag IN ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
      AND object_type IN ('table','partitioned table')
  LOOP
     IF cmd.schema_name IS NOT NULL AND cmd.schema_name IN ('public') AND cmd.schema_name NOT IN ('pg_catalog','information_schema') AND cmd.schema_name NOT LIKE 'pg_toast%' AND cmd.schema_name NOT LIKE 'pg_temp%' THEN
      BEGIN
        SELECT c.relname INTO tbl FROM pg_catalog.pg_class c WHERE c.oid = cmd.objid;
        EXECUTE format('alter table if exists %I.%I enable row level security', cmd.schema_name, tbl);
        RAISE LOG 'rls_auto_enable: enabled RLS on %', cmd.object_identity;
      EXCEPTION
        WHEN OTHERS THEN
          RAISE LOG 'rls_auto_enable: failed to enable RLS on %', cmd.object_identity;
      END;
     ELSE
        RAISE LOG 'rls_auto_enable: skip % (either system schema or not in enforced list: %.)', cmd.object_identity, cmd.schema_name;
     END IF;
  END LOOP;
END;$function$;

CREATE OR REPLACE FUNCTION public.update_cached_comment_like_count()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public'
  AS $function$
BEGIN
    IF (TG_OP = 'INSERT') THEN
        UPDATE public.post_comments
        SET like_count = (
            SELECT COUNT(*)
            FROM public.comment_likes
            WHERE comment_id = NEW.comment_id
        )
        WHERE comment_id = NEW.comment_id;

    ELSIF (TG_OP = 'DELETE') THEN
        UPDATE public.post_comments
        SET like_count = (
            SELECT COUNT(*)
            FROM public.comment_likes
            WHERE comment_id = OLD.comment_id
        )
        WHERE comment_id = OLD.comment_id;
    END IF;
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.update_cached_post_like_count()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public'
  AS $function$
BEGIN
    IF (TG_OP = 'INSERT') THEN
        UPDATE public.posts
        SET like_count = (
            SELECT COUNT(*)
            FROM public.post_likes
            WHERE post_id = NEW.post_id
        )
        WHERE post_id = NEW.post_id;

    ELSIF (TG_OP = 'DELETE') THEN
        UPDATE public.posts
        SET like_count = (
            SELECT COUNT(*)
            FROM public.post_likes
            WHERE post_id = OLD.post_id
        )
        WHERE post_id = OLD.post_id;
    END IF;
    RETURN NEW;
END;
$function$;

ALTER TABLE "public"."problem_tags"
  ADD CONSTRAINT "problem_tags_problem_number_fkey" FOREIGN KEY (problem_number) REFERENCES public.problems(problem_number) ON DELETE CASCADE;

ALTER TABLE "public"."problem_tags"
  ADD CONSTRAINT "problem_tags_tag_id_fkey" FOREIGN KEY (tag_id) REFERENCES public.tags(tag_id) ON DELETE CASCADE;

CREATE VIEW "public"."following_posts" WITH (security_invoker=true) AS  SELECT post_id,
    user_id,
    problem_number,
    like_count,
    post_description,
    user_solution,
    user_time_complexity,
    created_at,
    updated_at,
    user_space_complexity,
    solution_url
   FROM public.posts posts
  WHERE (EXISTS ( SELECT 1
           FROM public.followers follows
          WHERE ((follows.follower_id = ( SELECT auth.uid() AS uid)) AND (follows.following_id = posts.user_id))));

CREATE VIEW "public"."post_details" WITH (security_invoker=true) AS  SELECT post_id,
    user_id,
    problem_number,
    like_count,
    post_description,
    user_solution,
    user_time_complexity,
    created_at,
    updated_at,
    user_space_complexity,
    solution_url,
    post_id AS id,
    jsonb_build_object('id', user_id, 'username', ( SELECT u.username
           FROM public.users u
          WHERE (u.user_id = p.user_id)), 'profilePicture', ( SELECT u.profile_picture
           FROM public.users u
          WHERE (u.user_id = p.user_id))) AS author,
    (problem_number + 0) AS "problemNumber",
    ( SELECT problems.problem_title
           FROM public.problems
          WHERE (problems.problem_number = p.problem_number)) AS "problemName",
    ( SELECT problems.problem_difficulty
           FROM public.problems
          WHERE (problems.problem_number = p.problem_number)) AS difficulty,
    ( SELECT problems.problem_link
           FROM public.problems
          WHERE (problems.problem_number = p.problem_number)) AS "problemLink",
    post_description AS description,
    ARRAY( SELECT t.tag_name
           FROM (public.problem_tags pt
             JOIN public.tags t ON ((t.tag_id = pt.tag_id)))
          WHERE (pt.problem_number = p.problem_number)
          ORDER BY t.tag_name) AS tags,
    user_time_complexity AS "timeComplexity",
    user_space_complexity AS "spaceComplexity",
    solution_url AS "solutionUrl",
    COALESCE(like_count, 0) AS "likeCount",
    (EXISTS ( SELECT 1
           FROM public.post_likes l
          WHERE ((l.post_id = p.post_id) AND (l.user_id = ( SELECT auth.uid() AS uid))))) AS "likedByMe",
    COALESCE(( SELECT jsonb_agg(jsonb_build_object('id', c.comment_id, 'postId', c.post_id, 'author', jsonb_build_object('id', c.user_id, 'username', ( SELECT u.username
                   FROM public.users u
                  WHERE (u.user_id = c.user_id)), 'profilePicture', ( SELECT u.profile_picture
                   FROM public.users u
                  WHERE (u.user_id = c.user_id))), 'text', c.comment_text, 'likeCount', COALESCE(c.like_count, 0), 'createdAt', c.created_at, 'updatedAt', c.modified_at) ORDER BY c.created_at, c.comment_id) AS jsonb_agg
           FROM public.post_comments c
          WHERE (c.post_id = p.post_id)), '[]'::jsonb) AS comments,
    created_at AS "createdAt",
    updated_at AS "updatedAt"
   FROM public.posts p;

CREATE VIEW "public"."following_post_details" WITH (security_invoker=true) AS  SELECT post_id,
    user_id,
    problem_number,
    like_count,
    post_description,
    user_solution,
    user_time_complexity,
    created_at,
    updated_at,
    user_space_complexity,
    solution_url,
    id,
    author,
    "problemNumber",
    "problemName",
    difficulty,
    "problemLink",
    description,
    tags,
    "timeComplexity",
    "spaceComplexity",
    "solutionUrl",
    "likeCount",
    "likedByMe",
    comments,
    "createdAt",
    "updatedAt"
   FROM public.post_details p
  WHERE (EXISTS ( SELECT 1
           FROM public.followers f
          WHERE ((f.follower_id = ( SELECT auth.uid() AS uid)) AND (f.following_id = p.user_id))));

REVOKE ALL ON TABLE "public"."following_post_details" FROM "anon";

REVOKE ALL ON TABLE "public"."post_details" FROM "anon";

CREATE INDEX problem_tags_tag_id_idx ON public.problem_tags USING btree (tag_id);

CREATE POLICY "Anyone can view problem tags" ON "public"."problem_tags"
  FOR SELECT
  TO PUBLIC
  USING (true);

CREATE POLICY "Anyone can view tags" ON "public"."tags"
  FOR SELECT
  TO PUBLIC
  USING (true);

CREATE POLICY "Authenticated users can read profile pictures 17knyse_0" ON "storage"."objects"
  FOR SELECT
  TO "authenticated"
  USING ((bucket_id = 'ProfilePictures'::text));

CREATE POLICY "Users can delete their profile pictures 17knyse_0" ON "storage"."objects"
  FOR UPDATE
  TO "authenticated"
  USING (((bucket_id = 'ProfilePictures'::text) AND ((storage.foldername(name))[1] = (( SELECT auth.uid() AS uid))::text)));

CREATE POLICY "Users can delete their profile pictures 17knyse_1" ON "storage"."objects"
  FOR SELECT
  TO "authenticated"
  USING (((bucket_id = 'ProfilePictures'::text) AND ((storage.foldername(name))[1] = (( SELECT auth.uid() AS uid))::text)));

CREATE POLICY "Users can upload profile picture to their folder 17knyse_0" ON "storage"."objects"
  FOR INSERT
  TO "authenticated"
  WITH CHECK (((bucket_id = 'ProfilePictures'::text) AND ((storage.foldername(name))[1] = (( SELECT auth.uid() AS uid))::text)));

REVOKE ALL ON FUNCTION "public"."update_cached_comment_like_count"() FROM PUBLIC;

REVOKE ALL ON FUNCTION "public"."update_cached_post_like_count"() FROM PUBLIC;

REVOKE ALL ON SEQUENCE "public"."tags_tag_id_seq" FROM "anon";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."tags_tag_id_seq" TO "anon";

REVOKE ALL ON SEQUENCE "public"."tags_tag_id_seq" FROM "authenticated";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."tags_tag_id_seq" TO "authenticated";

REVOKE ALL ON SEQUENCE "public"."tags_tag_id_seq" FROM "postgres";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."tags_tag_id_seq" TO "postgres";

REVOKE ALL ON SEQUENCE "public"."tags_tag_id_seq" FROM "service_role";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."tags_tag_id_seq" TO "service_role";

REVOKE ALL ON TABLE "public"."problem_tags" FROM "anon";

GRANT MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE ON TABLE "public"."problem_tags" TO "anon";

REVOKE ALL ON TABLE "public"."problem_tags" FROM "authenticated";

GRANT MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE ON TABLE "public"."problem_tags" TO "authenticated";

REVOKE ALL ON TABLE "public"."problem_tags" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."problem_tags" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."problem_tags" TO "service_role";

REVOKE ALL ON TABLE "public"."tags" FROM "anon";

GRANT MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE ON TABLE "public"."tags" TO "anon";

REVOKE ALL ON TABLE "public"."tags" FROM "authenticated";

GRANT MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE ON TABLE "public"."tags" TO "authenticated";

REVOKE ALL ON TABLE "public"."tags" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."tags" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."tags" TO "service_role";

REVOKE ALL ON TABLE "public"."following_post_details" FROM "authenticated";

GRANT SELECT ON TABLE "public"."following_post_details" TO "authenticated";

REVOKE ALL ON TABLE "public"."following_post_details" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."following_post_details" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."following_post_details" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."following_posts" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."following_posts" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."following_posts" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."following_posts" TO "service_role";

REVOKE ALL ON TABLE "public"."post_details" FROM "authenticated";

GRANT SELECT ON TABLE "public"."post_details" TO "authenticated";

REVOKE ALL ON TABLE "public"."post_details" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."post_details" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."post_details" TO "service_role";

