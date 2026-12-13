-- El nombre de usuario no admite caracteres que no se ven (control, ancho cero,
-- rellenos, espacios que no son el normal): con ellos se podía suplantar a otro
-- en los rankings. Repite la regla de `lib/auth/validation.ts`, que no cubre a
-- quien llama a Supabase directamente.

alter table public.profiles
  drop constraint if exists profiles_username_visible_check;

alter table public.profiles
  add constraint profiles_username_visible_check check (
    username !~ '[\u0001-\u001F\u007F-\u00A0\u00AD\u034F\u0600-\u0605\u061C\u06DD\u070F\u0890\u0891\u08E2\u115F\u1160\u1680\u17B4\u17B5\u180B-\u180F\u2000-\u200F\u2028-\u202F\u205F-\u206F\u2800\u3000\u3164\uE000-\uF8FF\uFE00-\uFE0F\uFEFF\uFFA0\uFFF0-\uFFFB\U000110BD\U000110CD\U00013430-\U0001343F\U0001BCA0-\U0001BCA3\U0001D173-\U0001D17A\U000E0000-\U000E0FFF]'
  );
