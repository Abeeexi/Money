# Money (Sổ tiền)

A personal finance assistant for everyday Vietnamese users. Log spending the way you would text a friend, and see where your money goes and whether you should worry about it.

**[Try the live app](https://so-tien.onrender.com/)** · [Technical guide (Vietnamese)](./docs/technical-guide.md) · [Mobile app](./mobile/README.md)

> The app runs on a free server that sleeps when idle, so the first visit can take about a minute. The interface is in Vietnamese.

![Monthly overview with remaining money, saving goal, budgets and transactions](./docs/images/dashboard.png)

_Screenshots show sample data._

## What it does

- **Quick entry in plain Vietnamese.** `45k cơm tấm hôm qua` becomes a 45,000đ food expense dated yesterday. The reply shows what is left in that budget, with buttons to undo or change the category.
- **Budgets per category**, with alerts at 80% and when a limit is exceeded.
- **Monthly insights by user type.** Students, office workers and savers get different wording, advice and card order.
- **Saving goal.** Money set aside is tracked separately and does not count as spending.
- **Web and Android** on one REST API, with each user's data kept separate behind a login.

![Typing "45k cơm tấm hôm qua" and the assistant's reply](./docs/images/quick-entry.png)

## How it was built

This is a solo project by [Nguyen Tran Anh Bang](https://github.com/Abeeexi). I wrote the specs, made the product decisions, reviewed and tested the work, and deployed it. Claude Code wrote the code.

One example of learning from users: an early tester typed `ăn hủ tiếu 75k` and it came back uncategorized. About 60 Vietnamese dishes were added to the rules the same day.

## Architecture

| Layer | Responsibility |
|-------|----------------|
| [`src/data`](./src/data) | Cleans raw input: amounts such as `1,5tr` or `150.000đ`, Vietnamese dates, duplicates |
| [`src/logic`](./src/logic) | Rule engine: categories, budgets, monthly reports, saving goal |
| [`src/ai`](./src/ai) | Swappable AI provider, with output checks, a 15-second timeout and a rule-based fallback |
| [`src/api`](./src/api) | REST API and authentication |
| [`src/presentation`](./src/presentation) | Chat messages and dashboard cards for each user type |

The web page is in [`public`](./public) and the Flutter app is in [`mobile`](./mobile).

**Stack:** TypeScript, NestJS, Prisma, PostgreSQL, Jest, vanilla JavaScript, Flutter, Render and Neon.

## Current limits

- The AI layer runs on a **mock provider**: insights come from rules applied to the user's real numbers. No live AI model is connected yet.
- Password reset, password change and login rate limiting are not built yet.
- The Android app is a test build and is not on Google Play.

## Run it locally

You need Node.js 18+ and PostgreSQL 14+.

```bash
npm install
cp .env.example .env      # then set DATABASE_URL
npx prisma migrate dev
npm run dev               # http://localhost:3000
```

Run the 382 backend tests with `npm test`. API routes, business rules and deployment steps are in the [technical guide](./docs/technical-guide.md).
