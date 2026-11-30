-- After you create an account on the live site, run this in the Supabase SQL editor.
-- Replace the username with the commissioner's username.
UPDATE public.profiles
SET role = 'commissioner'
WHERE lower(username) = lower('YOUR_USERNAME_HERE');
