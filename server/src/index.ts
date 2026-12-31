// Royal Promotions — standalone Node server.
// Serves the built client (dist/client) and POST /actions {action, args}
// backed by a local SQLite file (data/app.db by default, node:sqlite).
// No native modules and no external database are required.

import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { createHash, pbkdf2Sync, randomBytes, timingSafeEqual } from "node:crypto";
import { dirname, extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";

const ROOT_DIR = dirname(fileURLToPath(import.meta.url));

// Load .env (simple KEY=VALUE lines) if present; real environment
// variables from the hosting panel always win.
try {
  for (const line of readFileSync(join(ROOT_DIR, ".env"), "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (m && process.env[m[1]] === undefined) {
      process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  }
} catch {
  // no .env file — fine
}

const PORT = Number(process.env.PORT || 3000);
const DB_PATH = process.env.DATABASE_PATH || join(ROOT_DIR, "data", "app.db");
mkdirSync(dirname(DB_PATH), { recursive: true });

const db = new DatabaseSync(DB_PATH);
db.exec("PRAGMA journal_mode = WAL");
db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  is_admin INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS packages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  tagline TEXT NOT NULL DEFAULT '',
  price_pkr INTEGER NOT NULL DEFAULT 0,
  period TEXT NOT NULL DEFAULT '',
  features_json TEXT NOT NULL DEFAULT '[]',
  featured INTEGER NOT NULL DEFAULT 0,
  is_sample INTEGER NOT NULL DEFAULT 0,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS channels (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT '',
  followers TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  is_sample INTEGER NOT NULL DEFAULT 0,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS blog_posts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  excerpt TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL DEFAULT '',
  tag TEXT NOT NULL DEFAULT 'Guide',
  is_sample INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS enquiries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  contact TEXT NOT NULL DEFAULT '',
  channel_name TEXT NOT NULL DEFAULT '',
  package_name TEXT NOT NULL DEFAULT '',
  message TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'new',
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS admin_security (
  id INTEGER PRIMARY KEY,
  access_code_hash TEXT NOT NULL DEFAULT '',
  access_code_salt TEXT NOT NULL DEFAULT '',
  failed_attempts INTEGER NOT NULL DEFAULT 0,
  locked_until INTEGER NOT NULL DEFAULT 0
);
INSERT OR IGNORE INTO admin_security (id) VALUES (1);
CREATE TABLE IF NOT EXISTS login_activity (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL DEFAULT '',
  method TEXT NOT NULL DEFAULT 'password',
  result TEXT NOT NULL DEFAULT 'failed',
  ip TEXT NOT NULL DEFAULT '',
  user_agent TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
`);

// Migration: featured channels can carry their WhatsApp Channel link + DP.
{
  const cols = db.prepare("PRAGMA table_info(channels)").all() as Array<Record<string, unknown>>;
  if (!cols.some((c) => c.name === "link_url")) {
    db.exec("ALTER TABLE channels ADD COLUMN link_url TEXT NOT NULL DEFAULT ''");
  }
  if (!cols.some((c) => c.name === "dp_url")) {
    db.exec("ALTER TABLE channels ADD COLUMN dp_url TEXT NOT NULL DEFAULT ''");
  }
}

// ---------- helpers ----------
type Row = Record<string, unknown>;
const one = (sql: string, ...p: unknown[]) =>
  db.prepare(sql).get(...(p as never[])) as Row | undefined;
const all = (sql: string, ...p: unknown[]) =>
  db.prepare(sql).all(...(p as never[])) as Row[];
const run = (sql: string, ...p: unknown[]) =>
  db.prepare(sql).run(...(p as never[]));

function hashPassword(password: string, salt: string) {
  return pbkdf2Sync(password, Buffer.from(salt, "hex"), 120_000, 32, "sha256").toString("hex");
}
function safeEqual(a: string, b: string) {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}
function tokenHash(token: string) {
  return createHash("sha256").update(token).digest("hex");
}
function str(v: unknown, max = 500) {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}
function int(v: unknown, fallback = 0) {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? n : fallback;
}
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CHANNEL_LINK_RE = /^https:\/\/(www\.)?whatsapp\.com\/channel\/[A-Za-z0-9_-]+\/?$/;
// Empty means "no link" (clears it); anything else must be a real
// WhatsApp Channel link like https://whatsapp.com/channel/0029Vb...
function validChannelLink(v: unknown) {
  const link = str(v, 300);
  if (!link) return "";
  if (!CHANNEL_LINK_RE.test(link)) {
    throw new Error("Please enter a valid WhatsApp Channel link, like https://whatsapp.com/channel/0029Vb... — or leave it empty to remove the link.");
  }
  return link.replace(/\/$/, "");
}
// DP images come from WhatsApp's own CDN (og:image on the channel page).
function validDpUrl(v: unknown) {
  const url = str(v, 600);
  if (!url) return "";
  let parsed: URL;
  try { parsed = new URL(url); } catch { throw new Error("Channel DP image link is not valid."); }
  const host = parsed.hostname.toLowerCase();
  const ok = parsed.protocol === "https:" &&
    (host === "whatsapp.com" || host.endsWith(".whatsapp.com") ||
     host === "whatsapp.net" || host.endsWith(".whatsapp.net"));
  if (!ok) throw new Error("Channel DP image must come from WhatsApp. Paste the channel link again to fetch it automatically.");
  return url;
}
function decodeEntities(s: string) {
  return s
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">");
}
function metaContent(html: string, property: string) {
  const esc = property.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const patterns = [
    new RegExp(`<meta[^>]+property=["']${esc}["'][^>]+content=["']([^"']+)["']`, "i"),
    new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+property=["']${esc}["']`, "i"),
  ];
  for (const re of patterns) {
    const m = html.match(re);
    if (m) return decodeEntities(m[1].trim());
  }
  return "";
}
// Fetch a WhatsApp Channel page and read its public preview metadata:
// og:title = channel name, og:image = channel DP. Only ever fetches a
// validated whatsapp.com/channel URL. Throws a friendly error on any
// failure so the admin can fill name/DP manually.
async function fetchChannelPreview(link: string) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  let res: Response;
  try {
    res = await fetch(link, {
      signal: ctrl.signal,
      redirect: "follow",
      headers: {
        "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
        "accept-language": "en",
      },
    });
  } catch {
    throw new Error("Could not fetch the channel DP automatically. You can still save the link and type the channel name yourself.");
  } finally {
    clearTimeout(timer);
  }
  let finalHost = "";
  try { finalHost = new URL(res.url).hostname.toLowerCase(); } catch {}
  if (!res.ok || !(finalHost === "whatsapp.com" || finalHost.endsWith(".whatsapp.com"))) {
    throw new Error("Could not fetch the channel DP automatically. You can still save the link and type the channel name yourself.");
  }
  const html = (await res.text()).slice(0, 600_000);
  let name = metaContent(html, "og:title");
  // og:title sometimes reads "<Channel> | WhatsApp Channel" — keep the name part.
  name = name.replace(/\s*\|\s*WhatsApp Channel\s*$/i, "").replace(/\s+/g, " ").trim();
  let dpUrl = metaContent(html, "og:image");
  try { dpUrl = validDpUrl(dpUrl); } catch { dpUrl = ""; }
  if (!name && !dpUrl) {
    throw new Error("WhatsApp did not return a channel name or DP for this link. You can still save the link and type the channel name yourself.");
  }
  return { link, name: str(name, 160), dpUrl };
}
type ReqMeta = { ip: string; userAgent: string };
function logLogin(email: string, method: string, result: "success" | "failed", meta?: ReqMeta) {
  try {
    run("INSERT INTO login_activity (email,method,result,ip,user_agent,created_at) VALUES (?,?,?,?,?,?)",
      str(email,160).toLowerCase(), method, result, str(meta?.ip,80), str(meta?.userAgent,300), Date.now());
    run("DELETE FROM login_activity WHERE id NOT IN (SELECT id FROM login_activity ORDER BY id DESC LIMIT 500)");
  } catch {}
}

// ---------- sample seed (clearly marked Sample, seeded once) ----------
function seedSampleData() {
  const now = Date.now();
  const pkgCount = Number(one("SELECT COUNT(*) AS c FROM packages")?.c || 0);
  if (pkgCount === 0) {
    const pkgs: Array<[string, string, number, string, string[], number]> = [
      ["Starter Boost", "A gentle first push for a new channel.", 1500, "one-time",
        ["Promotion post in partner channels", "Channel profile review", "Basic growth report", "WhatsApp support"], 0],
      ["Growth Plan", "Our most popular push for steady follower growth.", 3500, "one-time",
        ["Everything in Starter Boost", "Featured placement for 7 days", "Cross-promotion with similar channels", "Content posting guidance", "Detailed growth report"], 1],
      ["Royal Premium", "Maximum visibility for serious channel owners.", 7000, "one-time",
        ["Everything in Growth Plan", "Featured placement for 30 days", "Sponsored post campaign", "Channel setup and branding help", "Priority WhatsApp support"], 0],
    ];
    pkgs.forEach(([name, tagline, price, period, features, featured], i) =>
      run("INSERT INTO packages (name,tagline,price_pkr,period,features_json,featured,is_sample,sort_order,created_at) VALUES (?,?,?,?,?,?,1,?,?)",
        name, tagline, price, period, JSON.stringify(features), featured, i, now));
  }
  const chCount = Number(one("SELECT COUNT(*) AS c FROM channels")?.c || 0);
  if (chCount === 0) {
    const channels: Array<[string, string, string]> = [
      ["Daily Updates PK", "News & Updates", "25,000+"],
      ["Tech Tips Urdu", "Technology", "18,500+"],
      ["Islamic Reminders", "Religious", "42,000+"],
      ["Business Growth Hub", "Business", "12,300+"],
      ["Study Notes Channel", "Education", "9,800+"],
      ["Fun & Entertainment", "Entertainment", "31,000+"],
    ];
    channels.forEach(([name, category, followers], i) =>
      run("INSERT INTO channels (name,category,followers,description,is_sample,sort_order,created_at) VALUES (?,?,?,'',1,?,?)",
        name, category, followers, i, now));
  }
  const blogCount = Number(one("SELECT COUNT(*) AS c FROM blog_posts")?.c || 0);
  if (blogCount === 0) {
    const posts: Array<[string, string, string, string]> = [
      ["How to Grow a WhatsApp Channel From Zero",
        "A practical starting plan: pick a clear niche, post on a schedule, and make your channel easy to discover and share.",
        "Guide",
        "Growing a WhatsApp Channel starts with clarity. Choose one clear topic so visitors instantly understand what they will get, and write a short channel description that says who it is for.\n\nPost consistently. Two or three quality posts a day at times your audience is awake beat twenty random posts. Use clear headlines, short paragraphs and one idea per post.\n\nMake sharing easy. Ask happy followers to forward posts to friends who would enjoy them, and cross-promote with channels in a similar niche. Promotion works best when the channel already has good content worth following, so build a small library of strong posts first, then invest in reach."],
      ["5 Mistakes That Stop Channel Growth",
        "Posting too often, copying others, ignoring your description — the common errors that quietly kill follower growth.",
        "Tips",
        "The first mistake is posting without a plan. Random content confuses new visitors and gives them no reason to stay.\n\nSecond, copying other channels word for word. Followers can find the original anywhere; your own voice and selection are what make a channel valuable.\n\nThird, a weak channel name and description. If people cannot tell what your channel is about in five seconds, they will not follow it.\n\nFourth, ignoring timing. Posts published when your audience is asleep get buried. Fifth, giving up too early — most channels grow slowly at first, then faster once a base of loyal followers starts sharing."],
      ["Promotion or Organic Growth: What Works Best?",
        "Paid promotion and organic growth are not rivals. Here is how to combine both without wasting your budget.",
        "Marketing",
        "Organic growth is free but slow: great content, sharing and cross-promotion gradually bring followers who genuinely care about your topic.\n\nPaid promotion is faster. A featured placement or sponsored post puts your channel in front of a large, relevant audience in days instead of months.\n\nThe best results usually come from combining both. Build solid content first, promote to reach new people, then keep those followers with consistent quality. Never trust anyone who guarantees an exact number of followers — real growth depends on your niche, content and audience response."],
      ["How to Keep Your Channel and Account Safe",
        "Simple safety habits: protect your number, never share codes, and recognise common promotion scams.",
        "Safety",
        "Your WhatsApp account is the key to your channel, so protect it. Turn on two-step verification in WhatsApp settings and use a strong PIN that you do not reuse anywhere else.\n\nNever share a verification code with anyone, including anyone claiming to be from WhatsApp or from a promotion service. Legitimate promoters never need your code or your password.\n\nBe careful with deals that sound too good to be true, such as huge follower numbers for almost no money. Confirm who you are dealing with, agree the package clearly on WhatsApp first, and keep screenshots of your conversation."],
    ];
    posts.forEach(([title, excerpt, tag, body], i) =>
      run("INSERT INTO blog_posts (title,excerpt,body,tag,is_sample,created_at) VALUES (?,?,?,?,1,?)",
        title, excerpt, body, tag, now - i * 86400000));
  }
  if (!one("SELECT key FROM settings WHERE key='popup'")) {
    run("INSERT INTO settings (key,value) VALUES ('popup',?)", JSON.stringify({
      enabled: true,
      title: "Welcome to Royal Promotions",
      body: "Promote • Grow • Connect. Message us on WhatsApp to grow your WhatsApp Channel with honest, targeted promotion.",
      buttonText: "Chat on WhatsApp",
    }));
  }
}
seedSampleData();

// ---------- owner seed + setup code ----------
function seedOwnerFromEnv() {
  const email = (process.env.OWNER_EMAIL || "").trim().toLowerCase();
  const password = process.env.OWNER_PASSWORD || "";
  if (!email && !password) return;
  try {
    if (!EMAIL_RE.test(email) || password.length < 6) {
      console.log("OWNER SEED: OWNER_EMAIL / OWNER_PASSWORD are not valid (valid email and a password of at least 6 characters are required) — owner account was not created.");
      return;
    }
    if (one("SELECT id FROM users WHERE is_admin=1 LIMIT 1")) return;
    const salt = randomBytes(16).toString("hex");
    const hash = hashPassword(password, salt);
    const existing = one("SELECT id FROM users WHERE email=? LIMIT 1", email);
    if (existing) {
      run("UPDATE users SET password_hash=?, salt=?, is_admin=1 WHERE id=?", hash, salt, existing.id);
    } else {
      const name = str(process.env.OWNER_NAME, 80) || "Owner";
      run("INSERT INTO users (name,email,password_hash,salt,is_admin,created_at) VALUES (?,?,?,?,1,?)",
        name, email, hash, salt, Date.now());
    }
    console.log("OWNER SEED: owner/admin account created from environment variables for " + email + ". Sign in at /royal-admin-panel with OWNER_EMAIL and OWNER_PASSWORD.");
  } catch {
    console.log("OWNER SEED: could not create the owner account from environment variables. Check OWNER_EMAIL/OWNER_PASSWORD.");
  }
}
seedOwnerFromEnv();

// Official WhatsApp Channel link from env, so a Render redeploy (which wipes
// SQLite) does not lose the Join button. A link saved in Admin Settings wins
// while the database survives; the env value is the default when DB is empty.
function seedChannelLinkFromEnv() {
  const link = (process.env.OWNER_CHANNEL_LINK || "").trim();
  if (!link) return;
  if (!CHANNEL_LINK_RE.test(link)) {
    console.log("CHANNEL LINK SEED: OWNER_CHANNEL_LINK is not a valid https://whatsapp.com/channel/... link — ignored.");
    return;
  }
  try {
    const row = one("SELECT value FROM settings WHERE key='whatsapp_channel_link'");
    const existing = String(row?.value || "");
    if (CHANNEL_LINK_RE.test(existing)) return; // admin-saved link wins
    run("INSERT INTO settings (key,value) VALUES ('whatsapp_channel_link',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value", link);
    console.log("CHANNEL LINK SEED: official WhatsApp Channel link restored from OWNER_CHANNEL_LINK.");
    // Best-effort DP fetch so the Join button shows the channel DP too.
    fetchChannelPreview(link).then((preview) => {
      if (!preview.dpUrl) return;
      const cur = one("SELECT value FROM settings WHERE key='whatsapp_channel_link'");
      const dp = one("SELECT value FROM settings WHERE key='whatsapp_channel_dp'");
      if (String(cur?.value || "") === link && !String(dp?.value || "")) {
        run("INSERT INTO settings (key,value) VALUES ('whatsapp_channel_dp',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value", preview.dpUrl);
      }
    }).catch(() => {});
  } catch {
    console.log("CHANNEL LINK SEED: could not seed OWNER_CHANNEL_LINK.");
  }
}
seedChannelLinkFromEnv();

if (!process.env.ADMIN_SETUP_CODE) {
  try {
    const codeFile = join(ROOT_DIR, "data", "admin-setup-code.txt");
    mkdirSync(dirname(codeFile), { recursive: true });
    let code = "";
    try { code = readFileSync(codeFile, "utf8").trim(); } catch {}
    if (!code) {
      code = "RP-" + randomBytes(6).toString("hex").toUpperCase();
      writeFileSync(codeFile, code + "\n");
    }
    process.env.ADMIN_SETUP_CODE = code;
    console.log("");
    console.log("==================================================");
    console.log("  OWNER SETUP / RECOVERY CODE: " + code);
    console.log("  Open /royal-admin-panel to activate admin access");
    console.log("  or reset a forgotten owner password.");
    console.log("  Keep it secret — never share it with anyone.");
    console.log("==================================================");
    console.log("");
  } catch {}
}

// ---------- auth ----------
function createSession(userId: number) {
  const token = randomBytes(32).toString("hex");
  const now = Date.now();
  run("INSERT INTO sessions (user_id,token_hash,expires_at,created_at) VALUES (?,?,?,?)",
    userId, tokenHash(token), now + 12 * 60 * 60 * 1000, now);
  return token;
}
function sessionUser(token: unknown) {
  if (typeof token !== "string" || !token) return undefined;
  const row = one(
    `SELECT u.id,u.name,u.email,u.is_admin FROM sessions s JOIN users u ON u.id=s.user_id
     WHERE s.token_hash=? AND s.expires_at>? LIMIT 1`, tokenHash(token), Date.now());
  return row;
}
function requireAdmin(args: Row) {
  const user = sessionUser(args.token);
  if (!user) throw new Error("Please sign in first.");
  if (!Number(user.is_admin)) throw new Error("This is for the admin only.");
  return user;
}
function checkAccessCodeLock() {
  const sec = one("SELECT * FROM admin_security WHERE id=1")!;
  if (Number(sec.locked_until) > Date.now()) {
    throw new Error("Too many wrong attempts. Please try again in a few minutes.");
  }
  return sec;
}
function registerFailedAttempt() {
  const sec = one("SELECT * FROM admin_security WHERE id=1")!;
  const failed = Number(sec.failed_attempts) + 1;
  if (failed >= 5) {
    run("UPDATE admin_security SET failed_attempts=0, locked_until=? WHERE id=1", Date.now() + 15 * 60 * 1000);
  } else {
    run("UPDATE admin_security SET failed_attempts=? WHERE id=1", failed);
  }
}

// ---------- public data shapes ----------
function publicPackages() {
  return all("SELECT * FROM packages ORDER BY sort_order ASC, id ASC").map((r) => ({
    id: r.id, name: r.name, tagline: r.tagline, pricePkr: r.price_pkr, period: r.period,
    features: JSON.parse(String(r.features_json || "[]")), featured: !!Number(r.featured),
    isSample: !!Number(r.is_sample),
  }));
}
function publicChannels() {
  return all("SELECT * FROM channels ORDER BY is_sample ASC, sort_order ASC, id DESC").map((r) => ({
    id: r.id, name: r.name, category: r.category, followers: r.followers,
    description: r.description, linkUrl: String(r.link_url || ""),
    dpUrl: String(r.dp_url || ""), isSample: !!Number(r.is_sample),
  }));
}
function whatsappChannelLink() {
  const row = one("SELECT value FROM settings WHERE key='whatsapp_channel_link'");
  const link = String(row?.value || "");
  return CHANNEL_LINK_RE.test(link) ? link : "";
}
function whatsappChannelDp() {
  if (!whatsappChannelLink()) return "";
  const row = one("SELECT value FROM settings WHERE key='whatsapp_channel_dp'");
  try { return validDpUrl(String(row?.value || "")); } catch { return ""; }
}
function publicBlog() {
  return all("SELECT * FROM blog_posts ORDER BY created_at DESC, id DESC").map((r) => ({
    id: r.id, title: r.title, excerpt: r.excerpt, body: r.body, tag: r.tag,
    isSample: !!Number(r.is_sample), createdAt: r.created_at,
  }));
}
function popupSettings() {
  const row = one("SELECT value FROM settings WHERE key='popup'");
  try { return JSON.parse(String(row?.value || "{}")); } catch { return {}; }
}

// ---------- actions ----------
const Actions: Record<string, (args: Row, meta: ReqMeta) => unknown> = {
  getSiteData() {
    return {
      packages: publicPackages(), channels: publicChannels(), blogPosts: publicBlog(),
      popup: popupSettings(), whatsappChannelLink: whatsappChannelLink(),
      whatsappChannelDp: whatsappChannelDp(),
    };
  },

  submitEnquiry(args) {
    const name = str(args.name, 120);
    const message = str(args.message, 2000);
    if (!name) throw new Error("Please enter your name.");
    if (!message) throw new Error("Please write a short message.");
    run("INSERT INTO enquiries (name,contact,channel_name,package_name,message,status,created_at) VALUES (?,?,?,?,?,'new',?)",
      name, str(args.contact, 160), str(args.channelName, 160), str(args.packageName, 160), message, Date.now());
    return { ok: true };
  },

  adminStatus(args) {
    const user = sessionUser(args.token);
    const sec = one("SELECT access_code_hash FROM admin_security WHERE id=1");
    return {
      isAdmin: !!user && !!Number(user.is_admin),
      hasAdmin: !!one("SELECT id FROM users WHERE is_admin=1 LIMIT 1"),
      hasAccessCode: !!sec?.access_code_hash,
      email: user ? String(user.email) : "",
    };
  },

  adminLogin(args, meta) {
    const email = str(args.email, 160).toLowerCase();
    try { checkAccessCodeLock(); } catch (e) { logLogin(email, "password", "failed", meta); throw e; }
    const password = typeof args.password === "string" ? args.password : "";
    const user = one("SELECT * FROM users WHERE email=? LIMIT 1", email);
    if (!user || !Number(user.is_admin) || !safeEqual(hashPassword(password, String(user.salt)), String(user.password_hash))) {
      registerFailedAttempt();
      logLogin(email, "password", "failed", meta);
      throw new Error("Email or password is incorrect.");
    }
    run("UPDATE admin_security SET failed_attempts=0 WHERE id=1");
    logLogin(email, "password", "success", meta);
    return { token: createSession(Number(user.id)), email: String(user.email), name: String(user.name) };
  },

  adminUnlock(args, meta) {
    let sec: Row;
    try { sec = checkAccessCodeLock(); } catch (e) { logLogin("", "access_code", "failed", meta); throw e; }
    const code = typeof args.code === "string" ? args.code : "";
    if (!sec.access_code_hash) { logLogin("", "access_code", "failed", meta); throw new Error("No access code has been set yet. Sign in with the owner email and password."); }
    if (!safeEqual(hashPassword(code, String(sec.access_code_salt)), String(sec.access_code_hash))) {
      registerFailedAttempt();
      logLogin("", "access_code", "failed", meta);
      throw new Error("Access code is incorrect.");
    }
    const admin = one("SELECT id,email,name FROM users WHERE is_admin=1 ORDER BY id ASC LIMIT 1");
    if (!admin) { logLogin("", "access_code", "failed", meta); throw new Error("No admin account exists yet."); }
    run("UPDATE admin_security SET failed_attempts=0 WHERE id=1");
    logLogin(String(admin.email), "access_code", "success", meta);
    return { token: createSession(Number(admin.id)), email: String(admin.email), name: String(admin.name) };
  },

  claimAdmin(args, meta) {
    const claimEmail = str(args.email, 160).toLowerCase();
    try { checkAccessCodeLock(); } catch (e) { logLogin(claimEmail, "setup", "failed", meta); throw e; }
    const code = typeof args.code === "string" ? args.code : "";
    if (!process.env.ADMIN_SETUP_CODE || !safeEqual(code, process.env.ADMIN_SETUP_CODE)) {
      registerFailedAttempt();
      logLogin(claimEmail, "setup", "failed", meta);
      throw new Error("Setup code is incorrect.");
    }
    if (one("SELECT id FROM users WHERE is_admin=1 LIMIT 1")) {
      throw new Error("An admin already exists. Sign in, or reset the owner password with the recovery code.");
    }
    const name = str(args.name, 120) || "Owner";
    const email = str(args.email, 160).toLowerCase();
    const password = typeof args.password === "string" ? args.password : "";
    if (!EMAIL_RE.test(email)) throw new Error("Please enter a valid email address.");
    if (password.length < 6) throw new Error("Password must be at least 6 characters.");
    const salt = randomBytes(16).toString("hex");
    const hash = hashPassword(password, salt);
    const existing = one("SELECT id FROM users WHERE email=? LIMIT 1", email);
    let id: number;
    if (existing) {
      run("UPDATE users SET name=?, password_hash=?, salt=?, is_admin=1 WHERE id=?", name, hash, salt, existing.id);
      id = Number(existing.id);
    } else {
      const res = run("INSERT INTO users (name,email,password_hash,salt,is_admin,created_at) VALUES (?,?,?,?,1,?)",
        name, email, hash, salt, Date.now()) as unknown as { lastInsertRowid: number | bigint };
      id = Number(res.lastInsertRowid);
    }
    run("UPDATE admin_security SET failed_attempts=0 WHERE id=1");
    logLogin(email, "setup", "success", meta);
    return { token: createSession(id), email, name };
  },

  resetOwnerPassword(args, meta) {
    const resetEmail = str(args.email, 160).toLowerCase();
    try { checkAccessCodeLock(); } catch (e) { logLogin(resetEmail, "password_reset", "failed", meta); throw e; }
    const code = typeof args.code === "string" ? args.code : "";
    if (!process.env.ADMIN_SETUP_CODE || !safeEqual(code, process.env.ADMIN_SETUP_CODE)) {
      registerFailedAttempt();
      logLogin(resetEmail, "password_reset", "failed", meta);
      throw new Error("Recovery code is incorrect.");
    }
    const email = str(args.email, 160).toLowerCase();
    const password = typeof args.password === "string" ? args.password : "";
    if (password.length < 6) throw new Error("Password must be at least 6 characters.");
    const user = one("SELECT id FROM users WHERE email=? AND is_admin=1 LIMIT 1", email);
    if (!user) throw new Error("No admin account was found for this email.");
    const salt = randomBytes(16).toString("hex");
    run("UPDATE users SET password_hash=?, salt=? WHERE id=?", hashPassword(password, salt), salt, user.id);
    run("DELETE FROM sessions WHERE user_id=?", user.id);
    run("UPDATE admin_security SET failed_attempts=0 WHERE id=1");
    logLogin(email, "password_reset", "success", meta);
    return { ok: true };
  },

  adminLock(args) {
    if (typeof args.token === "string") run("DELETE FROM sessions WHERE token_hash=?", tokenHash(args.token));
    return { ok: true };
  },

  adminData(args) {
    requireAdmin(args);
    return {
      packages: publicPackages(),
      channels: publicChannels(),
      blogPosts: publicBlog(),
      popup: popupSettings(),
      whatsappChannelLink: whatsappChannelLink(),
      whatsappChannelDp: whatsappChannelDp(),
      enquiries: all("SELECT * FROM enquiries ORDER BY created_at DESC, id DESC").map((r) => ({
        id: r.id, name: r.name, contact: r.contact, channelName: r.channel_name,
        packageName: r.package_name, message: r.message, status: r.status, createdAt: r.created_at,
      })),
      hasAccessCode: !!one("SELECT access_code_hash FROM admin_security WHERE id=1")?.access_code_hash,
      loginActivity: all("SELECT id,email,method,result,ip,user_agent,created_at FROM login_activity ORDER BY id DESC LIMIT 100").map((r) => ({
        id: r.id, email: r.email, method: r.method, result: r.result, ip: r.ip,
        userAgent: r.user_agent, createdAt: r.created_at,
      })),
      users: all("SELECT id,name,email,is_admin,created_at FROM users ORDER BY id ASC").map((r) => ({
        id: r.id, name: r.name, email: r.email, isAdmin: !!Number(r.is_admin), createdAt: r.created_at,
      })),
    };
  },

  adminSavePackage(args) {
    requireAdmin(args);
    const name = str(args.name, 160);
    if (!name) throw new Error("Package name is required.");
    const features = Array.isArray(args.features)
      ? args.features.map((f) => str(f, 200)).filter(Boolean).slice(0, 12) : [];
    const values = [name, str(args.tagline, 300), Math.max(0, int(args.pricePkr)), str(args.period, 60),
      JSON.stringify(features), args.featured ? 1 : 0, args.isSample ? 1 : 0, int(args.sortOrder)];
    if (args.id) {
      run("UPDATE packages SET name=?,tagline=?,price_pkr=?,period=?,features_json=?,featured=?,is_sample=?,sort_order=? WHERE id=?",
        ...values, int(args.id));
    } else {
      run("INSERT INTO packages (name,tagline,price_pkr,period,features_json,featured,is_sample,sort_order,created_at) VALUES (?,?,?,?,?,?,?,?,?)",
        ...values, Date.now());
    }
    return { ok: true };
  },
  adminDeletePackage(args) {
    requireAdmin(args);
    run("DELETE FROM packages WHERE id=?", int(args.id));
    return { ok: true };
  },
  adminSaveChannel(args) {
    requireAdmin(args);
    const name = str(args.name, 160);
    if (!name) throw new Error("Channel name is required.");
    const values = [name, str(args.category, 120), str(args.followers, 60), str(args.description, 500),
      validChannelLink(args.linkUrl), validDpUrl(args.dpUrl), args.isSample ? 1 : 0, int(args.sortOrder)];
    if (args.id) {
      run("UPDATE channels SET name=?,category=?,followers=?,description=?,link_url=?,dp_url=?,is_sample=?,sort_order=? WHERE id=?",
        ...values, int(args.id));
    } else {
      run("INSERT INTO channels (name,category,followers,description,link_url,dp_url,is_sample,sort_order,created_at) VALUES (?,?,?,?,?,?,?,?,?)",
        ...values, Date.now());
    }
    return { ok: true };
  },
  adminDeleteChannel(args) {
    requireAdmin(args);
    run("DELETE FROM channels WHERE id=?", int(args.id));
    return { ok: true };
  },
  adminSaveBlogPost(args) {
    requireAdmin(args);
    const title = str(args.title, 200);
    if (!title) throw new Error("Post title is required.");
    const values = [title, str(args.excerpt, 500), str(args.body, 20000), str(args.tag, 60) || "Guide",
      args.isSample ? 1 : 0];
    if (args.id) {
      run("UPDATE blog_posts SET title=?,excerpt=?,body=?,tag=?,is_sample=? WHERE id=?", ...values, int(args.id));
    } else {
      run("INSERT INTO blog_posts (title,excerpt,body,tag,is_sample,created_at) VALUES (?,?,?,?,?,?)", ...values, Date.now());
    }
    return { ok: true };
  },
  adminDeleteBlogPost(args) {
    requireAdmin(args);
    run("DELETE FROM blog_posts WHERE id=?", int(args.id));
    return { ok: true };
  },
  adminSavePopup(args) {
    requireAdmin(args);
    const popup = {
      enabled: !!args.enabled,
      title: str(args.title, 160),
      body: str(args.body, 600),
      buttonText: str(args.buttonText, 80) || "Chat on WhatsApp",
    };
    run("INSERT INTO settings (key,value) VALUES ('popup',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
      JSON.stringify(popup));
    return { ok: true };
  },
  async adminFetchChannelPreview(args) {
    requireAdmin(args);
    const link = validChannelLink(args.link);
    if (!link) throw new Error("Please paste a WhatsApp Channel link first.");
    return fetchChannelPreview(link);
  },
  adminSaveChannelLink(args) {
    requireAdmin(args);
    const link = validChannelLink(args.link);
    const dpUrl = link ? validDpUrl(args.dpUrl) : "";
    if (link) {
      run("INSERT INTO settings (key,value) VALUES ('whatsapp_channel_link',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value", link);
      if (dpUrl) {
        run("INSERT INTO settings (key,value) VALUES ('whatsapp_channel_dp',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value", dpUrl);
      } else {
        run("DELETE FROM settings WHERE key='whatsapp_channel_dp'");
      }
    } else {
      run("DELETE FROM settings WHERE key='whatsapp_channel_link'");
      run("DELETE FROM settings WHERE key='whatsapp_channel_dp'");
    }
    return { ok: true, whatsappChannelLink: link, whatsappChannelDp: dpUrl };
  },
  adminSetEnquiryStatus(args) {
    requireAdmin(args);
    const status = ["new", "read", "done"].includes(String(args.status)) ? String(args.status) : "read";
    run("UPDATE enquiries SET status=? WHERE id=?", status, int(args.id));
    return { ok: true };
  },
  adminDeleteEnquiry(args) {
    requireAdmin(args);
    run("DELETE FROM enquiries WHERE id=?", int(args.id));
    return { ok: true };
  },
  adminChangePassword(args, meta) {
    const admin = requireAdmin(args);
    const current = typeof args.currentPassword === "string" ? args.currentPassword : "";
    const next = typeof args.newPassword === "string" ? args.newPassword : "";
    const confirm = typeof args.confirmPassword === "string" ? args.confirmPassword : "";
    const user = one("SELECT * FROM users WHERE id=? LIMIT 1", admin.id)!;
    if (!safeEqual(hashPassword(current, String(user.salt)), String(user.password_hash))) {
      logLogin(String(admin.email), "password_change", "failed", meta);
      throw new Error("Current password is incorrect.");
    }
    if (next.length < 8) throw new Error("New password must be at least 8 characters.");
    if (next !== confirm) throw new Error("New password and confirmation do not match.");
    if (next === current) throw new Error("New password must be different from the current password.");
    const salt = randomBytes(16).toString("hex");
    run("UPDATE users SET password_hash=?, salt=? WHERE id=?", hashPassword(next, salt), salt, admin.id);
    // Keep this session, sign out everywhere else.
    run("DELETE FROM sessions WHERE user_id=? AND token_hash<>?", admin.id, tokenHash(String(args.token)));
    logLogin(String(admin.email), "password_change", "success", meta);
    return { ok: true };
  },
  adminSetAccessCode(args) {
    requireAdmin(args);
    const code = typeof args.code === "string" ? args.code : "";
    if (code.length < 8) throw new Error("Access code must be at least 8 characters.");
    const salt = randomBytes(16).toString("hex");
    run("UPDATE admin_security SET access_code_hash=?, access_code_salt=?, failed_attempts=0, locked_until=0 WHERE id=1",
      hashPassword(code, salt), salt);
    return { ok: true };
  },
};

// ---------- HTTP server ----------
const clientDir = join(ROOT_DIR, "dist", "client");
const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".json": "application/json",
  ".txt": "text/plain; charset=utf-8",
  ".woff2": "font/woff2",
};

function sendJson(res: import("node:http").ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store, no-cache, must-revalidate", pragma: "no-cache" });
  res.end(JSON.stringify(body));
}

const server = createServer((req, res) => {
  const url = new URL(req.url || "/", "http://localhost");

  if (req.method === "POST" && url.pathname === "/actions") {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 1_000_000) req.destroy();
    });
    req.on("end", async () => {
      try {
        const { action, args } = JSON.parse(raw || "{}") as { action?: string; args?: Row };
        const handler = action ? Actions[action] : undefined;
        if (!handler) return sendJson(res, 404, { error: "Unknown action" });
        const fwd = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
        const meta: ReqMeta = { ip: fwd || req.socket.remoteAddress || "", userAgent: String(req.headers["user-agent"] || "") };
        return sendJson(res, 200, await handler(args ?? {}, meta));
      } catch (err) {
        return sendJson(res, 400, { error: err instanceof Error ? err.message : "Server error" });
      }
    });
    return;
  }

  if (req.method !== "GET" && req.method !== "HEAD") {
    return sendJson(res, 405, { error: "Method not allowed" });
  }

  // Static client files with SPA fallback (covers /royal-admin-panel).
  const safePath = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, "");
  let filePath = join(clientDir, safePath);
  if (!filePath.startsWith(clientDir) || !existsSync(filePath) || statSync(filePath).isDirectory()) {
    filePath = join(clientDir, "index.html");
  }
  try {
    const body = readFileSync(filePath);
    res.writeHead(200, {
      "content-type": MIME[extname(filePath)] || "application/octet-stream",
      "cache-control": filePath.endsWith("index.html") ? "no-cache" : "public, max-age=31536000, immutable",
    });
    res.end(req.method === "HEAD" ? undefined : body);
  } catch {
    sendJson(res, 500, { error: "Website files were not found. Please rebuild the site and try again." });
  }
});

server.on("error", (err: NodeJS.ErrnoException) => {
  if (err.code === "EADDRINUSE") {
    console.log("ERROR: Port " + PORT + " is already in use. Close the old server, then start again.");
    process.exit(1);
  }
  throw err;
});

server.listen(PORT, () => {
  console.log("==================================================");
  console.log("  Royal Promotions is running.");
  console.log("  Website: http://localhost:" + PORT);
  console.log("  Admin Panel (owner only): http://localhost:" + PORT + "/royal-admin-panel");
  console.log("  Press Ctrl+C in this window to stop the server.");
  console.log("==================================================");
  console.log("Database: " + DB_PATH);
  try {
    const row = one("SELECT email FROM users WHERE is_admin=1 ORDER BY id ASC LIMIT 1");
    console.log(row?.email
      ? "OWNER ACCOUNT EMAIL: " + row.email + " (sign in at /royal-admin-panel)"
      : "OWNER ACCOUNT: not created yet — set OWNER_EMAIL/OWNER_PASSWORD or use the setup code at /royal-admin-panel.");
  } catch {}
});
