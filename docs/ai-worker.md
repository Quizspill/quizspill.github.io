# Setting up QuizSpill's AI helper (Cloudflare Worker)

## What you are making
The AI Quiz Maker sends its requests to a small program on Cloudflare called a **Worker**. The Worker:
1. only answers the QuizSpill site (https://quizspill.github.io),
2. checks the teacher's normal QuizSpill sign-in, and that their account is a teacher account,
3. asks the AI model (Llama 3.3 70B on Cloudflare Workers AI) to write the quiz and sends the answer back.

- **Cost: nothing.** The free plan gives 10,000 "neurons" a day (about 30 quizzes for the whole school). When they run out, the AI simply stops until 00:00 UTC. Cloudflare can't charge you: you never give it a card.
- **No API key.** The Worker reaches the AI through a "binding" (a built-in connection inside your Cloudflare account), so there is no secret key to copy, leak or paste anywhere.
- **Time:** about 15 minutes, once.

The code is `ai-worker/worker.js` in this repo. Its tests: `node --test ai-worker/worker.test.mjs`. The same file was run in Cloudflare's own engine (workerd, through Miniflare) before this guide was written.

## Before you start
- **Who should own the account?** Whoever signs up owns the Worker. If you might leave the school or lose the email, use an email you'll keep, or a school address the school can recover. Moving a Worker to another account later means redoing this guide (about 15 minutes). That's the only hard-to-undo choice here.
- Use a computer, not a phone: the code editor is much easier on a big screen.
- Have the file `ai-worker/worker.js` open, so you can copy all of it. On GitHub: open the file, then click the **Copy raw file** button (two overlapping squares, top right of the code).

Cloudflare sometimes renames buttons. If a name below doesn't match exactly, look for the closest one. Every step ends with **You should see**, so you can tell you're in the right place.

---

## Step 1: Make a free Cloudflare account
1. Go to **https://dash.cloudflare.com/sign-up/workers-and-pages**.
2. Enter your email and a password, then click **Sign up**.
3. Open your email, find the message from Cloudflare, and click the link to **verify your email**.
4. If Cloudflare asks what you want to do or offers plans, choose the **Free** option, or skip. **Never add a payment card.**
5. If it asks you to **add a domain or website, skip it**. We don't need one.

**You should see:** the Cloudflare dashboard, with a menu down the left side.

## Step 2: Create the Worker
1. In the left menu, click **Workers & Pages**. It may be inside a group called **Compute** or **Compute (Workers)**; click that group to open it.
2. **If Cloudflare asks you to pick a workers.dev subdomain**, type a short name, such as `quizspill`, and confirm. This becomes part of the Worker's address. It is shown to anyone using the site, so keep it plain.
3. Click the blue **Create** button (it may say **Create application**).
4. Choose **Start with Hello World!** If you see tabs for **Workers** and **Pages**, stay on **Workers**. Don't pick Pages, and don't pick "Import a repository".
5. Click **Get started** if it appears.
6. In the name box, replace the made-up name with: `quizspill-ai`
7. Click **Deploy**.

**You should see:** a "Success" or "Your project is deployed" page with an address ending in **.workers.dev**, and buttons such as **Edit code** and **Continue to project**.

## Step 3: Paste QuizSpill's code
1. Click **Edit code**. If you already left that page, go to **Workers & Pages**, click **quizspill-ai**, then click **Edit code** (top right, or under the `</>` icon).
2. A code editor opens. The left side lists one file (`worker.js` or similar); the middle shows its "Hello World" code.
3. Click inside the code, select all of it (**Ctrl+A**, or **Cmd+A** on a Mac), and press **Delete**. The file must be completely empty.
4. Paste the whole of `ai-worker/worker.js` (**Ctrl+V** / **Cmd+V**). It starts with `/* QuizSpill AI helper` and ends with a closing `}`. Check you got the top and the bottom.
5. Click the blue **Deploy** button at the top right of the editor. If a box pops up, click **Deploy** again to confirm. (Don't use **Save** from the arrow menu next to Deploy: that only saves a draft.)

**You should see:** a "Deployed" or "Version deployed" message. The preview panel on the right may show `{"error":"origin",...}`. **That is correct:** the Worker refuses anything that isn't the QuizSpill site, including Cloudflare's own preview.

If it shows red error lines instead, you probably missed part of the file. Select all, delete, and paste again.

## Step 4: Connect the AI (the "binding")
1. Leave the editor (the back arrow or the Worker's name at the top left) to get back to the **quizspill-ai** page.
2. Click the **Bindings** tab. It's in the row of tabs: Overview, Metrics, Deployments, **Bindings**, Settings...
3. Click **Add binding**.
4. In the list of types, choose **Workers AI**, then click **Add binding** (or **Next**).
5. In the **Variable name** box, type exactly **`AI`**: two capital letters, nothing else.
6. Click **Add binding** (or **Save**). If Cloudflare asks to deploy, say yes.

**You should see:** the Bindings tab listing one binding: type **Workers AI**, name **AI**.

The capital letters matter. `ai` or `Ai` will not work: QuizSpill will then say "The AI could not answer right now" every time.

## Step 5 (recommended): A daily limit for each teacher
Without this, one account could use up the whole school's daily allowance. With it, each teacher account gets at most **40 AI requests a day**. Making one quiz takes about 2 to 4 requests (the chat plus the quiz itself).

**5a. Make a storage box (a "KV namespace")**
1. In the left menu, open **Storage & Databases** and click **Workers KV** (it may just say **KV**).
2. Click **Create instance** (it may say **Create** or **Create namespace**).
3. Name it `quizspill-ai-limits` and click **Create**.

**You should see:** `quizspill-ai-limits` in the list.

**5b. Connect it to the Worker**
1. Go to **Workers & Pages**, click **quizspill-ai**, then open the **Bindings** tab.
2. Click **Add binding** and choose **KV namespace**.
3. In **Variable name**, type exactly **`LIMITS`** (all capitals).
4. In the namespace dropdown, choose **quizspill-ai-limits**.
5. Click **Add binding**. Deploy if asked.

**You should see:** two bindings: **AI** (Workers AI) and **LIMITS** (KV namespace).

The box only stores a counter per teacher per day: a random account ID and a number, such as `2026-12-08:Xk29…` = `3`. It never stores names, emails or quiz text. Each counter deletes itself after 2 days.

## Step 6: Copy the Worker's address and send it to Claude
1. On the **quizspill-ai** page, find its address: it's on the **Overview**, or under **Settings**, then **Domains & Routes**. It looks like:
   `https://quizspill-ai.YOURNAME.workers.dev`
2. Quick check: open a new browser tab and go to that address with **`/ping`** on the end, for example `https://quizspill-ai.quizspill.workers.dev/ping`.
   **You should see:** `{"error":"origin","message":"This AI helper only works from QuizSpill."}`. That's the right answer: the Worker is running and refuses everything except QuizSpill.
3. Send the address (without `/ping`) to Claude. Claude puts it in `AI_URL` in `data.js`, runs the tests, and waits for you to say "push".

## Step 7: Test it on the real site (after the push)
1. Wait about a minute after the push for GitHub Pages to update, then open https://quizspill.github.io and sign in as a **teacher**.
2. Open **Quiz Maker**, then **AI Quiz Maker**. The badge at the top should say **AI ready**.
3. Ask for something small, such as "5 easy questions about the water cycle".
4. Check it on a **school computer on the school network**. If the badge says **AI unreachable** there but works at home, the school filter is blocking it: send IT the address from step 6 and ask them to allow `*.workers.dev`, or just that one address.
5. Log in as a **student** and check that the Quiz Maker isn't offered. If a student somehow calls it, the Worker answers "Only teacher accounts can use the AI."

---

## If something goes wrong
| What you see in QuizSpill | What it means | Fix |
|---|---|---|
| **AI not set up yet** | `AI_URL` in `data.js` is still empty | Send Claude the address from step 6 |
| **AI unreachable** | The browser can't reach the Worker | Check the `/ping` test in step 6. At school, it's the filter: ask IT to allow the address |
| "Please sign in to QuizSpill again." | The sign-in check failed | Sign out and back in. If it keeps happening, tell Claude |
| "Only teacher accounts can use the AI." | That account isn't marked as a teacher | Use a teacher account |
| **AI limit reached today** ("today's free limit for the school" or "You have used today's AI allowance") | The school's daily free amount, or this teacher's 40, is used up | Wait until 00:00 UTC (7 pm US Eastern, 4 pm US Pacific; an hour later in daylight saving time), or use the Manual Question Maker |
| "The AI could not answer right now. Try again in a minute." every time | The `AI` binding is missing or misspelled (if it only happens now and then, Cloudflare is just busy) | Redo step 4 and check the name is exactly `AI` |

## See how much is used
- In the Cloudflare dashboard, the left menu has **AI**, then **Workers AI**. It shows today's neurons used out of the free 10,000.
- The Worker's **Metrics** tab shows how many requests came in and how many failed.

## Optional settings
On **quizspill-ai**, go to **Settings**, then **Variables and Secrets**, then **Add**. Choose type **Text**, enter the name and value, then **Deploy**.

| Name | What it does | Default |
|---|---|---|
| `DAILY_LIMIT` | AI requests per teacher per day (needs step 5) | `40` |
| `EXTRA_ORIGINS` | More site addresses allowed to use the Worker, separated by commas. Only for testing | none |
| `MODEL` | A different Workers AI model. `@cf/meta/llama-3.1-8b-instruct-fp8` allows about 200 quizzes a day but writes weaker ones | `@cf/meta/llama-3.3-70b-instruct-fp8-fast` |

## Updating the Worker later
When Claude changes `ai-worker/worker.js`: open **quizspill-ai**, click **Edit code**, select all, delete, paste the new file, and click **Deploy**. The bindings and settings stay as they are.
