# pet-zzdsa

Pet supplement factory website (OEM/ODM) — pet-zzdsa / PetVita Factory.

- Static site, single-file `index.html` (all assets inlined)
- English-first, 6 languages: English, 中文, Español, Deutsch, 日本語, Português
- 12 products, inquiry basket, 2026 catalog, 2027 trade shows
- Contact: pet@zzdsa.com / +1 480 818 5845 / Zhengzhou

## Deploy

Connect this repo to Cloudflare Pages (Framework preset: None, Build command: empty, Output directory: `/`).
Every push to `main` auto-deploys. Custom domain: pet.zzdsa.com.

## Contact form delivery

The inquiry forms submit in place and send to the factory email and WhatsApp in parallel. The email channel posts directly to `https://formsubmit.co/ajax/pet@zzdsa.com`; customer name, email, inquiry type, product, quantity and requirements are included in the message. The WhatsApp channel uses `functions/api/inquiry.js` and requires these Cloudflare Pages environment variables:

- `WHATSAPP_TOKEN` — Meta WhatsApp Cloud API access token (store as a secret).
- `WHATSAPP_PHONE_NUMBER_ID` — sender phone number ID from Meta.
- `WHATSAPP_TEMPLATE_NAME` — approved WhatsApp template name. Its body must accept one text parameter containing the inquiry.

Without valid WhatsApp configuration, the page reports that delivery could not be confirmed and stays on the current page; it does not open the visitor's email app or WhatsApp.
