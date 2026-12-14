# Snus Egypt — owner's guide

Your store has three parts:

| Part | What it is | Analogy |
|---|---|---|
| **The website** (these files on GitHub, hosted free on Cloudflare Pages) | What customers see | The shop window |
| **Supabase** (the database) | Stores products, photos and orders | The stock room and order book |
| **admin.html** (`snusegypt.store/admin.html`) | Your private control panel | The back office |

You change products in the **admin page**, not in the code. The site reads the database every time someone opens it.

---

## 1. One-time setup (about 15 minutes)

Follow the steps in this order.

### A. Create your database tables
1. Open `setup.sql` in a text editor.
2. Find `your-email@example.com` and replace it with **your** email. This email becomes the only admin.
3. Go to supabase.com, open your project, then click **SQL Editor** in the left menu.
4. Click **New query**, paste the whole file, and click **Run**. You should see "Success".

### B. Create your admin login
1. In Supabase, go to **Authentication**, then **Users**, then **Add user**, then **Create new user**.
2. Use the **same email** you put in `setup.sql` and choose a strong password.
3. Tick **Auto Confirm User**.
4. Go to **Authentication**, then **Sign In / Providers**, and turn **off** "Allow new users to sign up". This stops strangers from creating accounts.

### C. Put the website online (Cloudflare Pages, free)
1. Upload every file and folder to your GitHub repo, keeping the `images/` and `media/` folders.
2. Make a free account at cloudflare.com and open the dashboard.
3. Go to **Workers & Pages**, then **Create**, then the **Pages** tab, then **Connect to Git**. Allow Cloudflare to see your GitHub and pick the repo.
4. On the build settings screen: Framework preset **None**, leave **Build command** empty, leave **Build output directory** empty. Click **Save and Deploy**.
5. After a minute the shop is live at an address like `snusegypt.pages.dev`. Open it to check.

**Connect your domain `snusegypt.store`:**
1. In the Cloudflare dashboard, click **Add a domain**, type `snusegypt.store`, and choose the **Free** plan.
2. Cloudflare shows two **nameservers** (e.g. `xxx.ns.cloudflare.com`). Go to the site where you bought the domain and replace its nameservers with these two. This can take a few hours to take effect.
3. Back in **Workers & Pages**, open your project, then **Custom domains**, then **Set up a custom domain**. Add `snusegypt.store`, then do the same for `www.snusegypt.store`.
4. HTTPS (the padlock) is set up automatically.

From now on, every time you upload a change to GitHub, Cloudflare updates the live site by itself within a minute or two.

### D. Test it
1. Open `snusegypt.store/admin.html` and log in.
2. Open the shop, add something to the cart and place a test order. It should open WhatsApp and appear in **Admin, then Orders**.

---

## 2. Daily use: the admin page

### Under construction
The switch at the top of admin turns the whole shop off. When it's **ON**, visitors only see a "We're getting ready" page, products are hidden and nobody can order. While you're logged in to admin, you still see the real shop, with an orange banner. Turn it **OFF** to open the shop again.

### Add a product
1. Fill in the form at the top. Name and Price are required.
2. Choose a photo. Use a square photo on a white background, for example 1000×1000.
3. Click **Save**. It appears on the shop straight away.

### Edit a product
Click **Edit** next to it, change what you need, then click **Save**.

### Sold out
Click **In stock** in the list. It flips to **Sold out**, and customers can't add it to the cart.

### Hide a product without deleting it
Click Edit, untick **Show in shop**, then Save. The two KLINT products start hidden: upload their photos, tick "Show in shop", then Save.

### Change the order on the page
Use the **Order on page** field. Lower numbers show first (5 comes before 10).

---

## 3. Offers

| You want | Do this |
|---|---|
| A sale price with the old price crossed out | Set **Price** to the new price (500) and **Old price** to the old one (600). A red tag appears. |
| A label on the photo | Type in **Badge**: `-20%`, `New`, `Best seller`, `Limited`. |
| End the offer | Empty **Old price** and **Badge**, then Save. |

A badge **with** an old price shows red. A badge **without** an old price shows white, which fits "New" or "Best seller".

---

## 4. Bundles

A bundle is a product with **Type = Bundle**.

