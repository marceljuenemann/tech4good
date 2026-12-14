# Form backend

`forms.php` receives every form on the website and emails it to us with PHP's `mail()`. It's one PHP file with no dependencies (PHP 7.4 or newer), uploaded by hand to our goneo web space, separately from the website on GitHub Pages.

## What it does

1. Answers with CORS headers for the origins in `ALLOWED_ORIGINS` (techforgood.london and `http://localhost:4321`), and refuses requests sent from other websites.
2. Checks the spam trap: if the hidden `website` field is filled in, it answers "ok" and drops the submission.
3. Trusts the browser for the rest (it has already checked the required fields). It only checks that there's a `form` name, length limits and that email addresses are valid.
4. Sends the email the site built (`_subject`, `_body`, `_reply_to`, see `website/src/lib/form-email.ts`) with our subject prefix and Reply-To set to the sender, so you can answer straight from your inbox. Without JavaScript it builds a simpler email from the raw field names.
5. Answers with JSON (`{"ok": true}` or `{"ok": false, "error": "..."}`, status 4xx/5xx) for the site's script, or a small "Thanks, your message was sent" page with a link back to the form for a plain form post.

It doesn't store anything: each submission only exists as the email.

## Setting it up

1. Fill in the constants at the top of `forms.php`:
   - `RECIPIENT`: who gets the emails.
   - `SENDER`: an **existing mailbox on a domain hosted at goneo**. goneo only sends `mail()` with such a sender (passed as `-f`).
2. Upload it to the goneo web space, e.g. as `forms.php` in the web root.
3. Check it works:

   ```sh
   curl -i https://your-host.example/forms.php \
     -H 'Accept: application/json' -H 'Origin: http://localhost:4321' \
     --data-urlencode form=contact --data-urlencode name='Test' \
     --data-urlencode email=you@example.org --data-urlencode message='Hello from curl'
   ```

   You should get `{"ok":true}` and the email. If it says `{"ok":false}` with status 500, `mail()` failed: check the sender mailbox exists, and the PHP error log.
4. Set `formEndpoint` in `website/src/config.ts` to the script's URL. This turns off the site's dummy mode, in which forms only print the email to the browser console.

## Testing locally

Point `mail()` at a script that writes the email to a file instead of sending it:

```sh
printf '#!/bin/sh\ncat >> /tmp/mails.txt\n' > /tmp/fake-sendmail && chmod +x /tmp/fake-sendmail
php -d sendmail_path=/tmp/fake-sendmail -S localhost:8099
```
