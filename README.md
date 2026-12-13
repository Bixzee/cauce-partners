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

## Still to fill in

Search the files for these placeholders and replace them:

- `[YOUR EMAIL]`
- `[YOUR PHONE]`
- `[LEGAL COMPANY NAME AND COUNTRY]`

## Editing the supplier directory

The supplier types and countries live at the top of `directory.js` (`ALL`, `CATS` and `LIST`). Add or edit entries there.
