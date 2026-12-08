# Setting up QuizSpill's AI helper (Cloudflare Worker)

The AI Quiz Maker sends its requests to a small program called a Worker, which runs on Cloudflare's free plan. The Worker:
- checks that the request comes from the QuizSpill site,
- checks the teacher's QuizSpill sign-in (the Firebase sign-in token), and that their profile says teacher,
- asks the AI model (Llama 3.3 70B on Cloudflare Workers AI) and sends back the answer.

No API key is needed: the Worker reaches the AI through a "binding" inside the same Cloudflare account. It costs nothing. When the free daily limit runs out, the AI stops until midnight UTC; Cloudflare never charges a free account.

The code is `ai-worker/worker.js`. Its tests: `node --test ai-worker/worker.test.mjs`.

## One-time setup (about 10 minutes)

### 1. Make a free Cloudflare account
1. Go to https://dash.cloudflare.com/sign-up and sign up with an email and password.
2. Confirm the email Cloudflare sends.
3. Don't add a payment method. Don't add a website or domain: skip any step that asks for one.

### 2. Create the Worker
1. In the Cloudflare dashboard, open **Workers & Pages** in the left menu (it can sit under **Compute**).
2. Click **Create**, then pick **Start with Hello World!** (a Worker, not Pages).
3. Name it `quizspill-ai` and click **Deploy**.
4. Click **Edit code**.
5. Delete everything in the editor, then paste the whole of `ai-worker/worker.js`.
6. Click **Deploy** (top right).

### 3. Connect the AI to the Worker
1. Go back to the Worker's page (`quizspill-ai`) and open the **Bindings** tab.
2. Click **Add binding**, choose **Workers AI**, and set the variable name to exactly `AI`.
3. Save. (If it asks, deploy again.)

### 4. Optional: a per-teacher daily limit
Without this step, the only limit is the school-wide free daily allowance. With it, each teacher account gets at most 40 AI requests a day, so one account can't use up everyone's allowance.
1. In the left menu, open **Storage & Databases**, then **KV**. Click **Create** and name it `quizspill-ai-limits`.
2. Back on the Worker, **Bindings** tab, **Add binding**, choose **KV namespace**, set the variable name to exactly `LIMITS`, and pick `quizspill-ai-limits`.
3. Save and deploy.

### 5. Send the Worker's address
1. On the Worker's page, copy its address. It looks like `https://quizspill-ai.<your-name>.workers.dev`.
2. Check it: open that address with `/ping` on the end in a browser. It should show a message starting `{"error":"origin"` saying it only works from QuizSpill. That is correct: it means the Worker is running and refuses other sites.
3. Send the address to Claude, who sets `AI_URL` in `data.js`.

## Settings (optional, under the Worker's Settings, Variables)
| Name | What it does | Default |
|---|---|---|
| `DAILY_LIMIT` | AI requests per teacher per day (needs `LIMITS`) | 40 |
| `EXTRA_ORIGINS` | More site addresses allowed to use the Worker, comma separated (for testing) | none |
| `MODEL` | A different Workers AI model | `@cf/meta/llama-3.3-70b-instruct-fp8-fast` |

## How much it allows
- Cloudflare's free plan gives 10,000 "neurons" a day for the whole account. One quiz uses about 300 to 400, so roughly 30 quizzes a day for the whole school.
- A smaller model, `@cf/meta/llama-3.1-8b-instruct-fp8`, allows about 200 a day but writes weaker quizzes.
- Cloudflare's dashboard shows today's use under **AI**, **Workers AI**.

## Updating the Worker later
Open the Worker, **Edit code**, paste the new `ai-worker/worker.js`, **Deploy**. The bindings stay.
