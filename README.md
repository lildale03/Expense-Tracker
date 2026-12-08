# Household Budget

A shared bill and paycheck tracker for two people. It's hosted for free on GitHub Pages. You sign in with Google, and the data is stored in Firebase so both of you see the same budget on any device.

## Files

| File | What it is |
|---|---|
| `index.html` | The page and its styling |
| `app.js` | The budget math, the bill editor, sign-in and saving |
| `firebase-config.js` | Your Firebase project's keys. **You fill this in.** |
| `firestore.rules` | Who is allowed to use the data. **You add your two emails.** You paste this into Firebase; GitHub doesn't use it. |

Until `firebase-config.js` is filled in, the site runs in **demo mode** with your spreadsheet's bills. Changes are saved only in that browser.

---

## 1. Set up Firebase (about 10 minutes, free)

1. Go to **console.firebase.google.com**, click **Create a project**, and give it a name like `household-budget`. You can turn Google Analytics off.
2. **Turn on Google Sign-In:** go to **Build → Authentication → Get started → Sign-in method**, choose **Google**, enable it, pick a support email, and save.
3. **Create the database:** go to **Build → Firestore Database → Create database**. Pick a location near you and start in **production mode**.
4. **Add the rules:** in Firestore, open the **Rules** tab. Replace everything there with the contents of `firestore.rules`. Change the two example emails to your and Alex's Google addresses, in lowercase. Click **Publish**.
5. **Get your keys:** open **Project settings** (the gear icon), scroll to **Your apps**, and click the web icon **`</>`**. Register the app (you don't need Firebase Hosting). Copy the values in `firebaseConfig` into `firebase-config.js`.

These keys can safely be public. The rules from step 4 are what keep your data private: anyone who isn't on your email list gets turned away, even if they find the site.

## 2. Put it on GitHub Pages

1. Create a new repository on GitHub, for example `budget`. It can be private if you have GitHub Pro; otherwise make it public. The rules still protect your data either way.
2. Upload `index.html`, `app.js`, `firebase-config.js` and this README. Use **Add file → Upload files**, then commit.
3. Go to **Settings → Pages**. Under **Build and deployment**, choose **Deploy from a branch**, then branch `main` and folder `/ (root)`. Save.
4. After a minute your site is at `https://YOUR-USERNAME.github.io/budget/`.

## 3. Allow sign-in from your GitHub address

Back in Firebase, go to **Authentication → Settings → Authorized domains → Add domain**. Add `YOUR-USERNAME.github.io` (just the domain, without `https://` or `/budget`). If you skip this, the Google sign-in popup will show an error.

## 4. First sign-in

Open the site and click **Sign in with Google**. The budget starts out empty, so click **Load the bills from my spreadsheet** once. That loads your bills, the paused bills, Dakota's and Alex's income, the $200 in savings, and the payday schedule. From then on, any change one of you makes shows up for the other right away.

---

## Using it from Google Sites

Google Sites can't run this app itself, because it doesn't allow sign-in or saving data. Here are two ways to connect them:

- **Recommended: a button or link.** In Google Sites, choose **Insert → Button** and point it to your GitHub Pages address. The budget opens in its own tab, where Google sign-in works reliably.
- **Embed it:** choose **Insert → Embed → By URL** and paste the same address. It will show on the page, but many browsers block sign-in inside an embedded frame. If sign-in doesn't work there, use the button instead.

## Using your own domain (optional)

In GitHub, go to **Settings → Pages → Custom domain**, enter your domain, and follow GitHub's DNS steps. Then add that domain to Firebase's **Authorized domains** as well.

## Trying it on your computer

Browsers won't run `app.js` from a file you double-click. Start a small local web server in this folder instead, for example with `python3 -m http.server 8000`, and open `http://localhost:8000`. `localhost` is already an authorized domain in Firebase.
