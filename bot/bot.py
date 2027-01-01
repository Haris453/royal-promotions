#!/usr/bin/env python3
"""
Royal Promotions — Telegram Bot
Promote • Grow • Connect

WhatsApp channel promotion business bot:
packages, order flow, channels, FAQ, contact.

Token sirf environment variable TELEGRAM_BOT_TOKEN se aata hai.
Koi secret code mein hardcode nahi hai.
"""

import json
import logging
import os
import re
import threading
import time
import urllib.parse
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

from telegram import InlineKeyboardButton, InlineKeyboardMarkup, Update
from telegram.constants import ParseMode
from telegram.ext import (
    Application,
    CallbackQueryHandler,
    CommandHandler,
    ContextTypes,
    ConversationHandler,
    MessageHandler,
    filters,
)

logging.basicConfig(
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
    level=logging.INFO,
)
logger = logging.getLogger("royal-promotions-bot")

# ----------------------------------------------------------------------------
# Config (secrets sirf environment se)
# ----------------------------------------------------------------------------
TOKEN = os.environ.get("TELEGRAM_BOT_TOKEN", "").strip()
# Admin Telegram user IDs (comma separated), e.g. ADMIN_IDS=123456789
ADMIN_IDS = {
    int(x) for x in os.environ.get("ADMIN_IDS", "").replace(" ", "").split(",") if x.isdigit()
}

WEBSITE_URL = "https://royalpromotions.onrender.com"
CHANNELS_URL = "https://royalpromotions.onrender.com/#/channels"
# WhatsApp number sirf link ke andar hai, bot text mein display nahi hota.
WHATSAPP_LINK = "https://wa.me/923552092694"

# Packages — SAMPLE prices. Owner apni real prices yahan change kare.
PACKAGES = [
    {
        "id": "basic",
        "name": "Basic Boost",
        "price": "Rs. 500 (Sample)",
        "features": [
            "1 promotion post in our channel network",
            "24 hours featured placement",
            "Channel link + DP in post",
        ],
    },
    {
        "id": "standard",
        "name": "Standard Growth",
        "price": "Rs. 1,200 (Sample)",
        "features": [
            "3 promotion posts",
            "3 days featured placement",
            "Pinned post + story mention",
            "Priority support",
        ],
    },
    {
        "id": "royal",
        "name": "Royal Premium",
        "price": "Rs. 2,500 (Sample)",
        "features": [
            "7 promotion posts",
            "7 days featured placement on website + channels",
            "Pinned post, story mention & broadcast",
            "Dedicated support",
        ],
    },
]

FAQS = [
    (
        "How does channel promotion work?",
        "You choose a package, send us your WhatsApp channel link, and we "
        "promote it across our channel network and website for the package duration.",
    ),
    (
        "How do I place an order?",
        "Tap 'Order Promotion' in this bot, pick a package and paste your channel "
        "link. Then confirm your order on WhatsApp with one tap.",
    ),
    (
        "How do I pay?",
        "Payment details are shared on WhatsApp after you confirm your order. "
        "Easypaisa and bank transfer are usually accepted.",
    ),
    (
        "How long does promotion take to start?",
        "Promotion usually starts within a few hours after payment confirmation.",
    ),
    (
        "Can I buy or sell a WhatsApp channel?",
        "Yes. Visit our website's Channels page to view listed channels, or "
        "contact us on WhatsApp to list your channel for sale.",
    ),
]

# Simple in-memory stats (restart par reset ho jate hain)
STATS = {"started_at": datetime.now(timezone.utc), "users": set(), "orders_started": 0}

# Conversation states
ASK_PACKAGE, ASK_LINK = range(2)

CHANNEL_LINK_RE = re.compile(r"^https://whatsapp\.com/channel/[A-Za-z0-9]+/?$")


