# Cauce Partners website

Static website for Cauce Partners, an infrastructure and services brokerage connecting operations in Latin America with vetted suppliers of water treatment, equipment and industrial services.

## Pages

| Page | File |
|---|---|
| Home | `index.html` |
| Services | `services.html` |
| How it works | `how-it-works.html` |
| Markets | `markets.html` |
| Find suppliers (filterable directory) | `find-suppliers.html` + `directory.js` |
| For suppliers | `for-suppliers.html` |
| Contact | `contact.html` |

Plain HTML and CSS, no build step. Shared styles are in `styles.css`.

## Publish with GitHub Pages

1. Go to **Settings → Pages** in this repository.
2. Under **Build and deployment**, choose **Deploy from a branch**, branch `main`, folder `/ (root)`, and save.
3. The site appears at `https://<your-username>.github.io/cauce-partners/` within a minute or two.

## Accounts (Google Sheets backend)

Buyers and suppliers can create accounts, sign in with an emailed 6-digit code (no passwords), and:

- **Suppliers** create a profile. After you approve it, it appears anonymously ("Supplier W78") on Find suppliers. Emails, phone numbers and links are stripped automatically.
- **Buyers** post requests, track their status, and ask for introductions to listed suppliers.
- **You (admin)** approve profiles, update request and introduction status, and block accounts at `admin.html`. You get an email for every sign-up, request and introduction.

Data lives in a private Google Sheet with just four tabs (Users, Profiles, Requests, Intros). Sign-in codes expire inside the script cache and sessions are signed tokens, so neither is stored in the sheet. Visitors never see the sheet; they only talk to the Apps Script in `backend/Code.gs`.

### Switching it on

1. Create a blank Google Sheet (any name).
2. In the sheet: **Extensions → Apps Script**. Delete the sample code, paste all of `backend/Code.gs`, and save.
3. Click **Deploy → New deployment → Web app**. Set **Execute as: Me** and **Who has access: Anyone**. Deploy and approve the permissions Google asks for.
4. Copy the **Web app URL** (ends in `/exec`) and paste it into `config.js`.
5. On the site, create an account with the same Google email that owns the sheet. That account is automatically the admin.

Limits of the free Google account: about 100 emails a day from Apps Script, which covers sign-in codes and notifications for a small site.

## Still to fill in

Search the files for these placeholders and replace them:

- `[YOUR EMAIL]`
- `[YOUR PHONE]`
- `[LEGAL COMPANY NAME AND COUNTRY]`

## Editing the supplier directory

The supplier types and countries live at the top of `directory.js` (`ALL`, `CATS` and `LIST`). Add or edit entries there.
