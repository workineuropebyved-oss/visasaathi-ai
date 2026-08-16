-- AI Immigration Chat: one conversation per thread, messages append-only.
create table public.chat_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null default 'New conversation',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index chat_conversations_user_id_idx on public.chat_conversations (user_id);

create trigger chat_conversations_set_updated_at
  before update on public.chat_conversations
  for each row execute function public.set_updated_at();

create table public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.chat_conversations (id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  created_at timestamptz not null default now()
);

create index chat_messages_conversation_id_idx on public.chat_messages (conversation_id);

alter table public.chat_conversations enable row level security;

create policy "Users can view own conversations"
  on public.chat_conversations for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert own conversations"
  on public.chat_conversations for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update own conversations"
  on public.chat_conversations for update
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can delete own conversations"
  on public.chat_conversations for delete
  to authenticated
  using ((select auth.uid()) = user_id);

alter table public.chat_messages enable row level security;

create policy "Users can view own messages"
  on public.chat_messages for select
  to authenticated
  using (
    exists (
      select 1 from public.chat_conversations
      where chat_conversations.id = chat_messages.conversation_id
        and chat_conversations.user_id = (select auth.uid())
    )
  );

create policy "Users can insert own messages"
  on public.chat_messages for insert
  to authenticated
  with check (
    exists (
      select 1 from public.chat_conversations
      where chat_conversations.id = chat_messages.conversation_id
        and chat_conversations.user_id = (select auth.uid())
    )
  );

-- Needed so deleting a conversation can cascade-delete its messages: FK
-- cascades still run under the caller's RLS, not as a superuser.
create policy "Users can delete own messages"
  on public.chat_messages for delete
  to authenticated
  using (
    exists (
      select 1 from public.chat_conversations
      where chat_conversations.id = chat_messages.conversation_id
        and chat_conversations.user_id = (select auth.uid())
    )
  );
