# 4. Request limits

## Context

The API is public and has no login, so anyone can call it as often as they want. My AWS account is on the free plan. AWS closes it when the credits are used up.

## Decision

- The main limit is the quota of my AWS account: 10 requests at the same time and at most 100 per second, for all visitors together.
- The API also has its own limit of 60 requests per minute for one IP address. After that it answers with a 429 error and a `Retry-After` header.
- The API uses the address that AWS reports for the connection. It ignores `X-Forwarded-For`, because a client can write anything in it.
- The web app calls the API from the browser. If its server did that, all visitors would share one address and one limit.
- There is nothing in front of Lambda. CloudFront has a free plan with a firewall, but not for accounts on the free AWS plan. The normal prices would use up my credits.

## What this does not stop

- Lambda can run 10 copies of the API, and each one counts on its own. So one address can send up to 600 requests per minute. A new copy starts from zero.
- An attack from many addresses never reaches the limit for one address.
- One person can use all 10 places. Then the other visitors get a 429 error from Lambda. It has no CORS headers, so the web app only sees that the request failed.
- A long attack can use up the credits, and then the API is gone.
