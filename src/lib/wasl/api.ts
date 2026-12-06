import { createServerFn } from "@tanstack/react-start";
import { getSql, type Sql } from "@/lib/db";
import { authMiddleware } from "@/lib/auth/middleware";
import type {
  Counts,
  HandlePayload,
  HomePayload,
  Kind,
  MyProfile,
  ProjectCard,
  PublicProfile,
  PublicWork,
  Status,
  StudioListItem,
  StudioProject,
} from "./types";
import { handleFromEmail, parseEnsure, parseProfile, parseProject, slugBase } from "./validate";

type ProfileRow = {
  user_id: string;
  handle: string;
  display_name: string;
  headline: string;
  bio: string;
  location: string;
  status_line: string;
  focus: string;
};

type CardRow = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  kind: string;
  featured: boolean | number | string;
  year: string;
  role_label: string;
  status?: string;
  sort_order?: number | string;
  body?: string;
  source?: string;
  embed_url?: string;
  display_name?: string;
  handle?: string;
};

async function recordJahizEvent(eventType: "gallery_view" | "project_created" | "project_updated", userId?: string, projectId?: string) {
  try {
    const sql = await getSql();
    const id = crypto.randomUUID();
    await sql`insert into jahiz_events (id, event_type, user_id, project_id) values (${id}, ${eventType}, ${userId ?? null}, ${projectId ?? null})`;
    const url = process.env.STATS_WEBHOOK_URL?.trim();
    const secret = process.env.STATS_WEBHOOK_SECRET?.trim();
    if (url && secret) {
      const body = JSON.stringify({ id, event: eventType, occurredAt: new Date().toISOString() });
      const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
      const digest = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body)));
      const signature = [...digest].map((byte) => byte.toString(16).padStart(2, "0")).join("");
      await fetch(url, { method: "POST", headers: { "content-type": "application/json", "x-jahiz-signature": `sha256=${signature}` }, body, signal: AbortSignal.timeout(1800) }).catch(() => undefined);
    }
  } catch {
    // Analytics must never prevent a project save or public page from loading.
  }
}

const DEFAULTS = {
  headline: "أصنع أشياء وأتركها هنا.",
  bio: "هذا المعرض مربوط بالاستوديو. ما يُنشر هناك يظهر هنا، والمسودات تبقى في الغرفة الخاصة.",
  statusLine: "أبني بهدوء",
  focus: "HTML · Python · Godot",
};

function asKind(value: string): Kind | null {
  if (value === "html" || value === "python" || value === "godot") return value;
  return null;
}

function asBool(value: boolean | number | string | undefined) {
  return value === true || value === 1 || value === "t" || value === "true";
}

function mapProfile(row: ProfileRow): PublicProfile {
  return {
    userId: row.user_id,
    handle: row.handle,
    displayName: row.display_name,
    headline: row.headline,
    bio: row.bio,
    location: row.location,
    statusLine: row.status_line,
    focus: row.focus,
  };
}

function mapCard(row: CardRow): ProjectCard | null {
  const kind = asKind(row.kind);
  if (!kind) return null;
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    summary: row.summary,
    kind,
    featured: asBool(row.featured),
    year: row.year ?? "",
    roleLabel: row.role_label ?? "",
  };
}

function countsOf(projects: ProjectCard[]): Counts {
  return {
    published: projects.length,
    html: projects.filter((item) => item.kind === "html").length,
    python: projects.filter((item) => item.kind === "python").length,
    godot: projects.filter((item) => item.kind === "godot").length,
  };
}

async function publishedCards(sql: Sql, userId: string) {
  const rows = await sql<CardRow>`
    select id, slug, title, summary, kind, featured, year, role_label
    from projects
    where user_id = ${userId} and status = 'published'
    order by featured desc, sort_order asc, created_at asc
    limit 60
  `;
  return rows.map(mapCard).filter((item): item is ProjectCard => item !== null);
}

async function uniqueSlug(sql: Sql, title: string) {
  const base = slugBase(title);
  for (let i = 0; i < 6; i += 1) {
    const slug = i === 0 ? base : `${base}-${crypto.randomUUID().slice(0, 4)}`;
    const hit = await sql<{ slug: string }>`select slug from projects where slug = ${slug}`;
    if (!hit.length) return slug;
  }
  return `${base}-${crypto.randomUUID().slice(0, 8)}`;
}

