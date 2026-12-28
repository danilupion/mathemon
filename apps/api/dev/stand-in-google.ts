import { createHash, randomUUID } from 'node:crypto';

const TOKEN_ENDPOINT = 'https://oauth2.googleapis.com/token';

export interface Person {
  email: string;
  /** Google's number for the account, which stays when its address changes; each address has its own unless told. */
  subject?: string;
  verified?: boolean;
}

interface Grant extends Person {
  clientId: string;
  redirectUri: string;
  challenge: string;
}

const encode = (value: unknown): string => Buffer.from(JSON.stringify(value)).toString('base64url');

/**
 * Google's part in signing in, for development and the tests: it says who came, without asking for proof. Only the
 * API's `dev` folder has it, which no image includes. What the API must send is checked as Google does.
 */
export const createStandInGoogle = () => {
  const grants = new Map<string, Grant>();

  /** What Google does once the person agrees: the address it sends them back to. */
  const approve = (authorization: URL, person: Person): string => {
    const asked = authorization.searchParams;
    const need = (name: string): string => {
      const value = asked.get(name);
      if (!value) {
        throw new Error(`The authorization request has no ${name}`);
      }
      return value;
    };
    if (need('response_type') !== 'code' || need('code_challenge_method') !== 'S256') {
      throw new Error('Not the authorization request the API makes');
    }
    const code = randomUUID();
    const redirectUri = need('redirect_uri');
    grants.set(code, {
      ...person,
      clientId: need('client_id'),
      redirectUri,
      challenge: need('code_challenge'),
    });
    return `${redirectUri}?${new URLSearchParams({ code, state: need('state') }).toString()}`;
  };

  /** And when they don't. */
  const refuse = (authorization: URL): string =>
    `${authorization.searchParams.get('redirect_uri')}?${new URLSearchParams({
      error: 'access_denied',
      state: authorization.searchParams.get('state') ?? '',
    }).toString()}`;

  /** A code for who it stands for: once, and only for whoever asked. */
  const exchange = (sent: URLSearchParams): Response => {
    const code = sent.get('code') ?? '';
    const grant = grants.get(code);
    grants.delete(code);
    const challenge = createHash('sha256')
      .update(sent.get('code_verifier') ?? '')
      .digest('base64url');
    if (
      grant?.challenge !== challenge ||
      grant.clientId !== sent.get('client_id') ||
      grant.redirectUri !== sent.get('redirect_uri') ||
      !sent.get('client_secret')
    ) {
      return Response.json({ error: 'invalid_grant' }, { status: 400 });
    }
    const { email, subject = createHash('sha256').update(email).digest('hex').slice(0, 21) } =
      grant;
    // The name and the picture come though nobody asked for them, so the tests see that they aren't kept.
    const claims = {
      iss: 'https://accounts.google.com',
      aud: grant.clientId,
      sub: subject,
      email,
      email_verified: grant.verified ?? true,
      name: 'Nombre Que No Se Guarda',
      picture: 'https://example.test/picture.png',
    };
    return Response.json({
      access_token: `access-${code}`,
      id_token: `${encode({ alg: 'none' })}.${encode(claims)}.stand-in`,
      token_type: 'Bearer',
      expires_in: 3599,
      scope: 'openid email',
    });
  };

  /** `fetch`, with the stand-in answering for Google's token endpoint. */
  const answering =
    (real: typeof fetch): typeof fetch =>
    async (input, init) => {
      const url = input instanceof Request ? input.url : input.toString();
      if (url !== TOKEN_ENDPOINT) {
        return real(input, init);
      }
      return exchange(new URLSearchParams(await new Request(input, init).text()));
    };

  return { approve, refuse, answering };
};
