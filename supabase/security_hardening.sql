-- ============================================================
-- Migration أمني حرج: security_hardening.sql
--
-- الملف ده بيقفل تلات ثغرات خطيرة موجودة في قاعدة البيانات الحالية،
-- وبتأثّر على تطبيق الموبايل والموقع مع بعض (مش الموقع بس).
--
-- شغّله في Supabase → SQL Editor. آمن تمامًا ومش هيمسح أي بيانات.
-- ============================================================


-- ────────────────────────────────────────────────────────────
-- الثغرة 1 (الأخطر): أي مستخدم يقدر يرقّي نفسه لأدمن
--
-- المشكلة: سياسة تعديل البروفايل بتسمح للمستخدم يعدّل صف بياناته
-- بالكامل، ومن ضمنه عمود role. يعني أي حد عنده حساب مجاني يقدر
-- يبعت طلب واحد يخلي role = 'admin'، وساعتها دالة is_admin() هترجع
-- true وياخد صلاحية كاملة على كل الجداول: كل بيانات المستخدمين،
-- كل الاشتراكات، معرّفات الفيديوهات، وإجابات كل الأسئلة.
--
-- الحل: تريجر بيمنع تغيير role إلا من أدمن فعلي، بغض النظر عن أي
-- سياسة. التريجر بيشتغل على مستوى قاعدة البيانات نفسها فمفيش طريقة
-- يتحايل عليه من التطبيق أو الموقع.
-- ────────────────────────────────────────────────────────────
create or replace function protect_profile_role()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role is distinct from old.role and not is_admin() then
    raise exception 'غير مسموح بتغيير صلاحية الحساب';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_profile_role on profiles;
create trigger trg_protect_profile_role
  before update on profiles
  for each row execute function protect_profile_role();

-- نفس الحماية وقت إنشاء الحساب: أي تسجيل جديد بيبقى مستخدم عادي
-- إجباريًا، حتى لو الكود بعت role = 'admin'
create or replace function force_default_role_on_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not is_admin() then
    new.role := 'subscriber';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_force_default_role on profiles;
create trigger trg_force_default_role
  before insert on profiles
  for each row execute function force_default_role_on_insert();


-- ────────────────────────────────────────────────────────────
-- الثغرة 2 (خطيرة ماديًا): أي مستخدم يقدر يفعّل اشتراكه مجانًا
--
-- المشكلة: سياسة إضافة الاشتراك بتتحقق بس إن user_id بتاع الشخص
-- نفسه، ومش بتقيّد عمود status ولا end_date. يعني أي حد يقدر يضيف
-- صف اشتراك بحالة 'active' وتاريخ انتهاء سنة 2040 ويفتح كل
-- الفيديوهات المدفوعة من غير ما يدفع مليم.
--
-- الحل: تريجر بيجبر أي اشتراك جديد من مستخدم عادي إنه يبقى
-- 'pending' بدون تواريخ، والتفعيل يتم من لوحة التحكم بس.
-- ────────────────────────────────────────────────────────────
create or replace function force_pending_subscription()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not is_admin() then
    new.status := 'pending';
    new.start_date := null;
    new.end_date := null;
    new.reviewed_by := null;
    new.reviewed_at := null;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_force_pending_subscription on subscriptions;
create trigger trg_force_pending_subscription
  before insert on subscriptions
  for each row execute function force_pending_subscription();

-- وكمان: المستخدم العادي ممنوع يعدّل أي اشتراك مباشرةً
-- (تحديد معاد الامتحان بيتم عبر دالة set_exam_date الآمنة بس)
drop policy if exists "subscriptions_update_own" on subscriptions;

-- ومنع حذف الاشتراك من المستخدم (عشان ميمسحش سجل رفض ويعيد المحاولة)
drop policy if exists "subscriptions_delete_own" on subscriptions;


-- ────────────────────────────────────────────────────────────
-- الثغرة 3: تكرار طلبات الاشتراك بلا حدود
--
-- المشكلة: مفيش أي مانع إن نفس المستخدم يبعت 500 طلب اشتراك لنفس
-- الجزء (بالغلط أو بالعمد)، فتتملي لوحة التحكم بطلبات مكررة.
--
-- الحل: قيد فريد يمنع أكتر من طلب معلّق واحد لكل جزء لكل مستخدم.
-- ────────────────────────────────────────────────────────────
create unique index if not exists idx_one_pending_subscription_per_part
  on subscriptions (user_id, part)
  where status = 'pending';


-- ────────────────────────────────────────────────────────────
-- تحسين إضافي: تسريع أكتر الاستعلامات تكرارًا في الموقع والتطبيق
-- ────────────────────────────────────────────────────────────
create index if not exists idx_subscriptions_user_part on subscriptions (user_id, part, status);
create index if not exists idx_watch_progress_user on watch_progress (user_id, video_id);
create index if not exists idx_question_attempts_user on question_attempts (user_id, created_at desc);
create index if not exists idx_questions_branch on questions (branch_id);
create index if not exists idx_videos_branch on videos (branch_id, order_index);

notify pgrst, 'reload schema';


-- ============================================================
-- استعلام تحقق: شغّله بعد الملف ده وتأكد إن كل النتائج true
-- ============================================================
select 'حماية ترقية الأدمن' as check_name,
       exists (select 1 from pg_trigger where tgname='trg_protect_profile_role') as ok
union all select 'حماية الدور عند التسجيل',
       exists (select 1 from pg_trigger where tgname='trg_force_default_role')
union all select 'منع تفعيل الاشتراك ذاتيًا',
       exists (select 1 from pg_trigger where tgname='trg_force_pending_subscription')
union all select 'منع تكرار طلبات الاشتراك',
       exists (select 1 from pg_indexes where indexname='idx_one_pending_subscription_per_part');
