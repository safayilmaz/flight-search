# 1. Hosting

## Context

This is a portfolio project, so hosting has to be free or almost free. I also want to keep the setup small, so the API should run without a container.

I also wanted to get some hands-on experience with AWS.

## Decision

- The web app runs on Vercel. Vercel makes Next.js, so there is almost nothing to set up.
- The API runs on AWS Lambda. It has a ready .NET 10 runtime and a million free requests every month.
- The API gets its address from a Lambda function URL. API Gateway has better rate limits, but it costs money later and needs more setup.
- The database will run on Supabase. I use it only as a PostgreSQL server.

The AWS resources are in two CloudFormation templates in `infra/`. GitHub Actions deploys the API from `main` after all checks pass. It signs in with OpenID Connect, so there is no AWS key in GitHub.

## Consequences

- After a quiet time the first request is slow, because Lambda has to start the API.
- My account can handle 10 requests at the same time, for all visitors together. More requests get a 429 error.
- The free AWS plan ends after six months. Then I have to pay for the account or lose the API.
- Supabase pauses a free project after a week with little activity. I have to restore it by hand.
