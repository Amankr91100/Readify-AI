
-- Profiles table
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Profiles are viewable by everyone"
  on public.profiles for select using (true);

create policy "Users can insert their own profile"
  on public.profiles for insert with check (auth.uid() = id);

create policy "Users can update their own profile"
  on public.profiles for update using (auth.uid() = id);

-- Auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1)));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Books table
create table public.books (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  author text,
  description text,
  category text,
  tags text[] default '{}',
  cover_url text,
  file_path text not null,
  file_size bigint,
  total_pages integer,
  current_page integer not null default 1,
  progress numeric not null default 0,
  ai_summary text,
  last_read_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.books enable row level security;

create policy "Users view their own books"
  on public.books for select using (auth.uid() = user_id);

create policy "Users insert their own books"
  on public.books for insert with check (auth.uid() = user_id);

create policy "Users update their own books"
  on public.books for update using (auth.uid() = user_id);

create policy "Users delete their own books"
  on public.books for delete using (auth.uid() = user_id);

-- Bookmarks
create table public.bookmarks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  book_id uuid not null references public.books(id) on delete cascade,
  page integer not null,
  note text,
  created_at timestamptz not null default now()
);

alter table public.bookmarks enable row level security;

create policy "Users manage own bookmarks select" on public.bookmarks for select using (auth.uid() = user_id);
create policy "Users manage own bookmarks insert" on public.bookmarks for insert with check (auth.uid() = user_id);
create policy "Users manage own bookmarks delete" on public.bookmarks for delete using (auth.uid() = user_id);

-- updated_at trigger
create or replace function public.update_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end;
$$;

create trigger books_updated_at before update on public.books
  for each row execute function public.update_updated_at();

create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.update_updated_at();

-- Storage bucket for book files (private)
insert into storage.buckets (id, name, public) values ('books', 'books', false);

create policy "Users upload to own folder"
  on storage.objects for insert
  with check (bucket_id = 'books' and auth.uid()::text = (storage.foldername(name))[1]);

create policy "Users read own files"
  on storage.objects for select
  using (bucket_id = 'books' and auth.uid()::text = (storage.foldername(name))[1]);

create policy "Users delete own files"
  on storage.objects for delete
  using (bucket_id = 'books' and auth.uid()::text = (storage.foldername(name))[1]);

-- Storage for covers (public)
insert into storage.buckets (id, name, public) values ('covers', 'covers', true);

create policy "Anyone view covers"
  on storage.objects for select using (bucket_id = 'covers');

create policy "Users upload own covers"
  on storage.objects for insert
  with check (bucket_id = 'covers' and auth.uid()::text = (storage.foldername(name))[1]);
