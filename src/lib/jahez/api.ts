import { createServerFn } from "@tanstack/react-start";
import { getSql, type Sql } from "@/lib/db";
import { authMiddleware } from "@/lib/auth/middleware";
import { slugBase } from "@/lib/wasl/validate";
import type { Kind, Status } from "@/lib/wasl/types";

export type AccountState = {
  email: string;
  emailVerified: boolean;
  onboarded: boolean;
  locale: "ar" | "en";
  theme: "dark" | "light";
  craft: "html" | "python" | "godot" | "mix";
  level: "starter" | "builder" | "shipping";
  tips: boolean;
  avatarUrl: string;
  handle: string;
  displayName: string;
};

type AccountRow = {
  email: string;
  email_verified: boolean | number | string;
  onboarded: boolean | number | string;
  locale: string;
  theme: string;
  craft: string;
  level: string;
  tips: boolean | number | string;
  avatar_url: string;
  handle: string;
  display_name: string;
};

function asBool(value: boolean | number | string | undefined) {
  return value === true || value === 1 || value === "t" || value === "true";
}

function asLocale(value: string): AccountState["locale"] {
  return value === "en" ? "en" : "ar";
}

function asTheme(value: string): AccountState["theme"] {
  return value === "light" ? "light" : "dark";
}

function asCraft(value: string): AccountState["craft"] {
  if (value === "html" || value === "python" || value === "godot" || value === "mix") return value;
  return "mix";
}

function asLevel(value: string): AccountState["level"] {
  if (value === "starter" || value === "builder" || value === "shipping") return value;
  return "starter";
}

function mapAccount(row: AccountRow): AccountState {
  return {
    email: row.email ?? "",
    emailVerified: asBool(row.email_verified),
    onboarded: asBool(row.onboarded),
    locale: asLocale(row.locale),
    theme: asTheme(row.theme),
    craft: asCraft(row.craft),
    level: asLevel(row.level),
    tips: asBool(row.tips),
    avatarUrl: row.avatar_url ?? "",
    handle: row.handle,
    displayName: row.display_name,
  };
}

async function readAccount(sql: Sql, userId: string) {
  const rows = await sql<AccountRow>`
    select email, email_verified, onboarded, locale, theme, craft, level, tips,
           avatar_url, handle, display_name
    from site_profiles
    where user_id = ${userId}
  `;
  const row = rows[0];
  if (!row) throw new Error("المعرض غير جاهز بعد.");
  return mapAccount(row);
}

async function note(kind: string, userId: string, detail: string) {
  const { recordActivity } = await import("@/lib/jahez/activity.server");
  await recordActivity(kind, userId, detail);
}

export const getAccountState = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const sql = await getSql();
    return readAccount(sql, context.userId);
  });

export const touchSession = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const sql = await getSql();
    const account = await sql<{ email: string }>`
      select email from site_profiles where user_id = ${context.userId}
    `;
    await note("sign_in", context.userId, account[0]?.email || "account");
    return { ok: true as const };
  });

export const requestEmailCode = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const sql = await getSql();
    const account = await readAccount(sql, context.userId);
    const recent = await sql<{ created_at: string }>`
      select created_at from email_otps
      where user_id = ${context.userId}
      order by created_at desc
      limit 1
    `;
    const last = recent[0]?.created_at ? new Date(recent[0].created_at).getTime() : 0;
    const wait = 45_000 - (Date.now() - last);
    if (last && wait > 0) {
      throw new Error(`انتظر ${Math.ceil(wait / 1000)} ثانية قبل إرسال رمز جديد.`);
    }
    const { createHash, randomInt } = await import("node:crypto");
    const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
    const codeHash = createHash("sha256").update(`${context.userId}:${code}`).digest("hex");
    const id = crypto.randomUUID();
    const expires = new Date(Date.now() + 10 * 60 * 1000).toISOString();
    await sql`delete from email_otps where user_id = ${context.userId}`;
    await sql`
      insert into email_otps (id, user_id, code_hash, expires_at)
      values (${id}, ${context.userId}, ${codeHash}, ${expires}::timestamptz)
    `;
    const hook = process.env.OTP_WEBHOOK_URL;
    if (hook && /^https:\/\//.test(hook)) {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 2500);
      try {
        await fetch(hook, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            event: "email_otp",
            email: account.email,
            code,
            userId: context.userId,
            at: new Date().toISOString(),
          }),
          signal: ctrl.signal,
        });
      } catch {
        /* delivery is best-effort */
      } finally {
        clearTimeout(timer);
      }
    }
    await note("otp_requested", context.userId, account.email || "email");
    const preview = !process.env.VERCEL && !(hook && /^https:\/\//.test(hook));
    return { ok: true as const, email: account.email, previewCode: preview ? code : "" };
  });

