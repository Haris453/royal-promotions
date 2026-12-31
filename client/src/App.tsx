import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  ArrowRight, ArrowUp, BadgeCheck, BarChart3, BookOpen, Check, ChevronDown,
  Crown, Facebook, Instagram, LayoutDashboard, Lock, Megaphone, Menu, MessageCircle,
  Package, Pencil, Plus, Search, Send, ShieldCheck, Sparkles, Star, Target,
  Trash2, TrendingUp, Twitter, Users, X, Youtube, Zap,
} from "lucide-react";
import { call, type AdminData, type BlogPost, type Channel, type ChannelPreview, type Pkg, type SiteData } from "./api";
import { LOGO } from "./assets/logo";
import { WHATSAPP_ICON } from "./assets/whatsapp-icon";

export const WA_NUMBER = "923552092694";
const wa = (text: string) => `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(text)}`;
const money = (n: number) => "Rs " + n.toLocaleString("en-PK");
const fmtDateTime = (t: number) => new Date(t).toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true });
const fmtDate = (t: number) => new Date(t).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
const deviceSummary = (ua?: string) => {
  if (!ua) return "";
  const os = /Android/i.test(ua) ? "Android" : /iPhone|iPad/i.test(ua) ? "iPhone/iPad" : /Windows/i.test(ua) ? "Windows" : /Macintosh|Mac OS/i.test(ua) ? "Mac" : /Linux/i.test(ua) ? "Linux" : "";
  const br = /Edg\//i.test(ua) ? "Edge" : /OPR\/|Opera/i.test(ua) ? "Opera" : /Chrome\//i.test(ua) ? "Chrome" : /Firefox\//i.test(ua) ? "Firefox" : /Safari\//i.test(ua) ? "Safari" : "";
  return [os, br].filter(Boolean).join(" • ") || "Unknown device";
};

export function WhatsAppIcon({ size = 28 }: { size?: number }) {
  return (
    <img
      src={WHATSAPP_ICON}
      alt=""
      aria-hidden="true"
      width={size}
      height={size}
      style={{
        width: size, height: size, borderRadius: "50%", objectFit: "cover",
        background: "#fff", display: "inline-block", flex: "none",
      }}
    />
  );
}

function Reveal({ children, delay = 0, className = "" }: { children: ReactNode; delay?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => { if (e.isIntersecting) { setShown(true); io.disconnect(); } }),
      { threshold: 0.12 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} className={`reveal ${shown ? "shown" : ""} ${className}`} style={{ transitionDelay: `${delay}ms` }}>
      {children}
    </div>
  );
}