# ----------------------------------------------------------------------------
# Helpers
# ----------------------------------------------------------------------------
def main_menu() -> InlineKeyboardMarkup:
    return InlineKeyboardMarkup(
        [
            [
                InlineKeyboardButton("📦 Packages", callback_data="packages"),
                InlineKeyboardButton("🛒 Order Promotion", callback_data="order"),
            ],
            [
                InlineKeyboardButton("📣 View Channels", url=CHANNELS_URL),
                InlineKeyboardButton("🌐 Website", url=WEBSITE_URL),
            ],
            [
                InlineKeyboardButton("💬 Contact on WhatsApp", url=WHATSAPP_LINK),
                InlineKeyboardButton("❓ FAQ", callback_data="faq"),
            ],
        ]
    )


def back_menu() -> InlineKeyboardMarkup:
    return InlineKeyboardMarkup(
        [[InlineKeyboardButton("⬅️ Back to Menu", callback_data="menu")]]
    )


def packages_text() -> str:
    lines = ["👑 *Royal Promotions — Packages*", "_Promote • Grow • Connect_", ""]
    for p in PACKAGES:
        lines.append(f"*{p['name']}* — {p['price']}")
        for f in p["features"]:
            lines.append(f"  • {f}")
        lines.append("")
    lines.append("_Prices are sample prices. Final price is confirmed on WhatsApp._")
    return "\n".join(lines)


def order_whatsapp_link(package_name: str, channel_link: str) -> str:
    text = (
        "Assalam-o-Alaikum! I want to order WhatsApp channel promotion "
        f"from Royal Promotions.\nPackage: {package_name}\n"
        f"My Channel: {channel_link}"
    )
    return f"{WHATSAPP_LINK}?text={urllib.parse.quote(text)}"


