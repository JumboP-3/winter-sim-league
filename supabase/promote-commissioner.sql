-- After you create an account on the live site, run this in the Supabase SQL editor.
-- Replace the email with the commissioner's address.
UPDATE public.profiles
SET role = 'commissioner'
WHERE lower(email) = lower('YOUR_EMAIL_HERE');
