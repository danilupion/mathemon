# ADR-0004: Signing in

- **Status:** Accepted
- **Date:** 2026-12-28

## Context

The account is an adult's; children never have one. An email and a password would need a mail server to confirm
addresses and to recover passwords, and four kinds of email, before anyone could practise.

## Decision

- **Google is the only way in, for now.** The app keeps no password and sends no email.
- **It asks Google for an address and nothing more** (`openid email`). The name and the picture that come anyway aren't
  stored, and neither are Google's tokens: nothing is asked of Google after signing in.
- **An account is its number at Google**, not its address, which can change or become someone else's.
- **Only the sign-up page makes accounts.** There an adult says they are one and has the privacy page at hand. Signing in
  with a Google that has no account says so, instead of making an empty family.
- **Deleting the account asks for Google again** in the ten minutes before, and for a word to be typed.
- **Google's own address is only reached by the API.** The browser goes there and comes back; no page loads anything of
  Google's.

## Options considered

- **Email and password, as first built:** no third party, but a mailbox to run, and most of the sign-in code.
- **Both:** all the cost of the first, for the families without a Google account. Better Auth can add it later, and the
  tables already have room.

## Consequences

- A family without a Google account can't use Mathemon.
- Google knows which adults have an account and when they sign in; never anything about the children. The privacy page
  says it.
- On a tablet where the adult's Google is open, Google may not ask for its password again, so deleting is protected from
  a slip, not from a determined child.
- Whoever loses their Google account loses their way in: there's no other.
- A deployment needs an OAuth client of its own, whose redirect address is `<origin>/api/auth/callback/google`.