function Counter({ to, suffix = "" }: { to: number; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [val, setVal] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let raf = 0;
    const io = new IntersectionObserver((entries) => {
      if (!entries[0].isIntersecting) return;
      io.disconnect();
      const start = performance.now();
      const tick = (t: number) => {
        const p = Math.min(1, (t - start) / 1600);
        setVal(Math.round(to * (1 - Math.pow(1 - p, 3))));
        if (p < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }, { threshold: 0.4 });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, [to]);
  return <span ref={ref}>{val.toLocaleString()}{suffix}</span>;
}

const ROTATING = ["Grow", "Promote", "Boost", "Connect"];
const NAV = [
  ["Home", "#home"], ["Services", "#services"], ["Packages", "#packages"],
  ["Channels", "#channels"], ["Blog", "#blog"], ["FAQ", "#faq"],
] as const;

const SERVICES = [
  { icon: Megaphone, tint: "green", title: "Channel Promotion", text: "Targeted promotion posts that put your WhatsApp Channel in front of people who already follow similar channels." },
  { icon: Crown, tint: "gold", title: "Featured Placement", text: "Premium featured spots in our channels showcase so new visitors discover your channel first." },
  { icon: Users, tint: "blue", title: "Cross-Promotion", text: "Partner with channels in your niche and exchange audiences in a fair, agreed way that helps both sides grow." },
  { icon: Target, tint: "purple", title: "Sponsored Posts", text: "Sponsored posts inside active channels, written clearly and scheduled at times your audience is awake." },
  { icon: Sparkles, tint: "pink", title: "Channel Setup & Branding", text: "Channel name, description, profile and first posts polished so visitors understand your channel in seconds." },
  { icon: BarChart3, tint: "orange", title: "Content Strategy", text: "A simple posting plan for your niche: what to post, when to post, and how to keep followers engaged." },
];

const FAQS: Array<[string, string]> = [
  ["How does WhatsApp Channel promotion work?", "You choose a package and message us on WhatsApp with your channel link. We promote your channel to a relevant audience through featured placement, partner channels and sponsored posts, then share a simple report of what was done."],
  ["How many followers will I get?", "No honest promoter can guarantee an exact number. Results depend on your niche, content quality and how appealing your channel looks to new visitors. We focus on relevant reach so the followers who join are genuinely interested."],
  ["Is channel promotion safe for my account?", "Yes, when it is done properly. We never ask for your password or verification code, and we only use promotion methods that respect WhatsApp rules. Never share your code with anyone."],
  ["How do I order a package?", "Tap any package button and a WhatsApp chat will open with the package name already written. Send your channel link, confirm the details with us, and we will guide you through payment and scheduling."],
  ["Which payment methods do you accept?", "Payment details are confirmed personally on WhatsApp before any work starts, so you always know exactly what you are paying for. Keep your payment screenshot until your promotion is complete."],
  ["Can you help set up a new channel?", "Yes. Our setup and branding help covers channel name, description, profile image guidance and your first posts, so your channel looks professional before promotion begins."],
  ["How long does promotion take?", "Most campaigns start within 24 hours of confirmation. Featured placement runs for the number of days in your package, and sponsored posts are scheduled at agreed times."],
  ["What content should I post during promotion?", "Post your best content while new visitors are arriving: clear headlines, short useful posts and a pinned-style welcome message. Our team can suggest a posting plan for your niche."],
];

type Page = "home" | "channels" | "about" | "privacy" | "terms" | "disclaimer";

const POLICY: Record<Exclude<Page, "home" | "channels">, { title: string; body: string[] }> = {
  about: {
    title: "About Royal Promotions",
    body: [
      "Royal Promotions helps WhatsApp Channel owners reach the right audience. We offer targeted channel promotion, featured placement, cross-promotion between similar channels, sponsored posts, channel setup and content strategy guidance.",
      "Our approach is honest and practical: build a channel worth following, promote it to relevant people, and keep followers with consistent quality content. We never ask for passwords or verification codes, and we never promise guaranteed follower numbers.",
      "To discuss your channel, tap any WhatsApp button on this site to message us. Promote • Grow • Connect.",
    ],
  },
  privacy: {
    title: "Privacy Policy",
    body: [
      "Royal Promotions collects only the information you choose to send us, such as your name, contact details, channel name and message when you submit an enquiry or chat with us on WhatsApp.",
      "We use this information only to reply to you, provide the promotion service you requested, and keep basic records of enquiries and orders. We do not sell your personal information.",
      "Our website may use a small cookie or local storage entry to remember choices such as dismissing the welcome popup or cookie notice. You can clear these at any time in your browser settings.",
      "For privacy questions, contact us through the WhatsApp buttons on this site.",
    ],
  },
  terms: {
    title: "Terms & Conditions",
    body: [
      "By ordering a Royal Promotions package you agree that promotion results vary by niche, content and audience response, and no exact follower number is guaranteed.",
      "You are responsible for your channel content and for following WhatsApp's terms. We may refuse promotion for content that is illegal, deceptive or harmful.",
      "Package details, price and schedule are confirmed on WhatsApp before payment. If we cannot deliver an agreed promotion, we will reschedule it or refund the undelivered part.",
      "Prices shown as Sample on this website are examples until replaced with final rates confirmed on WhatsApp.",
    ],
  },
  disclaimer: {
    title: "Disclaimer",
    body: [
      "Royal Promotions is an independent promotion service and is not affiliated with, endorsed by, or connected to WhatsApp or Meta.",
      "Sample packages, sample channels and sample prices on this website are shown as examples and may change. Final details are always confirmed personally on WhatsApp before any order.",
      "Growth figures and examples are illustrative. Your results depend on your channel, content and audience.",
    ],
  },
};

export default function App() {
  const isAdminPath = window.location.pathname.replace(/\/+$/, "") === "/royal-admin-panel";
  return isAdminPath ? <AdminApp /> : <SiteApp />;
}

function ChannelCard({ c }: { c: Channel }) {
  return (
    <article className="channel-card">
      <div className="channel-main">
        {c.dpUrl
          ? <img className="channel-avatar channel-dp" src={c.dpUrl} alt={`${c.name} channel DP`} width={64} height={64} loading="lazy" />
          : <span className="channel-avatar">{c.name.split(" ").map((w) => w[0]).slice(0, 2).join("")}</span>}
        <div className="channel-info">
          <h3>{c.name}</h3>
          <small>{c.category}</small>
          <span className="followers"><Users size={14} /> {c.followers} followers</span>
          {c.isSample && <span className="sample-badge">Sample</span>}
        </div>
      </div>
      <div className="channel-actions">
        {c.linkUrl ? (
          <a className="btn btn-outline btn-sm" href={c.linkUrl} target="_blank" rel="noreferrer" aria-label={`View ${c.name} WhatsApp channel`}>
            View Channel
          </a>
        ) : (
          <span className="btn btn-outline btn-sm btn-disabled" aria-disabled="true" title="Channel link coming soon">
            View Channel
          </span>
        )}
        <a className="btn btn-green btn-sm" href={wa(`Assalam o Alaikum Royal Promotions! I want to buy the "${c.name}" channel. Please share the price and details.`)} target="_blank" rel="noreferrer" aria-label={`Buy ${c.name} channel on WhatsApp`}>
          <WhatsAppIcon size={17} /> Buy Now
        </a>
      </div>
    </article>
  );
}

function SiteApp() {
  const [data, setData] = useState<SiteData | null>(null);
  const [page, setPage] = useState<Page>(() => (window.location.hash === "#/channels" ? "channels" : "home"));
  const [channelQuery, setChannelQuery] = useState("");
  const [channelCategory, setChannelCategory] = useState("All");
  const [article, setArticle] = useState<BlogPost | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [popupOpen, setPopupOpen] = useState(false);
  const [cookieOk, setCookieOk] = useState(() => localStorage.getItem("rp_cookie") === "1");
  const [wordIdx, setWordIdx] = useState(0);
  const [openFaq, setOpenFaq] = useState(0);
  const [scrolled, setScrolled] = useState(false);
  const [preloaded, setPreloaded] = useState(false);
  const [toast, setToast] = useState("");
  const [enquiry, setEnquiry] = useState({ name: "", contact: "", channelName: "", packageName: "", message: "" });

  const [carouselPaused, setCarouselPaused] = useState(false);
  const loadData = useCallback(() => {
    call<SiteData>("getSiteData").then(setData)
      .catch(() => setData((prev) => prev ?? { packages: [], channels: [], blogPosts: [], popup: {}, whatsappChannelLink: "", whatsappChannelDp: "" }));
  }, []);
  useEffect(() => {
    let alive = true;
    const load = () => call<SiteData>("getSiteData").then((d) => { if (alive) setData(d); })
      .catch(() => { if (alive) setData((prev) => prev ?? { packages: [], channels: [], blogPosts: [], popup: {}, whatsappChannelLink: "", whatsappChannelDp: "" }); });
    load();
    const onVisible = () => { if (document.visibilityState === "visible") load(); };
    window.addEventListener("focus", load);
    window.addEventListener("pageshow", load);
    document.addEventListener("visibilitychange", onVisible);
    const t = setTimeout(() => setPreloaded(true), 900);
    return () => { alive = false; clearTimeout(t); window.removeEventListener("focus", load); window.removeEventListener("pageshow", load); document.removeEventListener("visibilitychange", onVisible); };
  }, []);
  const resumeCarousel = () => setTimeout(() => setCarouselPaused(false), 900);

  useEffect(() => {
    if (!data?.popup?.enabled) return;
    if (sessionStorage.getItem("rp_popup_seen") === "1") return;
    const t = setTimeout(() => setPopupOpen(true), 1600);
    return () => clearTimeout(t);
  }, [data]);

  useEffect(() => {
    const onHash = () => {
      if (window.location.hash === "#/channels") {
        setPage("channels"); setArticle(null); setMenuOpen(false); loadData();
        window.scrollTo({ top: 0 });
      } else {
        setPage((prev) => (prev === "channels" ? "home" : prev));
      }
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [loadData]);

  useEffect(() => {
    const t = setInterval(() => setWordIdx((i) => (i + 1) % ROTATING.length), 2200);
    const onScroll = () => setScrolled(window.scrollY > 40);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { clearInterval(t); window.removeEventListener("scroll", onScroll); };
  }, []);

  const go = (hash: string) => {
    if (window.location.hash === "#/channels") history.replaceState(null, "", window.location.pathname + window.location.search);
    setPage("home"); setArticle(null); setMenuOpen(false);
    requestAnimationFrame(() => document.querySelector(hash)?.scrollIntoView({ behavior: "smooth" }));
  };
  const openPage = (p: Page) => {
    if (window.location.hash === "#/channels") history.replaceState(null, "", window.location.pathname + window.location.search);
    setPage(p); setArticle(null); setMenuOpen(false); window.scrollTo({ top: 0 });
  };
  const openChannels = () => {
    setPage("channels"); setArticle(null); setMenuOpen(false); setSearchOpen(false);
    if (window.location.hash !== "#/channels") window.location.hash = "/channels";
    loadData();
    window.scrollTo({ top: 0 });
  };

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || !data) return [];
    const out: Array<{ label: string; kind: string; action: () => void }> = [];
    data.packages.filter((p) => p.name.toLowerCase().includes(q)).forEach((p) =>
      out.push({ label: p.name, kind: "Package", action: () => { setSearchOpen(false); go("#packages"); } }));
    data.channels.filter((c) => (c.name + c.category).toLowerCase().includes(q)).forEach((c) =>
      out.push({ label: c.name, kind: "Channel", action: () => { setSearchOpen(false); openChannels(); } }));
    data.blogPosts.filter((b) => b.title.toLowerCase().includes(q)).forEach((b) =>
      out.push({ label: b.title, kind: "Blog", action: () => { setSearchOpen(false); setArticle(b); window.scrollTo({ top: 0 }); } }));
    return out.slice(0, 8);
  }, [query, data]);

  const submitEnquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await call("submitEnquiry", { ...enquiry });
      setEnquiry({ name: "", contact: "", channelName: "", packageName: "", message: "" });
      setToast("Thank you! Your enquiry has been received. For a faster reply, message us on WhatsApp.");
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Could not send your enquiry.");
    }
    setTimeout(() => setToast(""), 6000);
  };

  const packages = data?.packages ?? [];
  const channels = [...(data?.channels ?? [])].sort((a, b) => Number(a.isSample) - Number(b.isSample));
  const channelCategories = ["All", ...Array.from(new Set(channels.map((c) => c.category).filter(Boolean)))];
  const visibleChannels = channels.filter((c) =>
    (channelCategory === "All" || c.category === channelCategory) &&
    (c.name + " " + c.category).toLowerCase().includes(channelQuery.trim().toLowerCase()));
  const posts = data?.blogPosts ?? [];
  const channelLink = data?.whatsappChannelLink || "";
  const channelDp = data?.whatsappChannelDp || "";

  return (
    <div className="site">
      {!preloaded && (
        <div className="preloader" aria-hidden="true">
          <img src={LOGO} alt="" />
          <span>Royal Promotions</span>
        </div>
      )}

      <header className={`header ${scrolled ? "scrolled" : ""}`}>
        <button className="brand" onClick={() => go("#home")} aria-label="Royal Promotions home">
          <img src={LOGO} alt="Royal Promotions logo" />
          <span><strong>Royal Promotions</strong><small>Promote • Grow • Connect</small></span>
        </button>
        <nav className="nav" aria-label="Main">
          {NAV.map(([label, hash]) => (
            <button key={hash} onClick={() => (label === "Channels" ? openChannels() : go(hash))}>{label}</button>
          ))}
        </nav>
        <div className="header-actions">
          <button className="icon-btn" aria-label="Search" onClick={() => setSearchOpen(true)}><Search size={20} /></button>
          <a className="btn btn-green btn-sm header-cta" href={wa("Assalam o Alaikum Royal Promotions! I want to promote my WhatsApp Channel.")} target="_blank" rel="noreferrer">
            <WhatsAppIcon size={18} /> Chat Now
          </a>
          <button className="icon-btn menu-btn" aria-label="Open menu" onClick={() => setMenuOpen(true)}><Menu size={22} /></button>
        </div>
      </header>

      {menuOpen && (
        <div className="drawer-wrap" role="dialog" aria-label="Menu">
          <div className="overlay" onClick={() => setMenuOpen(false)} />
          <aside className="drawer">
            <div className="drawer-head">
              <img src={LOGO} alt="" /><strong>Royal Promotions</strong>
              <button className="icon-btn" aria-label="Close menu" onClick={() => setMenuOpen(false)}><X size={20} /></button>
            </div>
            {NAV.map(([label, hash]) => (
              <button key={hash} className="drawer-link" onClick={() => (label === "Channels" ? openChannels() : go(hash))}>{label}</button>
            ))}
            <button className="drawer-link" onClick={() => openPage("about")}>About Us</button>
            <a className="btn btn-green full" href={wa("Assalam o Alaikum Royal Promotions! I want to promote my WhatsApp Channel.")} target="_blank" rel="noreferrer">
              <WhatsAppIcon size={22} /> Chat on WhatsApp
            </a>
          </aside>
        </div>
      )}

      {searchOpen && (
        <div className="modal-wrap" role="dialog" aria-label="Search">
          <div className="overlay" onClick={() => setSearchOpen(false)} />
          <div className="modal search-modal">
            <button className="icon-btn modal-close" aria-label="Close search" onClick={() => setSearchOpen(false)}><X size={20} /></button>
            <h3>Search Royal Promotions</h3>
            <input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Packages, channels, blog..." />
            <div className="search-results">
              {searchResults.map((r, i) => (
                <button key={i} onClick={r.action}><span>{r.label}</span><small>{r.kind}</small></button>
              ))}
              {query && searchResults.length === 0 && <p className="muted">No results found.</p>}
            </div>
          </div>
        </div>
      )}

      {popupOpen && data?.popup && (
        <div className="modal-wrap" role="dialog" aria-label="Welcome">
          <div className="overlay" onClick={() => { setPopupOpen(false); sessionStorage.setItem("rp_popup_seen", "1"); }} />
          <div className="modal welcome-modal">
            <button className="icon-btn modal-close" aria-label="Close" onClick={() => { setPopupOpen(false); sessionStorage.setItem("rp_popup_seen", "1"); }}><X size={20} /></button>
            <img className="welcome-logo" src={LOGO} alt="Royal Promotions logo" />
            <h3>{data.popup.title || "Welcome to Royal Promotions"}</h3>
            <p>{data.popup.body}</p>
            <a className="btn btn-green full" href={wa("Assalam o Alaikum Royal Promotions! I want to promote my WhatsApp Channel.")} target="_blank" rel="noreferrer">
              <WhatsAppIcon size={19} /> {data.popup.buttonText || "Chat on WhatsApp"}
            </a>
          </div>
        </div>
      )}

      <main>
        {page === "channels" ? (
          <section className="section channels-page">
            <button className="btn btn-outline btn-sm" onClick={() => go("#home")}>← Back to Home</button>
            <Reveal>
              <p className="eyebrow"><span />All Channels<span /></p>
              <h1 className="page-title">WhatsApp Channels</h1>
              <p className="section-sub">Browse every channel available through Royal Promotions. Tap View Channel to open it, or Buy Now to message us on WhatsApp. Sample channels are marked clearly.</p>
              {channelLink && (
                <p className="join-channel-row">
                  <a className="btn btn-green btn-lg shine join-official-btn" href={channelLink} target="_blank" rel="noreferrer">
                    {channelDp
                      ? <img className="join-channel-dp" src={channelDp} alt="" width={30} height={30} />
                      : <WhatsAppIcon size={24} />}
                    Join Our Official WhatsApp Channel
                  </a>
                </p>
              )}
            </Reveal>
            <div className="channels-toolbar">
              <input
                type="search" value={channelQuery} onChange={(e) => setChannelQuery(e.target.value)}
                placeholder="Search channels..." aria-label="Search channels"
              />
              <select value={channelCategory} onChange={(e) => setChannelCategory(e.target.value)} aria-label="Filter by category">
                {channelCategories.map((cat) => <option key={cat} value={cat}>{cat === "All" ? "All Categories" : cat}</option>)}
              </select>
            </div>
            <p className="muted channels-count">{visibleChannels.length} channel{visibleChannels.length === 1 ? "" : "s"} found</p>
            {visibleChannels.length > 0 ? (
              <div className="channels-grid">
                {visibleChannels.map((c) => <ChannelCard c={c} key={c.id} />)}
              </div>
            ) : (
              <p className="muted center channels-empty">
                {data ? "No channels match your search yet." : "Loading channels..."}
              </p>
            )}
          </section>
        ) : page !== "home" ? (
          <section className="section page-section">
            <Reveal><p className="eyebrow"><span />Royal Promotions<span /></p>
            <h1 className="page-title">{POLICY[page].title}</h1></Reveal>
            <div className="policy-card">
              {POLICY[page].body.map((p, i) => <p key={i}>{p}</p>)}
            </div>
            <button className="btn btn-outline" onClick={() => go("#home")}>← Back to Home</button>
          </section>
        ) : article ? (
          <section className="section page-section">
            <button className="btn btn-outline btn-sm" onClick={() => setArticle(null)}>← All Articles</button>
            <article className="article-card">
              <span className="tag">{article.tag}{article.isSample ? " • Sample" : ""}</span>
              <h1>{article.title}</h1>
              <p className="muted">{new Date(article.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}</p>
              {article.body.split(/\n\n+/).map((p, i) => <p key={i}>{p}</p>)}
              <a className="btn btn-green" href={wa(`Assalam o Alaikum Royal Promotions! I read "${article.title}" and I want to promote my channel.`)} target="_blank" rel="noreferrer">
                <WhatsAppIcon size={19} /> Promote My Channel
              </a>
            </article>
          </section>
        ) : (
          <>
            <section className="hero" id="home">
              <div className="hero-copy">
                <Reveal>
                  <span className="pill-badge"><span className="dot" /> WhatsApp Channel Promotion Experts</span>
                  <h1>
                    We Help Your Channel{" "}
                    <span className="rotating" key={wordIdx}>{ROTATING[wordIdx]}</span>{" "}
                    Like Royalty
                  </h1>
                  <p className="lead">
                    Targeted promotion, featured placement and honest guidance to grow your
                    WhatsApp Channel followers — without fake promises.
                  </p>
                  <div className="hero-ctas">
                    <a className="btn btn-green btn-lg shine" href={wa("Assalam o Alaikum Royal Promotions! I want to promote my WhatsApp Channel.")} target="_blank" rel="noreferrer">
                      <WhatsAppIcon size={21} /> Start on WhatsApp
                    </a>
                    <button className="btn btn-outline btn-lg" onClick={() => go("#packages")}>
                      View Packages <ArrowRight size={18} />
                    </button>
                  </div>
                  <div className="trust-row">
                    <span className="avatars" aria-hidden="true">
                      {["AK", "SM", "HR", "FA", "ZB"].map((a) => <i key={a}>{a}</i>)}
                    </span>
                    <span>
                      <span className="stars" aria-label="Rated 4.9 out of 5">
                        {[1, 2, 3, 4, 5].map((s) => <Star key={s} size={15} fill="currentColor" />)}
                      </span>
                      <small>Trusted by channel owners across Pakistan</small>
                    </span>
                  </div>
                </Reveal>
              </div>
              <Reveal delay={150} className="hero-visual-wrap">
                <div className="hero-visual">
                  <div className="blob" aria-hidden="true" />
                  <div className="phone" aria-hidden="true">
                    <div className="phone-head">
                      <img src={LOGO} alt="" />
                      <span><strong>Royal Promotions</strong><small>Channel growth dashboard</small></span>
                      <BadgeCheck size={18} className="verified" />
                    </div>
                    <div className="phone-stat">
                      <small>Total followers</small>
                      <strong>128,450</strong>
                      <span className="up"><TrendingUp size={14} /> +12.4% this month</span>
                    </div>
                    <div className="bars" aria-hidden="true">
                      {[35, 48, 42, 60, 55, 74, 68, 88, 95].map((h, i) => (
                        <i key={i} style={{ height: `${h}%`, animationDelay: `${i * 120}ms` }} />
                      ))}
                    </div>
                    <div className="phone-row"><span>Featured placement</span><b className="live">LIVE</b></div>
                    <div className="phone-row"><span>New followers today</span><b>+1,240</b></div>
                  </div>
                  <span className="chip chip-a"><TrendingUp size={15} /> +3,200 followers</span>
                  <span className="chip chip-b"><Crown size={15} /> Featured Channel</span>
                  <span className="chip chip-c"><ShieldCheck size={15} /> Safe Promotion</span>
                </div>
              </Reveal>
            </section>

            <section className="section" id="services">
              <Reveal>
                <p className="eyebrow"><span />Our Services<span /></p>
                <h2>Everything Your Channel Needs to Grow</h2>
                <p className="section-sub">Professional WhatsApp Channel marketing services, explained clearly and delivered honestly.</p>
              </Reveal>
              <div className="grid-3">
                {SERVICES.map((s, i) => (
                  <Reveal key={s.title} delay={i * 80}>
                    <article className="card service-card">
                      <span className={`icon-square tint-${s.tint}`}><s.icon size={24} /></span>
                      <h3>{s.title}</h3>
                      <p>{s.text}</p>
                      <a href={wa(`Assalam o Alaikum Royal Promotions! I am interested in your ${s.title} service.`)} target="_blank" rel="noreferrer">
                        Learn more <ArrowRight size={15} />
                      </a>
                    </article>
                  </Reveal>
                ))}
              </div>
            </section>

            <section className="section alt" id="process">
              <Reveal>
                <p className="eyebrow"><span />How It Works<span /></p>
                <h2>Promotion in Four Simple Steps</h2>
              </Reveal>
              <div className="steps">
                {[
                  [MessageCircle, "Message Us", "Chat on WhatsApp and share your channel link and goal."],
                  [Package, "Choose a Package", "Pick the package that fits your channel and budget."],
                  [Zap, "We Promote", "Your channel is featured and promoted to a relevant audience."],
                  [TrendingUp, "Watch It Grow", "New followers discover your channel while you keep posting."],
                ].map(([Icon, title, text], i) => {
                  const I = Icon as typeof MessageCircle;
                  return (
                    <Reveal key={title as string} delay={i * 100}>
                      <div className="step">
                        <span className="step-circle"><I size={26} /></span>
                        <small>Step 0{i + 1}</small>
                        <h3>{title as string}</h3>
                        <p>{text as string}</p>
                      </div>
                    </Reveal>
                  );
                })}
              </div>
            </section>

            <section className="section split">
              <Reveal>
                <p className="eyebrow left"><span />Why Choose Us</p>
                <h2 className="left">Honest Promotion, Royal Treatment</h2>
                <p className="lead-sm">
                  We treat every channel like our own. Clear packages, relevant audiences and
                  guidance that keeps your new followers engaged long after the campaign ends.
                </p>
                <div className="check-grid">
                  {[
                    ["Relevant Audience", "Promotion matched to your channel niche."],
                    ["No Fake Promises", "Honest expectations, never guaranteed numbers."],
                    ["Safe & Secure", "We never ask for passwords or codes."],
                    ["Fast Support", "Friendly WhatsApp support, seven days a week."],
                  ].map(([t, d]) => (
                    <div key={t} className="check-item">
                      <span className="tick"><Check size={15} /></span>
                      <span><strong>{t}</strong><small>{d}</small></span>
                    </div>
                  ))}
                </div>
              </Reveal>
              <Reveal delay={150}>
                <div className="why-visual">
                  <img src={LOGO} alt="Royal Promotions crown and megaphone logo" />
                  <span className="floating-badge"><Crown size={17} /> Promote • Grow • Connect</span>
                </div>
              </Reveal>
            </section>

            <section className="stats-band" aria-label="Our results">
              {[
                [Megaphone, 850, "+", "Channels Promoted"],
                [Users, 2500000, "+", "Followers Reached"],
                [BadgeCheck, 1200, "+", "Happy Clients"],
                [Star, 98, "%", "Client Satisfaction"],
              ].map(([Icon, num, suffix, label]) => {
                const I = Icon as typeof Megaphone;
                return (
                  <div key={label as string} className="stat">
                    <I size={22} />
                    <strong><Counter to={num as number} suffix={suffix as string} /></strong>
                    <span>{label as string}</span>
                  </div>
                );
              })}
            </section>

            <section className="section" id="channels">
              <Reveal>
                <p className="eyebrow"><span />Featured Channels<span /></p>
                <h2>Channels Growing With Royal Promotions</h2>
                <p className="section-sub">A showcase of channel styles we promote. Sample channels are marked clearly.</p>
                {channelLink && (
                  <p className="join-channel-row">
                    <a className="btn btn-green btn-lg shine join-official-btn" href={channelLink} target="_blank" rel="noreferrer">
                      {channelDp
                        ? <img className="join-channel-dp" src={channelDp} alt="" width={30} height={30} />
                        : <WhatsAppIcon size={24} />}
                      Join Our Official WhatsApp Channel
                    </a>
                  </p>
                )}
              </Reveal>
              <div className={`carousel ${carouselPaused ? "is-paused" : ""}`} aria-label="Featured channels"
                onPointerDown={() => setCarouselPaused(true)} onPointerUp={resumeCarousel}
                onPointerCancel={resumeCarousel} onPointerLeave={resumeCarousel}
                onTouchEnd={resumeCarousel} onFocus={() => setCarouselPaused(true)} onBlur={resumeCarousel}>
                <div className="carousel-track" style={{ animationDuration: `${Math.max(24, Math.ceil(6 / Math.max(1, channels.length)) * channels.length * 6)}s` }}>
                  {(() => { const half = Array.from({ length: Math.max(1, Math.ceil(6 / Math.max(1, channels.length))) }, () => channels).flat(); return [...half, ...half]; })().map((c, i) => (
                    <ChannelCard c={c} key={`${c.id}-${i}`} />
                  ))}
                </div>
              </div>
              <p className="view-all-row">
                <button className="btn btn-green btn-lg shine" onClick={openChannels}>
                  View All Channels <ArrowRight size={18} />
                </button>
              </p>
            </section>

            <section className="section alt" id="packages">
              <Reveal>
                <p className="eyebrow"><span />Pricing Packages<span /></p>
                <h2>Choose Your Growth Package</h2>
                <p className="section-sub">Simple one-time packages. Sample prices are marked — final rates are confirmed on WhatsApp.</p>
              </Reveal>
              <div className="pricing">
                {packages.map((p, i) => (
                  <Reveal key={p.id} delay={i * 100}>
                    <article className={`price-card ${p.featured ? "featured" : ""}`}>
                      {p.featured && <span className="popular-badge"><Crown size={14} /> Most Popular</span>}
                      <h3>{p.name}</h3>
                      <p className="price-tagline">{p.tagline}</p>
                      <p className="price">{money(p.pricePkr)}<small> / {p.period || "one-time"}</small></p>
                      {p.isSample && <span className="sample-badge">Sample Price</span>}
                      <ul>
                        {p.features.map((f) => (
                          <li key={f}><span className="tick"><Check size={13} /></span>{f}</li>
                        ))}
                      </ul>
                      <a
                        className={`btn full ${p.featured ? "btn-white" : "btn-green"}`}
                        href={wa(`Assalam o Alaikum Royal Promotions! I want the "${p.name}" package (${money(p.pricePkr)}). My channel link is: `)}
                        target="_blank" rel="noreferrer"
                      >
                        <WhatsAppIcon size={18} /> Order on WhatsApp
                      </a>
                    </article>
                  </Reveal>
                ))}
              </div>
            </section>

            <section className="section" id="faq">
              <Reveal>
                <p className="eyebrow"><span />FAQ<span /></p>
                <h2>Frequently Asked Questions</h2>
              </Reveal>
              <div className="faq-grid">
                {FAQS.map(([q, a], i) => (
                  <div key={q} className={`faq-item ${openFaq === i ? "open" : ""}`}>
                    <button onClick={() => setOpenFaq(openFaq === i ? -1 : i)} aria-expanded={openFaq === i}>
                      <span className="faq-num">{String(i + 1).padStart(2, "0")}</span>
                      <span className="faq-q">{q}</span>
                      <ChevronDown size={19} className="faq-chevron" />
                    </button>
                    <div className="faq-a"><p>{a}</p></div>
                  </div>
                ))}
              </div>
            </section>

            <section className="section alt" id="blog">
              <Reveal>
                <p className="eyebrow"><span />Our Blog<span /></p>
                <h2>Channel Growth Guides</h2>
                <p className="section-sub">Practical, honest advice for WhatsApp Channel owners.</p>
              </Reveal>
              <div className="grid-3">
                {posts.map((b, i) => (
                  <Reveal key={b.id} delay={i * 80}>
                    <article className="card blog-card">
                      <span className="blog-thumb"><BookOpen size={30} /></span>
                      <span className="tag">{b.tag}{b.isSample ? " • Sample" : ""}</span>
                      <h3>{b.title}</h3>
                      <p>{b.excerpt}</p>
                      <button className="text-link" onClick={() => { setArticle(b); window.scrollTo({ top: 0 }); }}>
                        Read article <ArrowRight size={15} />
                      </button>
                    </article>
                  </Reveal>
                ))}
              </div>
            </section>

            <section className="section split" id="contact">
              <Reveal>
                <p className="eyebrow left"><span />Get In Touch</p>
                <h2 className="left">Tell Us About Your Channel</h2>
                <p className="lead-sm">
                  Send an enquiry here, or chat directly on WhatsApp for
                  the fastest reply.
                </p>
                <a className="btn btn-green btn-lg shine" href={wa("Assalam o Alaikum Royal Promotions! I want to promote my WhatsApp Channel.")} target="_blank" rel="noreferrer">
                  <WhatsAppIcon size={24} /> Chat on WhatsApp
                </a>
              </Reveal>
              <Reveal delay={120}>
                <form className="enquiry-form" onSubmit={submitEnquiry}>
                  <label>Your name<input required value={enquiry.name} onChange={(e) => setEnquiry({ ...enquiry, name: e.target.value })} placeholder="e.g. Ahmed Khan" /></label>
                  <label>WhatsApp number or email<input value={enquiry.contact} onChange={(e) => setEnquiry({ ...enquiry, contact: e.target.value })} placeholder="e.g. 03xx-xxxxxxx" /></label>
                  <label>Channel name<input value={enquiry.channelName} onChange={(e) => setEnquiry({ ...enquiry, channelName: e.target.value })} placeholder="Your channel name" /></label>
                  <label>Package
                    <select value={enquiry.packageName} onChange={(e) => setEnquiry({ ...enquiry, packageName: e.target.value })}>
                      <option value="">Not sure yet</option>
                      {packages.map((p) => <option key={p.id} value={p.name}>{p.name}</option>)}
                    </select>
                  </label>
                  <label>Message<textarea required rows={4} value={enquiry.message} onChange={(e) => setEnquiry({ ...enquiry, message: e.target.value })} placeholder="Tell us about your channel and your goal..." /></label>
                  <button className="btn btn-green full" type="submit"><Send size={17} /> Send Enquiry</button>
                </form>
              </Reveal>
            </section>

            <section className="cta-band">
              <Reveal>
                <Crown size={36} className="cta-crown" />
                <h2>Ready to Grow Like Royalty?</h2>
                <p>Message Royal Promotions on WhatsApp today and give your channel the audience it deserves.</p>
                <a className="btn btn-white btn-lg shine" href={wa("Assalam o Alaikum Royal Promotions! I am ready to grow my WhatsApp Channel.")} target="_blank" rel="noreferrer">
                  <WhatsAppIcon size={20} /> Chat on WhatsApp
                </a>
              </Reveal>
            </section>
          </>
        )}
      </main>

      <footer className="footer">
        <div className="footer-grid">
          <div>
            <div className="footer-brand"><img src={LOGO} alt="" /><strong>Royal Promotions</strong></div>
            <p>Promote • Grow • Connect. Honest WhatsApp Channel promotion and marketing guidance for channel owners in Pakistan and beyond.</p>
            <div className="socials">
              {[Facebook, Instagram, Twitter, Youtube].map((Icon, i) => (
                <a key={i} href={wa("Assalam o Alaikum Royal Promotions!")} target="_blank" rel="noreferrer" aria-label="Social link"><Icon size={17} /></a>
              ))}
              <a href={wa("Assalam o Alaikum Royal Promotions!")} target="_blank" rel="noreferrer" aria-label="WhatsApp"><WhatsAppIcon size={17} /></a>
            </div>
          </div>
          <div>
            <h4>Quick Links</h4>
            <button onClick={() => go("#services")}>Services</button>
            <button onClick={() => go("#packages")}>Packages</button>
            <button onClick={openChannels}>All Channels</button>
            <button onClick={() => go("#blog")}>Blog</button>
            <button onClick={() => go("#faq")}>FAQ</button>
          </div>
          <div>
            <h4>Company</h4>
            <button onClick={() => openPage("about")}>About Us</button>
            <button onClick={() => openPage("privacy")}>Privacy Policy</button>
            <button onClick={() => openPage("terms")}>Terms &amp; Conditions</button>
            <button onClick={() => openPage("disclaimer")}>Disclaimer</button>
          </div>
          <div>
            <h4>Get in Touch</h4>
            <p>WhatsApp us any day of the week:</p>
            <a className="footer-wa" href={wa("Assalam o Alaikum Royal Promotions! I want to promote my WhatsApp Channel.")} target="_blank" rel="noreferrer">
              <WhatsAppIcon size={22} /> Chat on WhatsApp
            </a>
            {channelLink && (
              <a className="footer-wa join-official-btn" href={channelLink} target="_blank" rel="noreferrer">
                {channelDp
                  ? <img className="join-channel-dp" src={channelDp} alt="" width={26} height={26} />
                  : <WhatsAppIcon size={22} />}
                Join Our Official WhatsApp Channel
              </a>
            )}
          </div>
        </div>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} Royal Promotions. All rights reserved.</span>
          <span>Not affiliated with WhatsApp or Meta.</span>
        </div>
      </footer>

      {!cookieOk && (
        <div className="cookie-banner" role="dialog" aria-label="Cookie notice">
          <p>We use a small cookie to remember your choices on this site.</p>
          <button className="btn btn-green btn-sm" onClick={() => { localStorage.setItem("rp_cookie", "1"); setCookieOk(true); }}>Accept</button>
        </div>
      )}

      {toast && <div className="toast" role="status">{toast}</div>}

      <div className="floating-actions">
        {scrolled && (
          <button className="back-top" aria-label="Back to top" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}>
            <ArrowUp size={20} />
          </button>
        )}
        <a
          className="wa-float"
          href={wa("Assalam o Alaikum Royal Promotions! I want to promote my WhatsApp Channel.")}
          target="_blank" rel="noreferrer" aria-label="Chat on WhatsApp"
        >
          <img src={WHATSAPP_ICON} alt="" width={52} height={52} />
        </a>
      </div>
    </div>
  );
}

