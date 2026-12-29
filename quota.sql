create table cq.signup_counts(bucket timestamptz primary key, n int not null);
alter table cq.signup_counts enable row level security;
create function public.cq_signup_slot() returns boolean language plpgsql security definer set search_path='' as $$
declare used int;
begin
 delete from cq.signup_counts where bucket < now()-interval '2 hours';
 insert into cq.signup_counts values(date_trunc('hour',now()),1)
 on conflict(bucket) do update set n=cq.signup_counts.n+1 returning n into used;
 return used<=240;
end $$;
revoke all on function public.cq_signup_slot() from public,anon,authenticated;
grant execute on function public.cq_signup_slot() to service_role;
