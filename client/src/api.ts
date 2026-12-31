export interface Pkg {
  id: number; name: string; tagline: string; pricePkr: number; period: string;
  features: string[]; featured: boolean; isSample: boolean;
}
export interface Channel {
  id: number; name: string; category: string; followers: string;
  description: string; linkUrl: string; dpUrl: string; isSample: boolean;
}
export interface BlogPost {
  id: number; title: string; excerpt: string; body: string; tag: string;
  isSample: boolean; createdAt: number;
}
export interface Popup { enabled?: boolean; title?: string; body?: string; buttonText?: string }
export interface SiteData {
  packages: Pkg[]; channels: Channel[]; blogPosts: BlogPost[]; popup: Popup;
  whatsappChannelLink: string; whatsappChannelDp: string;
}
export interface Enquiry {
  id: number; name: string; contact: string; channelName: string;
  packageName: string; message: string; status: string; createdAt: number;
}
export interface LoginActivity {
  id: number; email: string; method: string; result: string;
  ip: string; userAgent: string; createdAt: number;
}
export interface AdminUser { id: number; name: string; email: string; isAdmin: boolean; createdAt: number }
export interface AdminData extends SiteData {
  enquiries: Enquiry[]; hasAccessCode: boolean;
  loginActivity: LoginActivity[]; users: AdminUser[];
}

export async function call<T>(action: string, args: Record<string, unknown> = {}): Promise<T> {
  const res = await fetch("/actions", {
    method: "POST",
    headers: { "content-type": "application/json" },
    cache: "no-store",
    body: JSON.stringify({ action, args }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error || "Something went wrong. Please try again.");
  return data as T;
}

export interface ChannelPreview { link: string; name: string; dpUrl: string }
