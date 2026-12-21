-- DraftKita: buat profil otomatis di public.users saat user baru daftar.
-- Nama dan role diambil dari metadata signUp (options.data).
-- Trigger berjalan di database, jadi profil tetap dibuat walau konfirmasi email aktif.

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_name text;
  v_role public.user_role;
BEGIN
  v_name := coalesce(nullif(trim(NEW.raw_user_meta_data->>'name'), ''), split_part(NEW.email, '@', 1));
  v_role := CASE
    WHEN NEW.raw_user_meta_data->>'role' = 'dospem' THEN 'dospem'::public.user_role
    ELSE 'penulis'::public.user_role
  END;

  INSERT INTO public.users (id, name, email, role)
  VALUES (NEW.id, v_name, NEW.email, v_role)
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