// ---------------- Admin (separate path only: /royal-admin-panel) ----------------
function AdminApp() {
  const [token, setToken] = useState(() => localStorage.getItem("rp_admin_token") || "");
  const [status, setStatus] = useState<{ isAdmin: boolean; hasAdmin: boolean; hasAccessCode: boolean; email: string } | null>(null);
  const [data, setData] = useState<AdminData | null>(null);
  const [tab, setTab] = useState("overview");
  const [authTab, setAuthTab] = useState<"signin" | "code" | "setup" | "forgot">("signin");
  const [form, setForm] = useState({ name: "", email: "", password: "", code: "" });
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const refreshStatus = useCallback(async (t: string) => {
    const s = await call<typeof status>("adminStatus", { token: t });
    setStatus(s);
    if (s?.isAdmin) setData(await call<AdminData>("adminData", { token: t }));
    else setData(null);
    return s;
  }, []);

  useEffect(() => { refreshStatus(token).catch(() => setStatus({ isAdmin: false, hasAdmin: false, hasAccessCode: false, email: "" })); }, [token, refreshStatus]);

  const saveToken = (t: string) => { localStorage.setItem("rp_admin_token", t); setToken(t); };
  const flash = (msg: string) => { setNotice(msg); setTimeout(() => setNotice(""), 5000); };

  const doAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      if (authTab === "signin") {
        const r = await call<{ token: string }>("adminLogin", { email: form.email, password: form.password });
        saveToken(r.token);
      } else if (authTab === "code") {
        const r = await call<{ token: string }>("adminUnlock", { code: form.code });
        saveToken(r.token);
      } else if (authTab === "setup") {
        const r = await call<{ token: string }>("claimAdmin", form);
        saveToken(r.token);
        flash("Admin access activated. Welcome!");
      } else {
        await call("resetOwnerPassword", form);
        flash("Password reset. Now sign in with your new password.");
        setAuthTab("signin");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    }
  };

  const lock = async () => {
    try { await call("adminLock", { token }); } catch {}
    localStorage.removeItem("rp_admin_token");
    setToken(""); setData(null);
  };

  if (!status) return <div className="admin-shell"><p className="muted center">Loading admin panel...</p></div>;

  if (!status.isAdmin) {
    return (
      <div className="admin-shell">
        <div className="admin-auth card">
          <img src={LOGO} alt="Royal Promotions logo" className="admin-logo" />
          <h1>Royal Promotions</h1>
          <p className="muted">Owner Admin Panel</p>
          <div className="auth-tabs" role="tablist">
            {(["signin", "code", "setup", "forgot"] as const).map((t) => (
              <button key={t} className={authTab === t ? "active" : ""} onClick={() => { setAuthTab(t); setError(""); }}>
                {t === "signin" ? "Sign In" : t === "code" ? "Access Code" : t === "setup" ? "First Setup" : "Forgot Password"}
              </button>
            ))}
          </div>
          <form onSubmit={doAuth} className="admin-form">
            {authTab === "setup" && (
              <label>Your name<input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Owner" /></label>
            )}
            {authTab !== "code" && (
              <label>Owner email<input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="you@example.com" /></label>
            )}
            {authTab !== "code" && (
              <label>{authTab === "forgot" ? "New password" : "Password"}
                <input type="password" required minLength={6} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="••••••••" />
              </label>
            )}
            {authTab !== "signin" && (
              <label>{authTab === "code" ? "Access code" : authTab === "setup" ? "Owner setup code (from server logs)" : "Recovery code (from server logs)"}
                <input required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="Enter code" />
              </label>
            )}
            {error && <p className="form-error">{error}</p>}
            {notice && <p className="form-ok">{notice}</p>}
            <button className="btn btn-green full" type="submit">
              <Lock size={16} /> {authTab === "signin" ? "Sign In" : authTab === "code" ? "Unlock Panel" : authTab === "setup" ? "Activate Admin" : "Reset Password"}
            </button>
          </form>
          <p className="muted small center">
            {status.hasAdmin
              ? "Sign in with the owner email and password set in your hosting environment."
              : "No admin exists yet. Set OWNER_EMAIL and OWNER_PASSWORD in your hosting environment, or use First Setup with the code from the server logs."}
          </p>
          <a className="text-link center" href="/">← Back to website</a>
        </div>
      </div>
    );
  }

  const tabs = [
    ["overview", "Overview"], ["enquiries", `Enquiries (${data?.enquiries.filter((e) => e.status === "new").length ?? 0})`],
    ["packages", "Packages"], ["channels", "Channels"], ["blog", "Blog"], ["popup", "Popup"], ["activity", "Login Activity"], ["settings", "Settings"],
  ] as const;

  return (
    <div className="admin-shell wide">
      <header className="admin-head">
        <span className="admin-brand"><img src={LOGO} alt="" /><span><strong>Royal Promotions</strong><small>Admin Panel • {status.email}</small></span></span>
        <span className="admin-head-actions">
          <a className="btn btn-outline btn-sm" href="/">View Site</a>
          <button className="btn btn-dark btn-sm" onClick={lock}><Lock size={15} /> Lock Panel</button>
        </span>
      </header>
      <nav className="admin-tabs" aria-label="Admin sections">
        {tabs.map(([key, label]) => (
          <button key={key} className={tab === key ? "active" : ""} onClick={() => setTab(key)}>{label}</button>
        ))}
      </nav>
      {notice && <p className="form-ok">{notice}</p>}
      {!data ? <p className="muted">Loading...</p> : (
        <AdminPanels tab={tab} data={data} token={token} reload={() => refreshStatus(token)} flash={flash} />
      )}
    </div>
  );
}