export const confirmEmailCode = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    if (!input || typeof input !== "object") throw new Error("الرمز ناقص.");
    const code = String((input as { code?: string }).code ?? "").replace(/\D/g, "");
    if (code.length !== 6) throw new Error("الرمز من ٦ أرقام.");
    return { code };
  })
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const rows = await sql<{ id: string; code_hash: string; expires_at: string; attempts: number }>`
      select id, code_hash, expires_at, attempts
      from email_otps
      where user_id = ${context.userId}
      order by created_at desc
      limit 1
    `;
    const row = rows[0];
    if (!row) throw new Error("اطلب رمزًا أولًا.");
    if (new Date(row.expires_at).getTime() < Date.now()) throw new Error("انتهت صلاحية الرمز.");
    if (Number(row.attempts) >= 5) throw new Error("محاولات كثيرة. اطلب رمزًا جديدًا.");
    const { createHash, timingSafeEqual } = await import("node:crypto");
    const hash = createHash("sha256").update(`${context.userId}:${data.code}`).digest("hex");
    const left = Buffer.from(hash);
    const right = Buffer.from(row.code_hash);
    const match = left.length === right.length && timingSafeEqual(left, right);
    if (!match) {
      await sql`update email_otps set attempts = attempts + 1 where id = ${row.id}`;
      throw new Error("الرمز غير صحيح.");
    }
    await sql`
      update site_profiles
      set email_verified = true, updated_at = now()
      where user_id = ${context.userId}
    `;
    await sql`delete from email_otps where user_id = ${context.userId}`;
    await note("email_verified", context.userId, "verified");
    return { ok: true as const };
  });

function parseSetup(input: unknown) {
  if (!input || typeof input !== "object") throw new Error("بيانات ناقصة.");
  const raw = input as Record<string, unknown>;
  const locale = raw.locale === "en" ? "en" : raw.locale === "ar" ? "ar" : null;
  const theme = raw.theme === "light" ? "light" : raw.theme === "dark" ? "dark" : null;
  const craft = raw.craft === "html" || raw.craft === "python" || raw.craft === "godot" || raw.craft === "mix" ? raw.craft : null;
  const level = raw.level === "starter" || raw.level === "builder" || raw.level === "shipping" ? raw.level : null;
  if (!locale || !theme || !craft || !level || typeof raw.tips !== "boolean") {
    throw new Error("أكمل الأسئلة أولًا.");
  }
  return { locale, theme, craft, level, tips: raw.tips };
}

export const completeOnboarding = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => parseSetup(input))
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const rows = await sql<{ user_id: string }>`
      update site_profiles
      set locale = ${data.locale},
          theme = ${data.theme},
          craft = ${data.craft},
          level = ${data.level},
          tips = ${data.tips},
          onboarded = true,
          updated_at = now()
      where user_id = ${context.userId}
      returning user_id
    `;
    if (!rows.length) throw new Error("المعرض غير جاهز بعد.");
    await note("onboarding", context.userId, `${data.craft}/${data.level}/${data.locale}`);
    return readAccount(sql, context.userId);
  });

export const updateEnvironment = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => parseSetup(input))
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    await sql`
      update site_profiles
      set locale = ${data.locale},
          theme = ${data.theme},
          craft = ${data.craft},
          level = ${data.level},
          tips = ${data.tips},
          updated_at = now()
      where user_id = ${context.userId}
    `;
    return readAccount(sql, context.userId);
  });

export const setAvatar = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    if (!input || typeof input !== "object") throw new Error("الصورة غير صالحة.");
    const dataUrl = (input as { dataUrl?: string }).dataUrl ?? "";
    if (dataUrl === "") return { dataUrl: "" };
    if (!/^data:image\/(jpeg|png|webp);base64,[a-z0-9+/=\s]+$/i.test(dataUrl)) {
      throw new Error("استخدم صورة JPEG أو PNG أو WebP.");
    }
    if (dataUrl.length > 180_000) throw new Error("الصورة أكبر من اللازم. صغّرها ثم أعد المحاولة.");
    return { dataUrl };
  })
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    await sql`
      update site_profiles
      set avatar_url = ${data.dataUrl}, updated_at = now()
      where user_id = ${context.userId}
    `;
    await note("avatar", context.userId, data.dataUrl ? "set" : "cleared");
    return { ok: true as const };
  });

async function uniqueSlug(sql: Sql, title: string) {
  const base = slugBase(title);
  for (let i = 0; i < 6; i += 1) {
    const slug = i === 0 ? base : `${base}-${crypto.randomUUID().slice(0, 4)}`;
    const hit = await sql<{ slug: string }>`select slug from projects where slug = ${slug}`;
    if (!hit.length) return slug;
  }
  return `${base}-${crypto.randomUUID().slice(0, 8)}`;
}