Example (already in your shop as "Mint Trio"):
- Type: `Bundle`
- Brand: leave empty
- Name: `Mint Trio`
- Price: `1450`, Old price: `1600`, Badge: `Save 150 EGP`
- Description: list what's inside, for example "One tin each: SWAG XS Minto, CAMO Wild Mint, VELO Freezing Peppermint"
- Photo: one picture of all the tins together on a white background

More bundle ideas:
- **"5-pack VELO"**: 5 of the same tin. Price it a little below 5 × the single price.
- **"Try them all"**: one of every flavour. Good for new customers.

A **Bundles** button appears in the shop filter by itself.

---

## 5. Accessories and other products

Set **Type = Accessory**. Examples: pouch holders, used-pouch boxes, tin cases.

- Leave **Nicotine**, **Strength dots** (set 0) and **Pouches per tin** empty. The site hides empty fields.
- An **Accessories** button appears in the shop filter by itself.

---

## 6. Payments

Customers choose one of three options at checkout:

| Option | How it works | What you do |
|---|---|---|
| **Cash on delivery** | The order is saved. The customer sees "Order received". | Call to confirm, ship, and collect cash. In admin, set payment to `paid` when the money arrives. |
| **InstaPay** | The customer sees the amount, your InstaPay address and an order code (e.g. `SE-NU67W8`). They transfer, then send you the screenshot on WhatsApp. | Check that the screenshot matches the amount and the code. Set payment to `paid`, then ship. |
| **Card** | Shown as "Coming soon" until you switch it on. | See below. |

Settings in `config.js`:
- `INSTAPAY_ADDRESS`: your InstaPay address (e.g. `ayman@instapay`). **Change this before launch.**
- `INSTAPAY_LINK`: your InstaPay payment link (in the InstaPay app: your profile, then share your payment link). Customers get a **Pay with InstaPay** button that opens it. Set to `""` to hide the button.
- `DELIVERY_FEE`: flat delivery fee in EGP, added to every order.
- `COD_PAYMENTS`: cash on delivery. `false` shows it as "Coming soon" at checkout; set `true` to turn it back on.
- Delivery is Cairo and Giza only: the checkout's City list has just those two (in `index.html`, search for `name="area"`).

**Already ran `setup.sql` before?** Then also run `update-payments.sql` once in the Supabase SQL Editor. It adds the payment columns.

### Card payments (later)
Card payments need:
1. A merchant account with an Egyptian payment company (Paymob, Kashier, Fawry, etc.). Ask them **first** whether they accept nicotine-pouch sellers, because many don't.
2. A small server function (a Supabase Edge Function) that keeps the gateway's secret key private. Secret keys must never be in the website files.

When you're approved, send the gateway name to Claude to write that function. Then set `CARD_PAYMENTS: true`.

## 7. Orders

When a customer orders:
Every order appears in **Admin, then Orders** with its code, payment method and two dropdowns:
- **Payment:** `pending`, `paid` or `refunded`
- **Status:** `new`, `confirmed`, `delivered` or `cancelled`

Customers can't mark their own order as paid. Only you can, from admin.

---

## 8. Edit text, WhatsApp number or video

| Change | File |
|---|---|
| WhatsApp number | `config.js` |
| Homepage text, FAQ | `index.html` (search for the sentence, edit it, commit) |
| Shipping, returns, privacy | `policies.html` |
| The video | Replace `media/how-to-use.mp4` (keep the same name) |

---

## 9. Safety rules

- **Never** put the Supabase **secret** or **service_role** key in any file or on GitHub. Only the **publishable** key goes in `config.js`.
- Use a strong admin password, and don't share it.
- Free Supabase projects **pause after 1 week with no activity**. If you get the warning email, open your Supabase dashboard once to keep it awake.

## Files
| File | Purpose |
|---|---|
| `index.html`, `app.js`, `styles.css` | Shop |
| `admin.html`, `admin.js` | Admin panel |
| `config.js` | Supabase URL, publishable key, WhatsApp number |
| `setup.sql` | Run once in Supabase |
| `update-payments.sql` | Only if you ran an older `setup.sql` |
| `under-construction.sql` | Adds the Under construction switch in admin (already run) |
| `fix-permissions.sql` | Only if the shop shows no products ("permission denied") |
| `policies.html` | Policy pages |
| `images/` | Starter product photos |
| `media/` | How-to-use video |
| `CNAME` | Not used by Cloudflare. Harmless, you can leave it or delete it |