# ----------------------------------------------------------------------------
# Handlers
# ----------------------------------------------------------------------------
async def start(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    user = update.effective_user
    if user:
        STATS["users"].add(user.id)
    name = user.first_name if user and user.first_name else "Friend"
    text = (
        "👑 *Royal Promotions*\n"
        "_Promote • Grow • Connect_\n\n"
        f"Welcome, {name}! 👋\n\n"
        "We help your WhatsApp channel grow with professional promotion "
        "across our channel network and website.\n\n"
        "Choose an option below to get started:"
    )
    await update.message.reply_text(
        text, parse_mode=ParseMode.MARKDOWN, reply_markup=main_menu()
    )


async def menu_callback(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    query = update.callback_query
    await query.answer()
    text = (
        "👑 *Royal Promotions*\n"
        "_Promote • Grow • Connect_\n\n"
        "Choose an option below:"
    )
    await query.edit_message_text(
        text, parse_mode=ParseMode.MARKDOWN, reply_markup=main_menu()
    )


async def packages_callback(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    query = update.callback_query
    await query.answer()
    keyboard = InlineKeyboardMarkup(
        [
            [InlineKeyboardButton("🛒 Order Promotion", callback_data="order")],
            [InlineKeyboardButton("⬅️ Back to Menu", callback_data="menu")],
        ]
    )
    await query.edit_message_text(
        packages_text(), parse_mode=ParseMode.MARKDOWN, reply_markup=keyboard
    )


async def faq_callback(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    query = update.callback_query
    await query.answer()
    lines = ["❓ *Frequently Asked Questions*", ""]
    for q, a in FAQS:
        lines.append(f"*{q}*\n{a}\n")
    await query.edit_message_text(
        "\n".join(lines), parse_mode=ParseMode.MARKDOWN, reply_markup=back_menu()
    )


async def help_command(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    await update.message.reply_text(
        "👑 *Royal Promotions — Help*\n\n"
        "/start — Open the main menu\n"
        "/packages — View promotion packages\n"
        "/order — Order channel promotion\n"
        "/channels — View listed channels\n"
        "/faq — Frequently asked questions",
        parse_mode=ParseMode.MARKDOWN,
        reply_markup=main_menu(),
    )


async def packages_command(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    await update.message.reply_text(
        packages_text(), parse_mode=ParseMode.MARKDOWN, reply_markup=main_menu()
    )


async def channels_command(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    await update.message.reply_text(
        "📣 *Our Channels*\n\n"
        "View all listed WhatsApp channels on our website:",
        parse_mode=ParseMode.MARKDOWN,
        reply_markup=InlineKeyboardMarkup(
            [[InlineKeyboardButton("📣 View Channels", url=CHANNELS_URL)]]
        ),
    )


async def faq_command(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    lines = ["❓ *Frequently Asked Questions*", ""]
    for q, a in FAQS:
        lines.append(f"*{q}*\n{a}\n")
    await update.message.reply_text(
        "\n".join(lines), parse_mode=ParseMode.MARKDOWN, reply_markup=main_menu()
    )


# --- Order flow --------------------------------------------------------------
async def order_start(update: Update, context: ContextTypes.DEFAULT_TYPE) -> int:
    STATS["orders_started"] += 1
    buttons = [
        [InlineKeyboardButton(f"{p['name']} — {p['price']}", callback_data=f"pkg:{p['id']}")]
        for p in PACKAGES
    ]
    buttons.append([InlineKeyboardButton("❌ Cancel", callback_data="order_cancel")])
    text = "🛒 *Order Promotion*\n\nStep 1 of 2 — Choose your package:"
    if update.callback_query:
        await update.callback_query.answer()
        await update.callback_query.edit_message_text(
            text, parse_mode=ParseMode.MARKDOWN,
            reply_markup=InlineKeyboardMarkup(buttons),
        )
    else:
        await update.message.reply_text(
            text, parse_mode=ParseMode.MARKDOWN,
            reply_markup=InlineKeyboardMarkup(buttons),
        )
    return ASK_PACKAGE


async def order_package(update: Update, context: ContextTypes.DEFAULT_TYPE) -> int:
    query = update.callback_query
    await query.answer()
    pkg_id = query.data.split(":", 1)[1]
    package = next((p for p in PACKAGES if p["id"] == pkg_id), None)
    if package is None:
        await query.edit_message_text("Package not found. Please try /order again.")
        return ConversationHandler.END
    context.user_data["package"] = package
    await query.edit_message_text(
        f"✅ Package selected: *{package['name']}* ({package['price']})\n\n"
        "Step 2 of 2 — Paste your WhatsApp channel link:\n"
        "_Example: https://whatsapp.com/channel/0029Vb..._\n\n"
        "Send /cancel to stop.",
        parse_mode=ParseMode.MARKDOWN,
    )
    return ASK_LINK


async def order_link(update: Update, context: ContextTypes.DEFAULT_TYPE) -> int:
    link = (update.message.text or "").strip()
    if not CHANNEL_LINK_RE.match(link):
        await update.message.reply_text(
            "⚠️ That doesn't look like a WhatsApp channel link.\n\n"
            "Please paste a link like:\nhttps://whatsapp.com/channel/0029Vb...\n\n"
            "Or send /cancel to stop."
        )
        return ASK_LINK

    package = context.user_data.get("package", PACKAGES[0])
    summary = (
        "🧾 *Order Summary*\n\n"
        f"📦 Package: *{package['name']}*\n"
        f"💰 Price: {package['price']}\n"
        f"📣 Channel: {link}\n\n"
        "Tap the button below to confirm your order on WhatsApp. "
        "Payment details will be shared there."
    )
    keyboard = InlineKeyboardMarkup(
        [
            [InlineKeyboardButton(
                "✅ Confirm Order on WhatsApp",
                url=order_whatsapp_link(package["name"], link),
            )],
            [InlineKeyboardButton("⬅️ Back to Menu", callback_data="menu")],
        ]
    )
    await update.message.reply_text(
        summary, parse_mode=ParseMode.MARKDOWN, reply_markup=keyboard,
        disable_web_page_preview=True,
    )
    context.user_data.pop("package", None)
    return ConversationHandler.END


async def order_cancel(update: Update, context: ContextTypes.DEFAULT_TYPE) -> int:
    context.user_data.pop("package", None)
    if update.callback_query:
        await update.callback_query.answer()
        await update.callback_query.edit_message_text(
            "Order cancelled. You can start again anytime from the menu.",
            reply_markup=main_menu(),
        )
    else:
        await update.message.reply_text(
            "Order cancelled. You can start again anytime from the menu.",
            reply_markup=main_menu(),
        )
    return ConversationHandler.END


# --- Admin -------------------------------------------------------------------
async def stats_command(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    user = update.effective_user
    if ADMIN_IDS and (user is None or user.id not in ADMIN_IDS):
        await update.message.reply_text("This command is for admins only.")
        return
    uptime = datetime.now(timezone.utc) - STATS["started_at"]
    hours, remainder = divmod(int(uptime.total_seconds()), 3600)
    minutes = remainder // 60
    await update.message.reply_text(
        "📊 *Royal Promotions Bot — Stats*\n\n"
        f"👥 Users who started the bot: {len(STATS['users'])}\n"
        f"🛒 Orders started: {STATS['orders_started']}\n"
        f"⏱️ Uptime: {hours}h {minutes}m\n"
        f"🌐 Website: {WEBSITE_URL}",
        parse_mode=ParseMode.MARKDOWN,
        disable_web_page_preview=True,
    )


async def unknown_message(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    await update.message.reply_text(
        "👑 *Royal Promotions*\n\nPlease choose an option from the menu below:",
        parse_mode=ParseMode.MARKDOWN,
        reply_markup=main_menu(),
    )


async def error_handler(update: object, context: ContextTypes.DEFAULT_TYPE) -> None:
    logger.exception("Bot error", exc_info=context.error)


# ----------------------------------------------------------------------------
# Health server (Render free web service ko up rakhne ke liye)
# ----------------------------------------------------------------------------
BOT_STATE = {"status": "starting"}


class HealthHandler(BaseHTTPRequestHandler):
    def do_GET(self) -> None:
        if self.path in ("/", "/health"):
            body = json.dumps(
                {"service": "royal-promotions-telegram-bot", "bot": BOT_STATE["status"]}
            ).encode()
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
        else:
            self.send_response(404)
            self.end_headers()

    def log_message(self, format, *args) -> None:  # noqa: A002 - stdlib signature
        pass


def start_health_server() -> None:
    port = int(os.environ.get("PORT", "10000"))
    server = ThreadingHTTPServer(("0.0.0.0", port), HealthHandler)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    logger.info("Health server listening on port %s", port)


# ----------------------------------------------------------------------------
# Main
# ----------------------------------------------------------------------------
def main() -> None:
    start_health_server()
    if not TOKEN:
        BOT_STATE["status"] = "waiting_for_token"
        logger.warning(
            "TELEGRAM_BOT_TOKEN set nahi hai — health server chal raha hai, "
            "token ka wait kar raha hoon. Render Environment mein "
            "TELEGRAM_BOT_TOKEN set karke redeploy karein."
        )
        while True:
            time.sleep(3600)

    app = Application.builder().token(TOKEN).build()

    order_conversation = ConversationHandler(
        entry_points=[
            CommandHandler("order", order_start),
            CallbackQueryHandler(order_start, pattern="^order$"),
        ],
        states={
            ASK_PACKAGE: [
                CallbackQueryHandler(order_package, pattern="^pkg:"),
                CallbackQueryHandler(order_cancel, pattern="^order_cancel$"),
            ],
            ASK_LINK: [
                MessageHandler(filters.TEXT & ~filters.COMMAND, order_link),
            ],
        },
        fallbacks=[CommandHandler("cancel", order_cancel)],
    )

    app.add_handler(CommandHandler("start", start))
    app.add_handler(CommandHandler("help", help_command))
    app.add_handler(CommandHandler("packages", packages_command))
    app.add_handler(CommandHandler("channels", channels_command))
    app.add_handler(CommandHandler("faq", faq_command))
    app.add_handler(CommandHandler("stats", stats_command))
    app.add_handler(order_conversation)
    app.add_handler(CallbackQueryHandler(menu_callback, pattern="^menu$"))
    app.add_handler(CallbackQueryHandler(packages_callback, pattern="^packages$"))
    app.add_handler(CallbackQueryHandler(faq_callback, pattern="^faq$"))
    app.add_handler(MessageHandler(filters.TEXT & ~filters.COMMAND, unknown_message))
    app.add_error_handler(error_handler)

    BOT_STATE["status"] = "running"
    logger.info("Royal Promotions bot starting (polling)...")
    app.run_polling(allowed_updates=Update.ALL_TYPES)


if __name__ == "__main__":
    main()