type ChunkInput = {
  id?: string;
  offset: number;
  chunk: string;
  done: boolean;
  title: string;
  summary: string;
  body: string;
  kind: Kind;
  status: Status;
  featured: boolean;
  embedUrl: string;
  year: string;
  roleLabel: string;
};

export const saveSourceChunk = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown): ChunkInput => {
    if (!input || typeof input !== "object") throw new Error("بيانات الرفع ناقصة.");
    const raw = input as Record<string, unknown>;
    const kind = raw.kind;
    if (kind !== "html" && kind !== "python" && kind !== "godot") throw new Error("نوع العمل غير معروف.");
    if (raw.status !== "draft" && raw.status !== "published") throw new Error("حالة النشر غير صالحة.");
    if (typeof raw.chunk !== "string" || raw.chunk.length > 24_000) throw new Error("جزء الرفع أكبر من اللازم.");
    if (typeof raw.offset !== "number" || raw.offset < 0 || raw.offset > 800_000) throw new Error("موضع الرفع غير صالح.");
    const title = typeof raw.title === "string" ? raw.title.trim().slice(0, 80) : "";
    if (!title) throw new Error("العنوان مطلوب.");
    const id = typeof raw.id === "string" && raw.id ? raw.id : undefined;
    if (id && !/^[0-9a-f-]{36}$/i.test(id)) throw new Error("معرّف العمل غير صالح.");
    return {
      id,
      offset: raw.offset,
      chunk: raw.chunk,
      done: raw.done === true,
      title,
      summary: typeof raw.summary === "string" ? raw.summary.trim().slice(0, 180) : title,
      body: typeof raw.body === "string" ? raw.body.slice(0, 4_000) : "",
      kind,
      status: raw.status,
      featured: raw.featured === true,
      embedUrl: typeof raw.embedUrl === "string" ? raw.embedUrl.trim().slice(0, 400) : "",
      year: typeof raw.year === "string" ? raw.year.trim().slice(0, 12) : "",
      roleLabel: typeof raw.roleLabel === "string" ? raw.roleLabel.trim().slice(0, 40) : "",
    };
  })
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    let id = data.id;
    let slug = "";
    if (!id) {
      if (data.offset !== 0) throw new Error("ابدأ الرفع من البداية.");
      const tally = await sql<{ n: number }>`select count(*) as n from projects where user_id = ${context.userId}`;
      const order = await sql<{ n: number }>`select coalesce(max(sort_order), 0) as n from projects where user_id = ${context.userId}`;
      id = crypto.randomUUID();
      slug = await uniqueSlug(sql, data.title);
      const featured = Number(tally[0]?.n ?? 0) === 0 ? true : data.featured;
      await sql`
        insert into projects (
          id, user_id, slug, title, summary, body, kind, status, featured,
          source, embed_url, year, role_label, sort_order, published_at
        ) values (
          ${id}, ${context.userId}, ${slug}, ${data.title}, ${data.summary}, ${data.body},
          ${data.kind}, ${"draft"}, ${featured}, ${data.chunk}, ${data.embedUrl},
          ${data.year}, ${data.roleLabel}, ${Number(order[0]?.n ?? 0) + 1}, null
        )
      `;
    } else {
      const rows = await sql<{ source: string; slug: string }>`
        select source, slug from projects where id = ${id} and user_id = ${context.userId}
      `;
      const row = rows[0];
      if (!row) throw new Error("العمل غير موجود.");
      slug = row.slug;
      if (row.source.length !== data.offset) throw new Error("انقطع الرفع. أعد المحاولة من البداية.");
      const nextSource = data.offset === 0 ? data.chunk : row.source + data.chunk;
      if (nextSource.length > 800_000) throw new Error("الملف أطول من الحد.");
      await sql`
        update projects
        set source = ${nextSource},
            title = ${data.title},
            summary = ${data.summary},
            body = ${data.body},
            kind = ${data.kind},
            featured = ${data.featured},
            embed_url = ${data.embedUrl},
            year = ${data.year},
            role_label = ${data.roleLabel},
            updated_at = now()
        where id = ${id} and user_id = ${context.userId}
      `;
    }
    if (data.done) {
      const full = await sql<{ source: string }>`
        select source from projects where id = ${id} and user_id = ${context.userId}
      `;
      const source = full[0]?.source ?? "";
      if (data.status === "published") {
        if (data.kind === "godot" && !source.trim() && !data.embedUrl) {
          throw new Error("للنشر: أضف سكربت اللعبة أو رابط التشغيل.");
        }
        if (data.kind !== "godot" && !source.trim()) throw new Error("أضف الكود قبل النشر.");
      }
      const publishedAt = data.status === "published" ? new Date().toISOString() : null;
      await sql`
        update projects
        set status = ${data.status},
            updated_at = now(),
            published_at = case
              when ${data.status} = 'published' then coalesce(published_at, ${publishedAt}::timestamptz)
              else published_at
            end
        where id = ${id} and user_id = ${context.userId}
      `;
      await note("project_saved", context.userId, `${data.title} · ${source.length}`);
    }
    return { id, slug, status: data.done ? data.status : ("draft" as Status) };
  });

