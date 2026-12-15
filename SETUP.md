# One Nation Prays: Day One. Setup

Everything runs on Netlify (site + functions + storage) and Resend (email). No servers to manage.

## 1. Accounts (about 30 minutes)
1. Register onenationprays.org and .com (WHOIS privacy on).
2. Put this folder in a new GitHub repo. In Netlify: Add new site, Import from Git, pick the repo. Build settings are already in netlify.toml.
3. Netlify: Domain management, add onenationprays.org (follow its DNS steps).
4. Resend: create an account, add the domain onenationprays.org, and add the DNS records it shows (SPF/DKIM). Add a DMARC TXT record: `_dmarc` = `v=DMARC1; p=none; rua=mailto:you@onenationprays.org`.
   Resend's free plan allows 100 emails a day, and the Jan 3 reminder goes to everyone at once, so upgrade to Pro ($20/mo) before Dec 27 and cancel after January.
5. Create a mailbox that receives mail at hello@onenationprays.org (forwarding is enough).

## 2. Environment variables (Netlify: Site configuration, Environment variables)
| Name | Value |
|---|---|
| RESEND_API_KEY | from Resend |
| REPLY_TO | your real inbox, e.g. you@gmail.com (replies to campaign emails go here, so no mailbox is needed at the domain) |
| FROM_EMAIL | One Nation Prays <hello@onenationprays.org> |
| ADMIN_EMAIL | where you want the daily report |
| ADMIN_KEY | a long random string (for the CSV export) |
| TOKEN_SECRET | another long random string (signs unsubscribe links) |
| SITE_URL | https://onenationprays.org |
| LLC_NAME | legal name of the LLC |
| CONTACT_EMAIL | hello@onenationprays.org |
| MAILING_ADDRESS | physical address (required in every email footer by CAN-SPAM) |
| EFFECTIVE_DATE | e.g. December 15, 2026 |

The production deploy fails on purpose if LLC_NAME, CONTACT_EMAIL, MAILING_ADDRESS or EFFECTIVE_DATE are missing, so the site can't go live with blanks.

## 3. What runs by itself
- Pledge intake, duplicate protection, honeypot, per-IP rate limit
- ZIP to senators and representative lookup (retried daily if the lookup service was down)
- Confirmation email with the pledger's personal share link
- Referral tracking: each pledger sees how many people joined through their link
- Live public counter (shows once 25+ pledges)
- Daily report to you at 7am Central
- Scheduled emails: Dec 27 (week ahead), Jan 3 at 8am ET (day of), Jan 4 (thank-you). Edit copy and dates in lib/campaigns.mjs.
- Unsubscribe links and List-Unsubscribe headers on every email

## 4. Your admin
- Download all pledges: https://onenationprays.org/api/export?key=YOUR_ADMIN_KEY
- Check scheduled jobs: Netlify, Logs, Functions (campaign, digest). "Run now" lets you test.

## 5. Before launch
- Do a test pledge with your own email and confirm the email and the thank-you page.
- Have an attorney review privacy.html and terms.html.
- Confirm the Jan 3 convening date in mid-December.
- Add public/og.png (1200x630) for link previews, or remove the og:image line.
- Run `npm test` locally (offline logic tests).

## Known limits
- The representative lookup is a free ZIP-based service. A ZIP can span districts, so several representatives may be listed. It shows current members, and a new Congress is sworn in Jan 3.
- The email list is capped by your Resend plan and the Netlify Free plan's 300 monthly credits. Move to Netlify Personal ($9/mo) if traffic is heavy.
- Bounces and spam complaints are not yet fed back automatically. Check the Resend dashboard.
- 

Live domain: onenationprays.org (SITE_URL updated).