async function claimHandle(sql: Sql, userId: string, base: string) {
  const root = base.replace(/[^a-z0-9_]/g, "").slice(0, 24) || "studio";
  for (let i = 0; i < 8; i += 1) {
    const handle = i === 0 ? root : `${root.slice(0, 20)}${i + 1}`;
    const hit = await sql<{ user_id: string }>`select user_id from site_profiles where handle = ${handle}`;
    if (!hit.length || hit[0].user_id === userId) return handle;
  }
  return `${root.slice(0, 16)}${userId.replace(/[^a-z0-9]/gi, "").slice(0, 6).toLowerCase()}`;
}

export const getPublicGallery = createServerFn({ method: "GET" }).handler(async (): Promise<HomePayload> => {
  const sql = await getSql();
  await recordJahizEvent("gallery_view");
  const profiles = await sql<ProfileRow>`
    select user_id, handle, display_name, headline, bio, location, status_line, focus
    from site_profiles
    order by created_at asc, user_id asc
  `;
  const first = profiles[0];
  if (!first) return { mode: "intro" };
  const profile = mapProfile(first);
  const projects = await publishedCards(sql, profile.userId);
  return {
    mode: "gallery",
    profile,
    projects,
    counts: countsOf(projects),
    others: profiles.slice(1).map((row) => ({
      handle: row.handle,
      displayName: row.display_name,
    })),
  };
});

export const getPublicByHandle = createServerFn({ method: "GET" })
  .validator((handle: string) => handle.trim().toLowerCase())
  .handler(async ({ data: handle }): Promise<HandlePayload | null> => {
    if (!/^[a-z0-9_]{3,24}$/.test(handle)) return null;
    const sql = await getSql();
    const rows = await sql<ProfileRow>`
      select user_id, handle, display_name, headline, bio, location, status_line, focus
      from site_profiles
      where handle = ${handle}
    `;
    const row = rows[0];
    if (!row) return null;
    const profile = mapProfile(row);
    const projects = await publishedCards(sql, profile.userId);
    return { profile, projects, counts: countsOf(projects) };
  });

export const getPublicWork = createServerFn({ method: "GET" })
  .validator((slug: string) => slug.trim().toLowerCase())
  .handler(async ({ data: slug }): Promise<PublicWork | null> => {
    if (!/^[a-z0-9-]{2,80}$/.test(slug)) return null;
    const sql = await getSql();
    const rows = await sql<CardRow>`
      select p.id, p.slug, p.title, p.summary, p.kind, p.featured, p.year, p.role_label,
             p.body, p.source, p.embed_url, s.display_name, s.handle
      from projects p
      join site_profiles s on s.user_id = p.user_id
      where p.slug = ${slug} and p.status = 'published'
    `;
    const row = rows[0];
    const card = row ? mapCard(row) : null;
    if (!row || !card) return null;
    return {
      ...card,
      body: row.body ?? "",
      source: row.source ?? "",
      embedUrl: row.embed_url ?? "",
      author: row.display_name ?? "",
      handle: row.handle ?? "",
    };
  });

export const ensureProfile = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => parseEnsure(input))
  .handler(async ({ context, data }): Promise<MyProfile> => {
    const sql = await getSql();
    const existing = await sql<ProfileRow>`
      select user_id, handle, display_name, headline, bio, location, status_line, focus
      from site_profiles
      where user_id = ${context.userId}
    `;
    if (!existing[0]) {
      const account = await sql<{ name: string; email: string }>`
        select "name", "email" from "user" where "id" = ${context.userId}
      `;
      const email = account[0]?.email ?? "";
      const derived = data.handle || handleFromEmail(email, context.userId);
      const handle = await claimHandle(sql, context.userId, derived);
      const displayName =
        data.displayName ||
        (account[0]?.name && !account[0].name.includes("@") ? account[0].name.slice(0, 40) : handle);
      await sql`
        insert into site_profiles (
          user_id, handle, display_name, headline, bio, location, status_line, focus
        ) values (
          ${context.userId}, ${handle}, ${displayName}, ${DEFAULTS.headline},
          ${DEFAULTS.bio}, ${""}, ${DEFAULTS.statusLine}, ${DEFAULTS.focus}
        )
      `;
    }
    return readMine(sql, context.userId);
  });

async function readMine(sql: Sql, userId: string): Promise<MyProfile> {
  const rows = await sql<ProfileRow>`
    select user_id, handle, display_name, headline, bio, location, status_line, focus
    from site_profiles
    where user_id = ${userId}
  `;
  const row = rows[0];
  if (!row) throw new Error("المعرض غير جاهز بعد.");
  const primary = await sql<{ user_id: string }>`
    select user_id from site_profiles
    order by created_at asc, user_id asc
    limit 1
  `;
  return { ...mapProfile(row), isPrimary: primary[0]?.user_id === userId };
}