function AdminPanels({ tab, data, token, reload, flash }: {
  tab: string; data: AdminData; token: string; reload: () => Promise<unknown>; flash: (m: string) => void;
}) {
  const [pkg, setPkg] = useState<Partial<Pkg> & { featuresText?: string }>({});
  const [chan, setChan] = useState<Partial<Channel>>({});
  const [post, setPost] = useState<Partial<BlogPost>>({});
  const [popup, setPopup] = useState(data.popup || {});
  const [channelLink, setChannelLink] = useState(data.whatsappChannelLink || "");
  const [channelDp, setChannelDp] = useState(data.whatsappChannelDp || "");
  const [previewMsg, setPreviewMsg] = useState("");
  const [fetchingPreview, setFetchingPreview] = useState(false);
  const [accessCode, setAccessCode] = useState("");
  const [accessCodeConfirm, setAccessCodeConfirm] = useState("");
  const [showAccessCode, setShowAccessCode] = useState(false);
  const [accessMsg, setAccessMsg] = useState("");
  const [accessErr, setAccessErr] = useState("");
  const [previewErr, setPreviewErr] = useState(false);
  const [pw, setPw] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });
  const [error, setError] = useState("");

  useEffect(() => { setPopup(data.popup || {}); }, [data.popup]);
  useEffect(() => { setChannelLink(data.whatsappChannelLink || ""); }, [data.whatsappChannelLink]);
  useEffect(() => { setChannelDp(data.whatsappChannelDp || ""); }, [data.whatsappChannelDp]);

  const act = async (action: string, args: Record<string, unknown>, msg: string) => {
    setError("");
    try {
      await call(action, { token, ...args });
      await reload();
      flash(msg);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      return false;
    }
  };

  // Paste a WhatsApp Channel link -> auto-fetch its DP + name (editable).
  const fetchPreview = async (link: string, apply: (p: ChannelPreview) => void) => {
    const trimmed = link.trim();
    if (!trimmed) { setPreviewMsg(""); setPreviewErr(false); return; }
    if (!/^https:\/\/(www\.)?whatsapp\.com\/channel\/[A-Za-z0-9_-]+\/?$/.test(trimmed)) {
      setPreviewErr(true);
      setPreviewMsg("That does not look like a WhatsApp Channel link. Paste a link like https://whatsapp.com/channel/0029Vb... and the DP + name will be fetched automatically.");
      return;
    }
    setPreviewErr(false);
    setFetchingPreview(true);
    setPreviewMsg("Fetching channel DP and name from WhatsApp...");
    try {
      const preview = await call<ChannelPreview>("adminFetchChannelPreview", { token, link: trimmed });
      apply(preview);
      setPreviewMsg(preview.dpUrl
        ? `DP fetched${preview.name ? ` for “${preview.name}”` : ""} — check it below, then save.`
        : "Channel name fetched, but no DP was returned — you can still save.");
    } catch (err) {
      setPreviewErr(true);
      setPreviewMsg(err instanceof Error ? err.message : "Could not fetch the DP automatically. You can still save the link.");
    } finally {
      setFetchingPreview(false);
    }
  };

  if (tab === "overview") {
    const logins = data.loginActivity || [];
    return (
      <>
      <div className="admin-grid">
        {[
          [Package, data.packages.length, "Packages"],
          [Megaphone, data.channels.length, "Featured Channels"],
          [BookOpen, data.blogPosts.length, "Blog Posts"],
          [MessageCircle, data.enquiries.length, "Enquiries"],
          [Zap, data.enquiries.filter((e) => e.status === "new").length, "New Enquiries"],
          [LayoutDashboard, data.popup?.enabled ? "On" : "Off", "Welcome Popup"],
          [ShieldCheck, logins.filter((l) => l.result === "success").length, "Successful Logins"],
          [Lock, logins.filter((l) => l.result === "failed").length, "Failed Login Attempts"],
        ].map(([Icon, num, label]) => {
          const I = Icon as typeof Package;
          return (
            <div key={label as string} className="card admin-stat">
              <I size={24} /><strong>{num as ReactNode}</strong><span>{label as string}</span>
            </div>
          );
        })}
        <p className="muted admin-note">
          Sample packages, channels and blog posts are marked Sample on the website. Edit them here with your
          real rates and channels, and untick “Sample” when they are final.
        </p>
      </div>
      <section className="card admin-section">
        <h3>Recent Login Activity</h3>
        {logins.length === 0 ? <p className="muted">No login attempts recorded yet.</p> : (
          <div className="admin-list compact">
            {logins.slice(0, 5).map((l) => (
              <article key={l.id} className="activity-row">
                <span className={`status ${l.result === "success" ? "status-done" : "status-failed"}`}>{l.result}</span>
                <span className="activity-main"><strong>{l.email || "Access code"}</strong>
                  <small>{fmtDateTime(l.createdAt)} • {l.method.replace("_", " ")}{l.ip ? ` • ${l.ip}` : ""}</small></span>
              </article>
            ))}
          </div>
        )}
      </section>
      </>
    );
  }

  if (tab === "activity") {
    const logins = data.loginActivity || [];
    const contacts = new Map<string, { label: string; detail: string; when: number }>();
    (data.users || []).forEach((u) => contacts.set(u.email.toLowerCase(), {
      label: u.email, detail: `${u.name}${u.isAdmin ? " • Admin account" : " • User account"}`, when: u.createdAt,
    }));
    data.enquiries.forEach((e) => {
      const c = (e.contact || "").trim();
      if (c && !contacts.has(c.toLowerCase())) contacts.set(c.toLowerCase(), {
        label: c, detail: `${e.name} • Enquiry${e.packageName ? ` • ${e.packageName}` : ""}`, when: e.createdAt,
      });
    });
    return (
      <div className="admin-stack">
        {error && <p className="form-error">{error}</p>}
        <section className="card admin-section">
          <h3>Login Activity</h3>
          <p className="muted">Every admin login attempt is recorded here, newest first — successful and failed.</p>
          {logins.length === 0 ? <p className="muted">No login attempts recorded yet.</p> : (
            <div className="admin-list compact">
              {logins.map((l) => (
                <article key={l.id} className="activity-row">
                  <span className={`status ${l.result === "success" ? "status-done" : "status-failed"}`}>{l.result}</span>
                  <span className="activity-main">
                    <strong>{l.email || "Access code"}</strong>
                    <small>{fmtDateTime(l.createdAt)} • {l.method.replace("_", " ")}{l.ip ? ` • IP ${l.ip}` : ""}</small>
                    {l.userAgent && <small>Device: {deviceSummary(l.userAgent)}</small>}
                  </span>
                </article>
              ))}
            </div>
          )}
        </section>
        <section className="card admin-section">
          <h3>Saved Emails & Contacts</h3>
          <p className="muted">Admin/user accounts and contacts saved from enquiries.</p>
          {contacts.size === 0 ? <p className="muted">No saved contacts yet.</p> : (
            <div className="admin-list compact">
              {[...contacts.values()].sort((a, b) => b.when - a.when).map((c) => (
                <article key={c.label} className="activity-row">
                  <span className="activity-main">
                    {/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.label)
                      ? <a className="text-link" href={`mailto:${c.label}`}>{c.label}</a>
                      : <strong>{c.label}</strong>}
                    <small>{c.detail} • {fmtDate(c.when)}</small>
                  </span>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    );
  }

  if (tab === "enquiries") {
    return (
      <div className="admin-list">
        {error && <p className="form-error">{error}</p>}
        {data.enquiries.length === 0 && <p className="muted">No enquiries yet.</p>}
        {data.enquiries.map((e) => (
          <article key={e.id} className="card admin-item">
            <div>
              <strong>{e.name}</strong> <span className={`status status-${e.status}`}>{e.status}</span>
              <small>{fmtDateTime(e.createdAt)} {e.contact && `• ${e.contact}`} {e.channelName && `• Channel: ${e.channelName}`} {e.packageName && `• ${e.packageName}`}</small>
              <p>{e.message}</p>
            </div>
            <div className="admin-item-actions">
              <button className="btn btn-outline btn-sm" onClick={() => act("adminSetEnquiryStatus", { id: e.id, status: "read" }, "Marked as read.")}>Read</button>
              <button className="btn btn-outline btn-sm" onClick={() => act("adminSetEnquiryStatus", { id: e.id, status: "done" }, "Marked as done.")}>Done</button>
              <button className="btn btn-danger btn-sm" aria-label="Delete enquiry" onClick={() => act("adminDeleteEnquiry", { id: e.id }, "Enquiry deleted.")}><Trash2 size={15} /></button>
            </div>
          </article>
        ))}
      </div>
    );
  }

  if (tab === "packages") {
    return (
      <div className="admin-two">
        <form className="card admin-form" onSubmit={(e) => {
          e.preventDefault();
          act("adminSavePackage", {
            ...pkg,
            features: (pkg.featuresText ?? (pkg.features || []).join("\n")).split("\n").map((s) => s.trim()).filter(Boolean),
          }, "Package saved.").then(() => setPkg({}));
        }}>
          <h3>{pkg.id ? "Edit Package" : "Add Package"}</h3>
          {error && <p className="form-error">{error}</p>}
          <label>Name<input required value={pkg.name || ""} onChange={(e) => setPkg({ ...pkg, name: e.target.value })} /></label>
          <label>Tagline<input value={pkg.tagline || ""} onChange={(e) => setPkg({ ...pkg, tagline: e.target.value })} /></label>
          <label>Price (PKR)<input type="number" min={0} value={pkg.pricePkr ?? ""} onChange={(e) => setPkg({ ...pkg, pricePkr: Number(e.target.value) })} /></label>
          <label>Period<input value={pkg.period || ""} onChange={(e) => setPkg({ ...pkg, period: e.target.value })} placeholder="one-time" /></label>
          <label>Features (one per line)
            <textarea rows={5} value={pkg.featuresText ?? (pkg.features || []).join("\n")}
              onChange={(e) => setPkg({ ...pkg, featuresText: e.target.value })} />
          </label>
          <label className="check-label"><input type="checkbox" checked={!!pkg.featured} onChange={(e) => setPkg({ ...pkg, featured: e.target.checked })} /> Most Popular (featured)</label>
          <label className="check-label"><input type="checkbox" checked={!!pkg.isSample} onChange={(e) => setPkg({ ...pkg, isSample: e.target.checked })} /> Mark as Sample</label>
          <button className="btn btn-green full" type="submit"><Plus size={16} /> Save Package</button>
          {pkg.id && <button className="btn btn-outline full" type="button" onClick={() => setPkg({})}>Cancel edit</button>}
        </form>
        <div className="admin-list">
          {data.packages.map((p) => (
            <article key={p.id} className="card admin-item">
              <div><strong>{p.name}</strong>{p.featured && <span className="sample-badge gold">Most Popular</span>}{p.isSample && <span className="sample-badge">Sample</span>}
                <small>{money(p.pricePkr)} / {p.period} — {p.tagline}</small></div>
              <div className="admin-item-actions">
                <button className="btn btn-outline btn-sm" onClick={() => setPkg({ ...p, featuresText: p.features.join("\n") })}><Pencil size={15} /> Edit</button>
                <button className="btn btn-danger btn-sm" aria-label="Delete package" onClick={() => act("adminDeletePackage", { id: p.id }, "Package deleted.")}><Trash2 size={15} /></button>
              </div>
            </article>
          ))}
        </div>
      </div>
    );
  }

  if (tab === "channels") {
    return (
      <div className="admin-two">
        <form className="card admin-form" onSubmit={(e) => {
          e.preventDefault();
          act("adminSaveChannel", { ...chan }, "Channel saved.").then(() => setChan({}));
        }}>
          <h3>{chan.id ? "Edit Channel" : "Add Featured Channel"}</h3>
          {error && <p className="form-error">{error}</p>}
          <label>WhatsApp Channel Link
            <input type="url" inputMode="url" value={chan.linkUrl || ""}
              onChange={(e) => setChan({ ...chan, linkUrl: e.target.value })}
              onPaste={(e) => {
                const pasted = e.clipboardData.getData("text");
                setTimeout(() => fetchPreview(pasted, (p) => setChan((prev) => ({
                  ...prev, linkUrl: p.link, dpUrl: p.dpUrl || prev.dpUrl,
                  name: p.name || prev.name,
                }))), 0);
              }}
              onBlur={(e) => fetchPreview(e.target.value, (p) => setChan((prev) => ({
                ...prev, linkUrl: p.link, dpUrl: p.dpUrl || prev.dpUrl,
                name: prev.name || p.name,
              })))}
              placeholder="Paste https://whatsapp.com/channel/0029Vb..." />
            <small className="muted">
              Paste the link and the channel DP + name will be fetched automatically. Visitors will see the
              round DP and a “View Channel” button on this channel's card. Leave empty if there is no link yet.
            </small>
          </label>
          {(fetchingPreview || previewMsg) && <p className={previewErr ? "form-error" : "form-ok"} role="status">{fetchingPreview ? "⏳ " : ""}{previewMsg}</p>}
          {chan.dpUrl && (
            <p className="dp-preview">
              <img className="channel-avatar channel-dp" src={chan.dpUrl} alt="Channel DP preview" width={64} height={64} />
              <span><strong>{chan.name || "Channel"}</strong><small className="muted">DP preview — save to apply it on the website.</small></span>
              <button className="btn btn-outline btn-sm" type="button" onClick={() => setChan({ ...chan, dpUrl: "" })}>Remove DP</button>
            </p>
          )}
          <label>Channel name<input required value={chan.name || ""} onChange={(e) => setChan({ ...chan, name: e.target.value })} /></label>
          <label>Category<input value={chan.category || ""} onChange={(e) => setChan({ ...chan, category: e.target.value })} placeholder="News, Business, Education..." /></label>
          <label>Followers<input value={chan.followers || ""} onChange={(e) => setChan({ ...chan, followers: e.target.value })} placeholder="25,000+" /></label>
          <label>Description<input value={chan.description || ""} onChange={(e) => setChan({ ...chan, description: e.target.value })} /></label>
          <label className="check-label"><input type="checkbox" checked={!!chan.isSample} onChange={(e) => setChan({ ...chan, isSample: e.target.checked })} /> Mark as Sample</label>
          <button className="btn btn-green full" type="submit"><Plus size={16} /> Save Channel</button>
          {chan.id && <button className="btn btn-outline full" type="button" onClick={() => setChan({})}>Cancel edit</button>}
        </form>
        <div className="admin-list">
          {data.channels.map((c) => (
            <article key={c.id} className="card admin-item">
              <div>{c.dpUrl && <img className="admin-dp-thumb" src={c.dpUrl} alt="" width={36} height={36} loading="lazy" />}
                <strong>{c.name}</strong>{c.isSample && <span className="sample-badge">Sample</span>}
                <small>{c.category} • {c.followers} followers</small>
                {c.linkUrl
                  ? <small className="admin-link-line"><a className="text-link" href={c.linkUrl} target="_blank" rel="noreferrer">{c.linkUrl}</a></small>
                  : <small className="admin-link-line muted">No channel link set</small>}
              </div>
              <div className="admin-item-actions">
                <button className="btn btn-outline btn-sm" onClick={() => setChan({ ...c })}><Pencil size={15} /> Edit</button>
                <button className="btn btn-danger btn-sm" aria-label="Delete channel" onClick={() => act("adminDeleteChannel", { id: c.id }, "Channel deleted.")}><Trash2 size={15} /></button>
              </div>
            </article>
          ))}
        </div>
      </div>
    );
  }

  if (tab === "blog") {
    return (
      <div className="admin-two">
        <form className="card admin-form" onSubmit={(e) => {
          e.preventDefault();
          act("adminSaveBlogPost", { ...post }, "Blog post saved.").then(() => setPost({}));
        }}>
          <h3>{post.id ? "Edit Post" : "Add Blog Post"}</h3>
          {error && <p className="form-error">{error}</p>}
          <label>Title<input required value={post.title || ""} onChange={(e) => setPost({ ...post, title: e.target.value })} /></label>
          <label>Tag<input value={post.tag || ""} onChange={(e) => setPost({ ...post, tag: e.target.value })} placeholder="Guide" /></label>
          <label>Excerpt<textarea rows={2} value={post.excerpt || ""} onChange={(e) => setPost({ ...post, excerpt: e.target.value })} /></label>
          <label>Body (blank line = new paragraph)<textarea rows={8} value={post.body || ""} onChange={(e) => setPost({ ...post, body: e.target.value })} /></label>
          <label className="check-label"><input type="checkbox" checked={!!post.isSample} onChange={(e) => setPost({ ...post, isSample: e.target.checked })} /> Mark as Sample</label>
          <button className="btn btn-green full" type="submit"><Plus size={16} /> Save Post</button>
          {post.id && <button className="btn btn-outline full" type="button" onClick={() => setPost({})}>Cancel edit</button>}
        </form>
        <div className="admin-list">
          {data.blogPosts.map((b) => (
            <article key={b.id} className="card admin-item">
              <div><strong>{b.title}</strong>{b.isSample && <span className="sample-badge">Sample</span>}
                <small>{b.tag} • {fmtDate(b.createdAt)}</small></div>
              <div className="admin-item-actions">
                <button className="btn btn-outline btn-sm" onClick={() => setPost({ ...b })}><Pencil size={15} /> Edit</button>
                <button className="btn btn-danger btn-sm" aria-label="Delete post" onClick={() => act("adminDeleteBlogPost", { id: b.id }, "Post deleted.")}><Trash2 size={15} /></button>
              </div>
            </article>
          ))}
        </div>
      </div>
    );
  }

  if (tab === "popup") {
    return (
      <form className="card admin-form narrow" onSubmit={(e) => {
        e.preventDefault();
        act("adminSavePopup", { ...popup }, "Welcome popup saved.");
      }}>
        <h3>Welcome Popup</h3>
        {error && <p className="form-error">{error}</p>}
        <label className="check-label"><input type="checkbox" checked={!!popup.enabled} onChange={(e) => setPopup({ ...popup, enabled: e.target.checked })} /> Show popup to visitors</label>
        <label>Title<input value={popup.title || ""} onChange={(e) => setPopup({ ...popup, title: e.target.value })} /></label>
        <label>Message<textarea rows={3} value={popup.body || ""} onChange={(e) => setPopup({ ...popup, body: e.target.value })} /></label>
        <label>Button text<input value={popup.buttonText || ""} onChange={(e) => setPopup({ ...popup, buttonText: e.target.value })} /></label>
        <button className="btn btn-green full" type="submit">Save Popup</button>
      </form>
    );
  }

  return (
    <div className="admin-stack">
      <form className="card admin-form narrow" onSubmit={(e) => {
        e.preventDefault();
        act("adminSaveChannelLink", { link: channelLink, dpUrl: channelLink.trim() ? channelDp : "" },
          channelLink.trim() ? "WhatsApp Channel link saved. The Join button is now on the website." : "WhatsApp Channel link removed from the website.");
      }}>
        <h3>Settings — WhatsApp Channel Link</h3>
        {error && <p className="form-error">{error}</p>}
        <p className="muted">
          Paste your official WhatsApp Channel link here and save. A prominent “Join Our Official WhatsApp
          Channel” button will appear on the homepage Featured Channels section, the Channels page and the
          footer. Leave the field empty and save to remove the button.
        </p>
        <label>WhatsApp Channel Link
          <input type="url" inputMode="url" value={channelLink}
            onChange={(e) => setChannelLink(e.target.value)}
            onPaste={(e) => {
              const pasted = e.clipboardData.getData("text");
              setTimeout(() => fetchPreview(pasted, (p) => {
                setChannelLink(p.link);
                if (p.dpUrl) setChannelDp(p.dpUrl);
              }), 0);
            }}
            onBlur={(e) => fetchPreview(e.target.value, (p) => {
              setChannelLink(p.link);
              if (p.dpUrl) setChannelDp(p.dpUrl);
            })}
            placeholder="Paste https://whatsapp.com/channel/0029Vb..." />
          <small className="muted">Paste the link and your channel DP will be fetched automatically for the Join button.</small>
        </label>
        {(fetchingPreview || previewMsg) && <p className={previewErr ? "form-error" : "form-ok"} role="status">{fetchingPreview ? "⏳ " : ""}{previewMsg}</p>}
        {channelDp && channelLink.trim() && (
          <p className="dp-preview">
            <img className="channel-avatar channel-dp" src={channelDp} alt="Channel DP preview" width={64} height={64} />
            <span><strong>Channel DP</strong><small className="muted">DP preview — save to apply it on the Join button.</small></span>
            <button className="btn btn-outline btn-sm" type="button" onClick={() => setChannelDp("")}>Remove DP</button>
          </p>
        )}
        {data.whatsappChannelLink && (
          <p className="muted admin-link-line">
            Current link: <a className="text-link" href={data.whatsappChannelLink} target="_blank" rel="noreferrer">{data.whatsappChannelLink}</a>
          </p>
        )}
        <button className="btn btn-green full" type="submit"><WhatsAppIcon size={18} /> Save Channel Link</button>
      </form>
      <form className="card admin-form narrow" onSubmit={(e) => {
        e.preventDefault();
        act("adminChangePassword", { ...pw }, "Password changed. Other sessions have been signed out.")
          .then(() => setPw({ currentPassword: "", newPassword: "", confirmPassword: "" }));
      }}>
        <h3>Settings — Change Password</h3>
        {error && <p className="form-error">{error}</p>}
        <p className="muted">
          Change your admin password here. Note: on Render, if the site is redeployed and the database is
          reset, the owner account is recreated from the OWNER_EMAIL / OWNER_PASSWORD environment variables,
          so update OWNER_PASSWORD there too if you want the new password to survive a redeploy.
        </p>
        <label>Current password
          <input type="password" required value={pw.currentPassword}
            onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} placeholder="Enter your current password" autoComplete="current-password" />
        </label>
        <label>New password (8+ characters)
          <input type="password" required minLength={8} value={pw.newPassword}
            onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} placeholder="Type a new password (8+ characters)" autoComplete="new-password" />
        </label>
        <label>Confirm new password
          <input type="password" required minLength={8} value={pw.confirmPassword}
            onChange={(e) => setPw({ ...pw, confirmPassword: e.target.value })} placeholder="Type the new password again" autoComplete="new-password" />
        </label>
        <button className="btn btn-green full" type="submit"><Lock size={16} /> Change Password</button>
      </form>
      <form className="card admin-form narrow" onSubmit={async (e) => {
        e.preventDefault();
        setAccessMsg(""); setAccessErr("");
        if (accessCode !== accessCodeConfirm) {
          setAccessErr("The two access codes do not match. Type the same code in both fields.");
          return;
        }
        const ok = await act("adminSetAccessCode", { code: accessCode }, "Access code saved. Keep it secret.");
        if (ok) {
          setAccessCode(""); setAccessCodeConfirm("");
          setAccessMsg("✓ Access code saved. Keep it secret — use it on the Access Code tab to unlock the panel.");
        } else {
          setAccessErr("Could not save the access code. Check the message above and try again.");
        }
      }}>
        <h3>Admin Access Code</h3>
        <p className="muted">
          {data.hasAccessCode
            ? "An access code is set. You can unlock the panel with it from the Access Code tab."
            : "No access code is set yet. Set one to unlock the panel without email and password."}
          {" "}The code is stored hashed, wrong tries lock unlocking for 15 minutes, and sessions expire after 12 hours.
        </p>
        {accessMsg && <p className="form-ok" role="status">{accessMsg}</p>}
        {accessErr && <p className="form-error" role="alert">{accessErr}</p>}
        <label>New access code (8+ characters)
          <input type={showAccessCode ? "text" : "password"} required minLength={8} value={accessCode}
            onChange={(e) => setAccessCode(e.target.value)} placeholder="Type your new access code" autoComplete="new-password" />
        </label>
        <label>Confirm access code
          <input type={showAccessCode ? "text" : "password"} required minLength={8} value={accessCodeConfirm}
            onChange={(e) => setAccessCodeConfirm(e.target.value)} placeholder="Type the same code again" autoComplete="new-password" />
        </label>
        <label className="check-label">
          <input type="checkbox" checked={showAccessCode} onChange={(e) => setShowAccessCode(e.target.checked)} />
          Show access code while typing
        </label>
        <button className="btn btn-green full" type="submit"><Lock size={16} /> Save Access Code</button>
      </form>
    </div>
  );
}
