# Royal Promotions — Telegram Bot

WhatsApp channel promotion bot: packages, order flow, channels, FAQ, contact.
Bot text professional English mein hai, prices abhi **Sample** marked hain.

## Render FREE Web Service deploy

Render dashboard → **New → Web Service** → GitHub repo `Haris453/royal-promotions` select karo, phir ye settings:

| Setting | Value |
|---|---|
| Root Directory | `bot` |
| Runtime | Python 3 |
| Build Command | `pip install -r requirements.txt` |
| Start Command | `python bot.py` |
| Instance Type | Free |

### Environment variable

Service ki **Environment** tab mein ye add karo:

- `TELEGRAM_BOT_TOKEN` = BotFather se mila hua bot token (**chat mein kabhi mat bhejna**, sirf yahan dalna hai)
- Optional: `ADMIN_IDS` = apni Telegram numeric ID (comma separated), `/stats` command ke liye

Phir **Save, rebuild, and deploy** dabao. Bot polling shuru kar dega aur saath mein ek chhota health server `PORT` par chalta hai taake Render web service up rahe (`/` aur `/health` par status JSON milta hai).

Agar token set na ho to service crash nahi hoti — health server chalta rehta hai aur logs mein "waiting for token" aata hai. Token dal kar redeploy karne se bot live ho jayega.

> Note: Render free web service kuch dair idle rehne par spin down ho sakti hai; pehla message aane par service wake hogi, is liye bot ka pehla reply thoda late aa sakta hai.

## Local run

```bash
cd bot
pip install -r requirements.txt
TELEGRAM_BOT_TOKEN=<your-token> python bot.py
```

## Commands

- `/start` — main menu
- `/packages` — promotion packages
- `/order` — order promotion (package → channel link → WhatsApp confirm)
- `/channels` — listed channels page
- `/faq` — frequently asked questions
- `/stats` — admin stats (sirf `ADMIN_IDS` walon ke liye)
