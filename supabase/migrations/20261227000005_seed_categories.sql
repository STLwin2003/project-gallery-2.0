-- ProjectHub Phase 2 — Migration 5: starter categories for a fresh project.
-- Idempotent: existing categories with the same slug or case-insensitive name
-- are left untouched.

insert into public.categories (name, slug, description)
values
  ('Web Apps', 'web-apps', 'Full-stack and frontend web applications.'),
  ('Mobile Apps', 'mobile-apps', 'iOS, Android, and cross-platform mobile builds.'),
  ('AI & ML', 'ai-ml', 'Machine learning, NLP, and AI-powered tools.'),
  ('Academic', 'academic', 'University, school, and coursework projects.'),
  (
    'Developer Tools',
    'developer-tools',
    'CLIs, libraries, extensions, and productivity utilities.'
  )
on conflict do nothing;
