# AkumaTopup Google sign-in

Google sign-in is optional for customers. It does not grant admin access, link Telegram accounts, or expose previous orders. Customers can still check out as guests.

## Google Auth Platform

1. Select or create a project in [Google Cloud](https://console.cloud.google.com/). In [Branding](https://console.cloud.google.com/auth/branding), choose **Get started** if prompted. Use **AkumaTopup**, a monitored support email and developer contact. For the live site use `https://akumatopup.com`, `https://akumatopup.com/privacy-policy` and `https://akumatopup.com/Terms-of-service`. Add `akumatopup.com` to authorized domains and complete domain verification if requested.
2. Choose **External** for public customers in [Audience](https://console.cloud.google.com/auth/audience). Add your test email while testing. In [Data Access](https://console.cloud.google.com/auth/scopes) use only OpenID, email and profile.
3. Open [Clients](https://console.cloud.google.com/auth/clients), click **Create client**, select **Web application** and add the applicable **Authorized redirect URI** below. Use separate clients for local development and production. This server flow does not need an authorized JavaScript origin.

| Environment | PUBLIC_APP_URL | Authorized redirect URI |
| --- | --- | --- |
| Local | http://localhost:3000 | http://localhost:3000/auth/google/callback |
| Live | https://akumatopup.com | https://akumatopup.com/auth/google/callback |

## Server settings

Put the following in the local project root's `.env.local`. On your hosting platform set the corresponding production values in the server environment. Use a different random secret per environment. Keep it stable across all instances.

```dotenv
PUBLIC_APP_URL=http://localhost:3000
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
CUSTOMER_SESSION_SECRET=
```

Copy the web client's ID and secret from Google. Generate the customer session secret locally with `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`. Do not publish these secrets, put them in NEXT_PUBLIC variables or commit them. Keep the existing NEXT_PUBLIC_BASE_URL aligned with the public site URL.

Restart `npm run dev` or redeploy the server. Open the mobile menu at `/order` and sign in. Verify the name and email after returning to the same page, then click **ចាកចេញ** and reopen the menu. Check cancellation too. When ready, publish the app in **Audience** and complete any required verification before opening it to customers.

- For `redirect_uri_mismatch`, match scheme, host, port, path and capitalization exactly. Do not add a trailing slash or switch between www and the bare domain.
- If the button reports unavailable, check all four server settings and restart. A custom reverse proxy must preserve the public origin. Use the configured hostname in your browser.
- This implementation uses an encrypted HttpOnly customer cookie for seven days and a temporary login cookie for ten minutes. It stores no Google access or refresh tokens. Signing out clears this site's cookies for the Google login flow and customer session.
- [Google OpenID Connect](https://developers.google.com/identity/openid-connect/openid-connect) · [OAuth consent setup](https://developers.google.com/workspace/guides/configure-oauth-consent) · [Official G asset and button guidelines](https://developers.google.com/identity/branding-guidelines)
