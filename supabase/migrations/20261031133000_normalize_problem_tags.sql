-- store each tag once
CREATE TABLE IF NOT EXISTS public.tags (
    tag_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    tag_name TEXT NOT NULL UNIQUE,
    CHECK (length(trim(tag_name)) > 0)
);

-- connect problems to their tags
CREATE TABLE IF NOT EXISTS public.problem_tags (
    problem_number INT NOT NULL,
    tag_id BIGINT NOT NULL,

    FOREIGN KEY (problem_number) REFERENCES public.problems(problem_number)
        ON DELETE CASCADE,
    FOREIGN KEY (tag_id) REFERENCES public.tags(tag_id)
        ON DELETE CASCADE,

    PRIMARY KEY (problem_number, tag_id)
);

-- make searching by tag faster
CREATE INDEX IF NOT EXISTS problem_tags_tag_id_idx
    ON public.problem_tags(tag_id);

-- allow users to view tags
ALTER TABLE public.tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.problem_tags ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can view tags" ON public.tags;
CREATE POLICY "Anyone can view tags" ON public.tags
    FOR SELECT USING (true);

DROP POLICY IF EXISTS "Anyone can view problem tags" ON public.problem_tags;
CREATE POLICY "Anyone can view problem tags" ON public.problem_tags
    FOR SELECT USING (true);

-- only the backend should change tags
GRANT SELECT ON public.tags, public.problem_tags TO anon, authenticated;

REVOKE INSERT, UPDATE, DELETE ON public.tags, public.problem_tags
    FROM anon, authenticated;

-- copy existing tags from the problems table (skips tags that already exist)
INSERT INTO public.tags (tag_name)
SELECT s.name
FROM (
    SELECT DISTINCT trim(t.name) AS name
    FROM public.problems p
    CROSS JOIN LATERAL unnest(p.problem_tags) AS t(name)
    WHERE trim(t.name) <> ''
) s
WHERE NOT EXISTS (
    SELECT 1 FROM public.tags x WHERE x.tag_name = s.name
);

-- connect the existing problems to their tags (skips links that already exist)
INSERT INTO public.problem_tags (problem_number, tag_id)
SELECT DISTINCT p.problem_number, t.tag_id
FROM public.problems p
CROSS JOIN LATERAL unnest(p.problem_tags) AS old_tag(name)
JOIN public.tags t ON t.tag_name = trim(old_tag.name)
WHERE NOT EXISTS (
    SELECT 1 FROM public.problem_tags pt
    WHERE pt.problem_number = p.problem_number AND pt.tag_id = t.tag_id
);

-- Keep the old problem_tags column for now.
-- Remove it after the backend uses the new tables.