export const getMyProfile = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<MyProfile> => {
    const sql = await getSql();
    return readMine(sql, context.userId);
  });

export const updateMyProfile = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => parseProfile(input))
  .handler(async ({ context, data }): Promise<MyProfile> => {
    const sql = await getSql();
    const taken = await sql<{ user_id: string }>`
      select user_id from site_profiles
      where handle = ${data.handle} and user_id <> ${context.userId}
    `;
    if (taken.length) throw new Error("هذا الرابط مستخدم.");
    const updated = await sql<{ user_id: string }>`
      update site_profiles
      set handle = ${data.handle},
          display_name = ${data.displayName},
          headline = ${data.headline},
          bio = ${data.bio},
          location = ${data.location},
          status_line = ${data.statusLine},
          focus = ${data.focus},
          updated_at = now()
      where user_id = ${context.userId}
      returning user_id
    `;
    if (!updated.length) throw new Error("المعرض غير جاهز بعد.");
    return readMine(sql, context.userId);
  });

export const listMine = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<StudioListItem[]> => {
    const sql = await getSql();
    const rows = await sql<CardRow>`
      select id, slug, title, summary, kind, featured, year, role_label, status, sort_order
      from projects
      where user_id = ${context.userId}
      order by sort_order asc, created_at asc
    `;
    return rows.flatMap((row) => {
      const card = mapCard(row);
      if (!card) return [];
      const status: Status = row.status === "published" ? "published" : "draft";
      return [{ ...card, status, sortOrder: Number(row.sort_order ?? 0) }];
    });
  });

export const getMine = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator((id: string) => id)
  .handler(async ({ context, data: id }): Promise<StudioProject | null> => {
    if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
    const sql = await getSql();
    const rows = await sql<CardRow>`
      select id, slug, title, summary, kind, featured, year, role_label, status, sort_order,
             body, source, embed_url
      from projects
      where id = ${id} and user_id = ${context.userId}
    `;
    const row = rows[0];
    const card = row ? mapCard(row) : null;
    if (!row || !card) return null;
    return {
      ...card,
      status: row.status === "published" ? "published" : "draft",
      sortOrder: Number(row.sort_order ?? 0),
      body: row.body ?? "",
      source: row.source ?? "",
      embedUrl: row.embed_url ?? "",
    };
  });

export const saveProject = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => parseProject(input))
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    if (data.id) {
      const publishedAt = data.status === "published" ? new Date().toISOString() : null;
      const rows = await sql<{ id: string; slug: string; status: string }>`
        update projects
        set title = ${data.title},
            summary = ${data.summary},
            body = ${data.body},
            kind = ${data.kind},
            status = ${data.status},
            featured = ${data.featured},
            source = ${data.source},
            embed_url = ${data.embedUrl},
            year = ${data.year},
            role_label = ${data.roleLabel},
            updated_at = now(),
            published_at = case
              when ${data.status} = 'published' then coalesce(published_at, ${publishedAt}::timestamptz)
              else published_at
            end
        where id = ${data.id} and user_id = ${context.userId}
        returning id, slug, status
      `;
      const row = rows[0];
      if (!row) throw new Error("العمل غير موجود.");
      await recordJahizEvent("project_updated", context.userId, row.id);
      return { id: row.id, slug: row.slug, status: row.status as Status };
    }

    const tally = await sql<{ n: number }>`
      select count(*) as n from projects where user_id = ${context.userId}
    `;
    const count = Number(tally[0]?.n ?? 0);
    const order = await sql<{ n: number }>`
      select coalesce(max(sort_order), 0) as n from projects where user_id = ${context.userId}
    `;
    const id = crypto.randomUUID();
    const slug = await uniqueSlug(sql, data.title);
    const featured = count === 0 ? true : data.featured;
    const publishedAt = data.status === "published" ? new Date().toISOString() : null;
    await sql`
      insert into projects (
        id, user_id, slug, title, summary, body, kind, status, featured,
        source, embed_url, year, role_label, sort_order, published_at
      ) values (
        ${id}, ${context.userId}, ${slug}, ${data.title}, ${data.summary}, ${data.body},
        ${data.kind}, ${data.status}, ${featured}, ${data.source}, ${data.embedUrl},
        ${data.year}, ${data.roleLabel}, ${Number(order[0]?.n ?? 0) + 1},
        ${publishedAt}::timestamptz
      )
    `;
    await recordJahizEvent("project_created", context.userId, id);
    return { id, slug, status: data.status };
  });

