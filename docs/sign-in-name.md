# Google sign-in: showing quizspill.github.io instead of classquiz

The Google sign-in popup shows the address that handles the sign-in. By default that is Firebase's `classquiz-646fe.firebaseapp.com`. QuizSpill now hosts its own copy of Firebase's sign-in helper pages, so the popup says **quizspill.github.io**.

## What is in the repo
- `__/auth/`: Firebase's helper pages, copied from `https://classquiz-646fe.firebaseapp.com/__/auth/`. The HTML pages are saved as `handler.html`, `iframe.html` and `links.html`; GitHub Pages serves `/__/auth/handler` from `handler.html`.
- `.nojekyll`: without it, GitHub Pages hides folders whose names start with `_`.
- `data.js`: `authDomain` is `quizspill.github.io` on the live site, and the firebaseapp.com address anywhere else (local testing).
- `sw.js`: the offline cache never touches `/__/`, because those addresses carry sign-in codes.

## The Google Cloud setting (done once by the owner, before this goes live)
Google only sends people back to addresses on its list. Without this step, Google sign-in fails with "redirect_uri_mismatch". Email and password sign-in is not affected.
1. Open https://console.cloud.google.com/apis/credentials and pick the project **classquiz-646fe** at the top.
2. Under **OAuth 2.0 Client IDs**, click **Web client (auto created by Google Service)**.
3. Under **Authorized JavaScript origins**, make sure `https://quizspill.github.io` is listed. If not, click **Add URI** and add it.
4. Under **Authorized redirect URIs**, click **Add URI** and add exactly: `https://quizspill.github.io/__/auth/handler`
5. Click **Save**. Google says changes can take from a few minutes to a few hours to work.

## Keeping the copy up to date
Firebase recommends refreshing the copied files now and then, to pick up their fixes:
```
B=https://classquiz-646fe.firebaseapp.com/__/auth
curl -sf $B/handler -o __/auth/handler.html; curl -sf $B/iframe -o __/auth/iframe.html; curl -sf $B/links -o __/auth/links.html
for f in handler.js experiments.js iframe.js links.js; do curl -sf $B/$f -o __/auth/$f; done
```

## Undo
Set `authDomain` in `data.js` back to `"classquiz-646fe.firebaseapp.com"`. The popup goes back to the old address; nothing else changes.

## Showing the name "QuizSpill" instead
That needs Google's brand verification: a privacy policy page, proof of owning quizspill.github.io, then Google's review (a few days). Not done yet.
