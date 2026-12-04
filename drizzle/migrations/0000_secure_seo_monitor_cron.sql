CREATE TABLE public.internal_job_tokens (
  name text PRIMARY KEY,
  token text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.internal_job_tokens TO service_role;
ALTER TABLE public.internal_job_tokens ENABLE ROW LEVEL SECURITY;
INSERT INTO public.internal_job_tokens (name, token)
VALUES ('seo-monitor', encode(extensions.gen_random_bytes(32), 'hex'));

SELECT cron.unschedule('seo-index-monitor-weekly');
SELECT cron.schedule('seo-index-monitor-weekly', '0 8 * * 1', $cron$
  SELECT net.http_post(
    url := 'https://justlator.com/api/public/hooks/seo-monitor',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (SELECT token FROM public.internal_job_tokens WHERE name = 'seo-monitor')
    ),
    body := '{}'::jsonb
  );
$cron$);