# Setting up Google for Budget Buddy

Budget Buddy saves your budget in a Google Sheet in your own Google Drive. To let the app talk to Google, you create a free "Google Cloud project" once. This takes about 15 minutes. Nothing here costs money.

**What the app can see:** only files that Budget Buddy created, or that you picked in Budget Buddy. This is the `drive.file` permission. It cannot see the rest of your Drive, Gmail, or anything else.

**Where your sign-in is kept:** the short-lived Google access pass (about 1 hour) is kept only in the app's memory on your device. It is never saved to storage and never sent anywhere except Google. Signing out cancels it.

## 1. Create the project

1. Go to <https://console.cloud.google.com/> and sign in with Nate's Google account.
2. At the top, open the project menu → **New project**. Name it `Budget Buddy` → **Create**.
3. Make sure `Budget Buddy` is selected in the project menu.

## 2. Turn on three Google services

Go to **APIs & Services → Library**, search for each, and press **Enable**:

- Google Sheets API
- Google Drive API
- Google Picker API (search for "picker", or open
  https://console.cloud.google.com/apis/library/picker.googleapis.com with your project selected)

## 3. Set up the sign-in screen

Go to **APIs & Services → OAuth consent screen** (may be called **Google Auth Platform**).

1. User type: **External**.
2. App name: `Budget Buddy`. Support email and developer email: your email.
3. **Data access / Scopes** → Add: `.../auth/drive.file`, `openid`, `.../auth/userinfo.email`.
4. **Audience / Test users** → add both of your Gmail addresses.
   - While the app is in "Testing," only these two people can sign in. That's what we want.
   - Testing mode may ask you to sign in again about once a week. If that gets annoying, press **Publish app**. These permissions don't need a Google review. Budget Buddy still turns away any account not in `ALLOWED_EMAILS` (step 5).

## 4. Create the sign-in ID (Client ID)

1. **APIs & Services → Credentials → Create credentials → OAuth client ID**.
2. Application type: **Web application**. Name: `Budget Buddy web`.
3. **Authorized JavaScript origins** → add both:
   - `https://natebaldwindesign.github.io`
   - `http://localhost:5173`
4. Leave "redirect URIs" empty → **Create**.
5. Copy the **Client ID** (ends in `.apps.googleusercontent.com`).

## 5. Create the file-picker key (API key)

The file picker is how the second person opens the shared budget.

1. **Credentials → Create credentials → API key**. Copy it.
2. Open the key → **Edit**:
   - Application restrictions: **Websites**. Add `https://natebaldwindesign.github.io/*` and `http://localhost:5173/*`.
   - API restrictions: **Restrict key** → choose **Google Picker API** only.
3. **Save**.

## 6. Find the project number

Go to the project's **Dashboard** (or **IAM & Admin → Settings**). Copy the **Project number** (digits only). The picker needs it.

## 7. Put the values in the app

These three values are public by design (Google expects them to be in web pages). The restrictions above are what keep them safe. Still, keep them out of the code itself:

**For running on your computer**, copy `.env.example` to `.env` and fill in:

```
VITE_GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
VITE_GOOGLE_API_KEY=your-api-key
VITE_GOOGLE_APP_ID=your-project-number
```

`.env` is never committed.

**For the live site**, on GitHub go to the repo → **Settings → Secrets and variables → Actions → Variables** and add the same three names and values. The deploy build reads them from there.

Also add a fourth variable, **`ALLOWED_EMAILS`**: both of your Gmail addresses, separated by a comma. Anyone signing in with a different Google account sees "This budget is private." Only scrambled codes of the addresses go into the site, never the addresses themselves.

**Turn on the live site (once):** repo → **Settings → Pages** → **Source: GitHub Actions**. Then go to **Actions → Deploy to GitHub Pages → Run workflow**. When it finishes (green check), the app is at `https://natebaldwindesign.github.io/BudgetBuddy/`.

## Troubleshooting

| What you see                                         | What to do                                                               |
| ---------------------------------------------------- | ------------------------------------------------------------------------ |
| "Access blocked: app has not completed verification" | Add that person's email under **Test users** (step 3.4).                 |
| "redirect_uri_mismatch" or "origin not allowed"      | Check the exact address in step 4.3 (no trailing slash).                 |
| The file picker is blank or errors                   | Check the API key restrictions (step 5) and the project number (step 6). |
| "Not connected" after reloading the page             | Normal: the Google key is never saved to the device. Tap **Reconnect**.  |