export const setProjectStatus = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    if (!input || typeof input !== "object") throw new Error("بيانات ناقصة.");
    const raw = input as { id?: string; status?: string };
    if (!raw.id || !/^[0-9a-f-]{36}$/i.test(raw.id)) throw new Error("العمل غير موجود.");
    if (raw.status !== "draft" && raw.status !== "published") throw new Error("حالة النشر غير صالحة.");
    return { id: raw.id, status: raw.status as Status };
  })
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    if (data.status === "published") {
      const rows = await sql<CardRow>`
        select kind, source, embed_url from projects
        where id = ${data.id} and user_id = ${context.userId}
      `;
      const row = rows[0];
      if (!row) throw new Error("العمل غير موجود.");
      const kind = asKind(row.kind);
      const source = (row.source ?? "").trim();
      const embed = (row.embed_url ?? "").trim();
      if (kind === "godot" && !source && !embed) throw new Error("أضف سكربتًا أو رابط تشغيل قبل النشر.");
      if (kind !== "godot" && !source) throw new Error("أضف الكود قبل النشر.");
    }
    const updated = await sql<{ id: string }>`
      update projects
      set status = ${data.status},
          updated_at = now(),
          published_at = case
            when ${data.status} = 'published' then coalesce(published_at, now())
            else published_at
          end
      where id = ${data.id} and user_id = ${context.userId}
      returning id
    `;
    if (!updated.length) throw new Error("العمل غير موجود.");
    return { ok: true as const };
  });

export const moveProject = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    if (!input || typeof input !== "object") throw new Error("حركة غير صالحة.");
    const raw = input as { id?: string; direction?: string };
    if (!raw.id || (raw.direction !== "up" && raw.direction !== "down")) {
      throw new Error("حركة غير صالحة.");
    }
    return { id: raw.id, direction: raw.direction as "up" | "down" };
  })
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const rows = await sql<{ id: string }>`
      select id from projects
      where user_id = ${context.userId}
      order by sort_order asc, created_at asc
    `;
    const index = rows.findIndex((row) => row.id === data.id);
    if (index < 0) throw new Error("العمل غير موجود.");
    const swapWith = data.direction === "up" ? index - 1 : index + 1;
    if (swapWith < 0 || swapWith >= rows.length) return { ok: true as const };
    const next = rows.map((row) => row.id);
    const current = next[index];
    const other = next[swapWith];
    if (!current || !other) return { ok: true as const };
    next[index] = other;
    next[swapWith] = current;
    for (let i = 0; i < next.length; i += 1) {
      await sql`
        update projects set sort_order = ${i}
        where id = ${next[i]} and user_id = ${context.userId}
      `;
    }
    return { ok: true as const };
  });

export const deleteProject = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((id: string) => {
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error("العمل غير موجود.");
    return id;
  })
  .handler(async ({ context, data: id }) => {
    const sql = await getSql();
    await sql`delete from projects where id = ${id} and user_id = ${context.userId}`;
    return { ok: true as const };
  });

/** Admin-only operational metrics. The URL itself is not treated as a secret. */
export const getJahizStats = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const admins = (process.env.ADMIN_USER_IDS ?? "").split(",").map((id) => id.trim()).filter(Boolean);
    if (!admins.includes(context.userId)) throw new Error("غير مصرح لك بعرض هذه الصفحة.");
    const sql = await getSql();
    const [visits, verified, projects, recent] = await Promise.all([
      sql<{ count: number }>`select count(*) as count from jahiz_events where event_type = 'gallery_view'`,
      sql<{ count: number }>`select count(*) as count from "user" where "emailVerified" = true`,
      sql<{ count: number }>`select count(*) as count from projects`,
      sql<{ event_type: string; created_at: string; project_id: string | null }>`
        select event_type, created_at, project_id from jahiz_events order by created_at desc limit 20
      `,
    ]);
    return {
      visits: Number(visits[0]?.count ?? 0),
      verifiedUsers: Number(verified[0]?.count ?? 0),
      projects: Number(projects[0]?.count ?? 0),
      recent: recent.map((event) => ({ type: event.event_type, at: event.created_at, projectId: event.project_id })),
    };
  });
