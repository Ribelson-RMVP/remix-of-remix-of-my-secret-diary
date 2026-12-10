-- My Secret Diary: entrada de convidados só com autorização do dono.
-- Cópia de referência. Já aplicado no serviço pela migração 20261209093550_fb98b937-c042-416d-8b5c-a94a5ec0e260.sql; não é preciso voltar a executar.

-- Pedidos de entrada com a KEY: o dono decide.
create table if not exists public.join_requests (
  diary_id   uuid not null references public.diaries(id) on delete cascade,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  status     text not null default 'pending' check (status in ('pending','refused')),
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  primary key (diary_id, user_id)
);
create index if not exists join_requests_user_id_idx on public.join_requests (user_id);

-- Sem políticas e sem acesso direto: só as funções abaixo leem e escrevem.
revoke all on public.join_requests from anon, authenticated;
grant all on public.join_requests to service_role;
alter table public.join_requests enable row level security;

-- Pedir entrada com a KEY: cria um pedido pendente, nunca um participante.
create or replace function public.join_diary(p_key text)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_user uuid;
  v_diary_id uuid;
  v_status text;
begin
  v_user := auth.uid();

  if v_user is null then
    raise exception 'É necessário iniciar sessão.';
  end if;

  select d.id
    into v_diary_id
  from public.diaries d
  where upper(d.key) = upper(trim(p_key));

  if v_diary_id is null then
    raise exception 'KEY inválido. Confirma com o dono do diário.';
  end if;

  if exists (
    select 1 from public.members m
    where m.diary_id = v_diary_id and m.user_id = v_user
  ) then
    return jsonb_build_object('status', 'member', 'success', true, 'diary_id', v_diary_id);
  end if;

  select r.status
    into v_status
  from public.join_requests r
  where r.diary_id = v_diary_id and r.user_id = v_user;

  if v_status = 'refused' then
    return jsonb_build_object('status', 'refused');
  end if;

  insert into public.join_requests (diary_id, user_id)
  values (v_diary_id, v_user)
  on conflict (diary_id, user_id) do nothing;

  return jsonb_build_object('status', 'pending');
end;
$function$;

-- Os meus pedidos: só o estado, sem nome nem conteúdo do diário.
create or replace function public.my_join_requests()
returns table (diary_id uuid, status text, created_at timestamptz)
language sql
stable
security definer
set search_path to ''
as $function$
  select r.diary_id, r.status, r.created_at
  from public.join_requests r
  where r.user_id = (select auth.uid())
  order by r.created_at;
$function$;

-- Desistir de um pedido pendente (um pedido recusado não pode ser apagado por quem pediu).
create or replace function public.cancel_join_request(p_diary_id uuid)
returns void
language sql
security definer
set search_path to ''
as $function$
  delete from public.join_requests r
  where r.diary_id = p_diary_id
    and r.user_id = (select auth.uid())
    and r.status = 'pending';
$function$;

-- Pedidos de um diário: só para o dono.
create or replace function public.list_join_requests(p_diary_id uuid)
returns table (user_id uuid, name text, email text, status text, created_at timestamptz)
language plpgsql
stable
security definer
set search_path to ''
as $function$
begin
  if not exists (
    select 1 from public.members m
    where m.diary_id = p_diary_id and m.user_id = auth.uid() and m.role = 'dono'
  ) then
    raise exception 'Só o dono pode ver os pedidos de entrada.' using errcode = '42501';
  end if;

  return query
    select r.user_id, p.name::text, u.email::text, r.status, r.created_at
    from public.join_requests r
    left join public.profiles p on p.id = r.user_id
    left join auth.users u on u.id = r.user_id
    where r.diary_id = p_diary_id
    order by r.created_at;
end;
$function$;

-- Decisão do dono: 'allow' autoriza, 'refuse' recusa e bloqueia, 'forget' permite novo pedido.
create or replace function public.decide_join_request(p_diary_id uuid, p_user_id uuid, p_decision text)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
begin
  if not exists (
    select 1 from public.members m
    where m.diary_id = p_diary_id and m.user_id = auth.uid() and m.role = 'dono'
  ) then
    raise exception 'Só o dono pode decidir pedidos de entrada.' using errcode = '42501';
  end if;

  if p_decision = 'allow' then
    if not exists (
      select 1 from public.join_requests r
      where r.diary_id = p_diary_id and r.user_id = p_user_id and r.status = 'pending'
    ) then
      raise exception 'Este pedido já não está pendente.';
    end if;

    insert into public.members (diary_id, user_id, role)
    values (p_diary_id, p_user_id, 'convidado')
    on conflict (diary_id, user_id) do nothing;

    delete from public.join_requests r
    where r.diary_id = p_diary_id and r.user_id = p_user_id;
  elsif p_decision = 'refuse' then
    update public.join_requests r
    set status = 'refused', decided_at = now()
    where r.diary_id = p_diary_id and r.user_id = p_user_id;
  elsif p_decision = 'forget' then
    delete from public.join_requests r
    where r.diary_id = p_diary_id and r.user_id = p_user_id;
  else
    raise exception 'Decisão desconhecida.';
  end if;
end;
$function$;

revoke all on function public.join_diary(text), public.my_join_requests(), public.cancel_join_request(uuid),
  public.list_join_requests(uuid), public.decide_join_request(uuid, uuid, text) from public, anon;
grant execute on function public.join_diary(text), public.my_join_requests(), public.cancel_join_request(uuid),
  public.list_join_requests(uuid), public.decide_join_request(uuid, uuid, text) to authenticated, service_role;

-- O dono vê os participantes do seu diário e pode revogar um convidado a qualquer momento.
drop policy if exists members_read_owner on public.members;
create policy members_read_owner on public.members
  for select to authenticated
  using (public.is_diary_owner(diary_id));

drop policy if exists members_delete_guest_by_owner on public.members;
create policy members_delete_guest_by_owner on public.members
  for delete to authenticated
  using (public.is_diary_owner(diary_id) and role <> 'dono');