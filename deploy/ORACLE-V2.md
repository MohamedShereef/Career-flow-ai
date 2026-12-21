# CareerFlow v2 on Oracle Always Free

v2 applies from your own Chrome: the server finds and scores jobs, writes tailored CVs and cover letters,
and the CareerFlow extension fills the employer's form in your browser. You tick any consent box,
pass any robot check and press Submit yourself. The server never opens an employer's site.

## One-time setup (about 20 minutes, no SSH needed)

1. Oracle Cloud console → Compute → Instances → **Create instance**.
2. Image: **Canonical Ubuntu 24.04**. Shape: **Ampere VM.Standard.A1.Flex**, 2 OCPU, 12 GB memory
   (the Always Free allowance). Keep the public IP on.
3. Open `deploy/cloud-init-v2.sh`, fill in `OWNER_EMAIL`, `SIGNUP_EMAILS` and, if you have it, `OPENAI_API_KEY`.
4. Advanced options → Management → **Paste cloud-init script** → paste the whole file → **Create**.
5. After about 15 minutes open `http://<public-ip>/_diag/` to see the status, then `https://<public-ip>.sslip.io`
   and create your account with the email you put in `OWNER_EMAIL`.

The server checks the `v2` branch every 5 minutes and deploys new commits whose CI passed.
A nightly database backup keeps the last 14 days on the server.

## Limits to know

- Always Free A1 is 2 OCPU and 12 GB in total. Another A1 server in the same account shares it.
- Oracle may reclaim an Always Free server that stays under 20% CPU, network and memory use for 7 days.