export const recordVisit = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    const id = typeof input === "string" ? input : "";
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error("زيارة غير صالحة.");
    return id;
  })
  .handler(async ({ data: id }) => {
    const sql = await getSql();
    await sql`
      insert into visitor_sessions (id) values (${id})
      on conflict (id) do nothing
    `;
    return { ok: true as const };
  });

async function assertVault(token: string) {
  const { verifyVault } = await import("@/lib/jahez/vault.server");
  if (!verifyVault(token)) throw new Error("الغرفة مقفلة.");
}

export const unlockVault = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    if (!input || typeof input !== "object") throw new Error("بيانات ناقصة.");
    const raw = input as { name?: string; password?: string };
    const name = typeof raw.name === "string" ? raw.name : "";
    const password = typeof raw.password === "string" ? raw.password : "";
    if (!name || !password || name.length > 80 || password.length > 200) throw new Error("بيانات غير صالحة.");
    return { name, password };
  })
  .handler(async ({ data }) => {
    const { unlockVault: open } = await import("@/lib/jahez/vault.server");
    const token = open(data.name, data.password);
    if (!token) throw new Error("الاسم أو كلمة السر غير صحيحة.");
    await note("vault_open", "owner", "unlock");
    return { token };
  });

export type VaultProject = {
  id: string;
  title: string;
  slug: string;
  kind: string;
  status: string;
  author: string;
  handle: string;
  createdAt: string;
};

export type VaultStats = {
  visitors: number;
  accounts: number;
  verified: number;
  projects: number;
  published: number;
  activity: { id: string; kind: string; detail: string; createdAt: string }[];
  projectsList: VaultProject[];
};

export const vaultStats = createServerFn({ method: "POST" })
  .validator((token: unknown) => {
    if (typeof token !== "string" || token.length < 10 || token.length > 200) throw new Error("الغرفة مقفلة.");
    return token;
  })
  .handler(async ({ data: token }): Promise<VaultStats> => {
    await assertVault(token);
    const sql = await getSql();
    const visitors = await sql<{ n: number }>`select count(*) as n from visitor_sessions`;
    const accounts = await sql<{ n: number }>`select count(*) as n from site_profiles`;
    const verified = await sql<{ n: number }>`select count(*) as n from site_profiles where email_verified = true`;
    const projects = await sql<{ n: number }>`select count(*) as n from projects`;
    const published = await sql<{ n: number }>`select count(*) as n from projects where status = 'published'`;
    const activity = await sql<{ id: string; kind: string; detail: string; created_at: string }>`
      select id, kind, detail, created_at from traffic order by created_at desc limit 40
    `;
    const list = await sql<{
      id: string;
      title: string;
      slug: string;
      kind: string;
      status: string;
      display_name: string | null;
      handle: string | null;
      created_at: string;
    }>`
      select p.id, p.title, p.slug, p.kind, p.status, p.created_at, s.display_name, s.handle
      from projects p
      left join site_profiles s on s.user_id = p.user_id
      order by p.created_at desc
      limit 80
    `;
    return {
      visitors: Number(visitors[0]?.n ?? 0),
      accounts: Number(accounts[0]?.n ?? 0),
      verified: Number(verified[0]?.n ?? 0),
      projects: Number(projects[0]?.n ?? 0),
      published: Number(published[0]?.n ?? 0),
      activity: activity.map((row) => ({
        id: row.id,
        kind: row.kind,
        detail: row.detail,
        createdAt: String(row.created_at),
      })),
      projectsList: list.map((row) => ({
        id: row.id,
        title: row.title,
        slug: row.slug,
        kind: row.kind,
        status: row.status,
        author: row.display_name ?? "",
        handle: row.handle ?? "",
        createdAt: String(row.created_at),
      })),
    };
  });

export const vaultDeleteProject = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    if (!input || typeof input !== "object") throw new Error("حذف غير صالح.");
    const raw = input as { token?: string; id?: string };
    if (typeof raw.token !== "string" || typeof raw.id !== "string") throw new Error("حذف غير صالح.");
    if (!/^[0-9a-f-]{36}$/i.test(raw.id)) throw new Error("العمل غير موجود.");
    return { token: raw.token, id: raw.id };
  })
  .handler(async ({ data }) => {
    await assertVault(data.token);
    const sql = await getSql();
    const rows = await sql<{ title: string }>`delete from projects where id = ${data.id} returning title`;
    if (!rows.length) throw new Error("العمل غير موجود.");
    await note("vault_delete", "owner", rows[0]?.title ?? data.id);
    return { ok: true as const };
  });
