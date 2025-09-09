# Security Policy

## Supported Versions

| Version | Supported |
|---------|-----------|
| 1.x.x   | Yes       |

## Reporting a Vulnerability

If you discover a security vulnerability, please report it responsibly:

1. Do NOT open a public issue
2. Email security concerns to the maintainer via GitHub
3. Include steps to reproduce if possible

We will respond within 48 hours and work with you to resolve the issue.

## Security Considerations

Intel Hub aggregates data from external APIs and displays it in a dashboard. API keys are stored in environment variables and never exposed to the client. All external requests go through the server-side proxy. Input validation is applied to search queries and filter parameters to prevent injection.
