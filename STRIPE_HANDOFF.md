# Handoff: Stripe gift payments for carlaandpablo.com

You're picking up one task on a wedding website. The site is built. What's missing is a
way for guests to send a **monetary wedding gift** through Stripe from the Registry
section. Please help the couple set that up and hand back **one public Payment Link URL**.

## The site

- **What it is:** the wedding website for Carla & Pablo (June 19, 2027, Cozumel, Mexico).
  It's at carlaandpablo.com, deployed through GitHub Pages.
- **No server.** The site is static: a small Flask app renders the pages to HTML at build
  time (`website/build.py`), and GitHub Actions publishes the result. Nothing runs on a
  server when a guest visits, so the site can't hold a Stripe secret key or create
  Checkout Sessions. Anything that needs a server-side key is out of scope unless the
  couple explicitly asks for a serverless function.
- **Guests:** about 100 invited parties, roughly two-thirds from the US and a third from
  Mexico. The site will also have a Spanish version.

## What's already built (don't rebuild it)

- **`website/app.py`:** `STRIPE_GIFT_LINK = ""`. Set this to the Payment Link URL. It's a
  public URL, so it's fine to commit.
- **`pages/templates/site.html`** (`<section id="registry">`):
  - When `STRIPE_GIFT_LINK` is set, it shows a **"Send a Gift"** button linking to it
    (`target="_blank" rel="noopener"`).
  - While it's empty, the button is greyed out with "Online gifting via Stripe opens soon".
- **`website/content/en.py`:** `REGISTRY["contribute"]`, `REGISTRY["gift_button"]` and
  `REGISTRY["gift_coming_soon"]` hold the wording, in case it needs tweaking.

The only code change needed is one line in `app.py`, then rebuild with
`cd website && python3 build.py`.

## Recommended approach: a Stripe Payment Link

A Payment Link is a Stripe-hosted checkout page, so it needs no code and no API keys.
Please check current Stripe documentation for the exact Dashboard steps; the settings
below are what we expect:

1. **Start in test mode.** In the Dashboard: Payment Links → New.
2. **Product:** "Wedding gift for Carla & Pablo". Use **"Customers choose what to pay"**
   (a custom amount), optionally with a suggested amount and a minimum. Currency: USD.
3. **Custom fields:** "Your name" (required) and "A note for the couple" (optional).
   Collect email so guests get a receipt. No shipping, tax or promo codes.
4. **Payment methods:** cards plus Apple Pay / Google Pay. If Stripe offers local currency
   presentation (e.g. Adaptive Pricing) for Mexican guests, consider turning it on.
5. **After payment:** either a custom confirmation message ("Thank you! Your gift means
   the world to us. Carla & Pablo"), or a redirect to `https://carlaandpablo.com/en/#registry`.
6. **Test** with Stripe's test card (`4242 4242 4242 4242`, any future date, any CVC).
7. **Go live:** activate the account, recreate the link in live mode, and give us the
   `https://buy.stripe.com/...` URL.

## Please check before going live (important)

Stripe accounts are generally for businesses, and personal fundraising, crowdfunding and
gift collection can be restricted. We couldn't read Stripe's policy pages from our
environment. Please confirm whether **accepting monetary wedding gifts from friends and
family** is allowed. Check:

- https://stripe.com/legal/restricted-businesses
- https://stripe.com/legal/ssa

Or ask Stripe support directly. Quote what you find. If it isn't allowed, say so and
suggest a wedding-specific alternative (e.g. a Zola or Honeyfund cash fund, or PayPal).
The site only needs a different URL in the same button.

Also confirm the current fees (domestic and international cards, currency conversion) so
the couple knows what reaches them.

## Ground rules

- **No secret keys** (`sk_...`): never put them in the repo, the site or a chat. A Payment
  Link needs none.
- **One line of code:** keep changes to `STRIPE_GIFT_LINK` unless the couple asks for more.
  The site's design and RSVP system are done and out of scope.

## What to hand back

1. The live Payment Link URL (and the test-mode one, if useful for a dry run).
2. The settings you chose (amount options, custom fields, confirmation or redirect).
3. What you found about Stripe's eligibility rules and fees, with links.
