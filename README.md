# Household Budget

A simple, free budget planner for one person or a whole household. Add your income and bills, and it shows what you spend each month, which bills each paycheck has to cover, and how much fun money is left. Sign in with Google to sync across devices and share a budget with someone else.

## Features

- **Monthly summary:** income, bills, savings and fun money per person, with a bar showing where the month's money goes
- **Paycheck view:** the bills due in each two-week pay period, and what's left from that check
- **Any bill schedule:** weekly, bi-weekly, monthly, quarterly or yearly, all converted to a monthly cost
- **Pause bills:** keep a bill on the list without counting it
- **Sharing:** invite someone by email, and you both see and edit the same budget live
- **Backups:** download your budget as a file and restore it anytime
- **Works on phones,** with a layout made for small screens

---

## Getting started

You can use the site right away with no account. Your budget is saved in that browser.

1. **Add your income** at the bottom of the page. Enter take-home pay per paycheck and how often you're paid. Add a line for each person who earns.
2. **Set your payday.** Under Settings, enter any date you were paid. Paydays are counted every 14 days from it.
3. **Set monthly savings,** if you put money aside before spending.
4. **Add your bills** with **Add bill**.

Want to look around first? On an empty budget, click **Try example bills**.

---

## Signing in

Click **Sign in with Google** in the top-right corner to save your budget to your account. You can then open it from any device.

- Signing in gives you your own budget, which only you can see until you share it.
- If you already set up a budget before signing in, a button offers to copy it into your account.
- The line under the title always says which budget you're looking at.

Click **Sign out** to go back to the budget saved in the browser.

---

## Sharing a budget

1. Sign in and click **Share**.
2. Type the other person's Google email and click **Share**.
3. The site can't send email itself, so it gives you an invite message. Use **Copy message** or **Open in email** to send it.
4. When they open the site and sign in with that email, they'll see a notice with **Join** and **No thanks** buttons.

Once they join, you both see the same budget, and changes show up for each other within a second or two. Everyone on a budget can edit it and invite others.

In the **Share** window you can also:
- rename the budget
- cancel an invite that hasn't been accepted
- remove someone from the budget (the owner can't be removed)
- **Leave** a budget someone else shared with you

If you're on more than one budget, a menu in the top-right corner switches between them.

---

## The summary

**Fun money each** is the big number. It's what each person has to spend per month after bills and savings, split evenly between everyone listed under Income.

| Total | What it means |
|---|---|
| Monthly income | All income, converted to a monthly amount |
| Monthly bills | Every active bill, converted to a monthly amount |
| Left after bills | Income minus bills |
| Fun money total | What's left after bills and savings, before it's split |

Notes appear under the totals when something needs a look: paused bills, active bills with no amount, or spending more than you earn.

---

## Paychecks

The gray section shows the next payday and the two weeks its check covers. Bills appear on the day they're charged, along with:

- **Combined paycheck:** all income for one pay period
- **Due from this check:** the total of the bills in those two weeks
- **Left after these bills:** what remains from the check

Use **The one after** to look ahead one pay period. Only monthly bills with a charge day appear here. Other bills still count in the monthly totals.

---

## Bills

| Field | What to enter |
|---|---|
| Name | For example, "Electric" |
| Category | Any label, such as Utilities, Debt or Subscriptions |
| Frequency | Weekly, Bi-Weekly, Monthly, Quarterly or Yearly |
| Amount | What you pay each time, not per month |
| Charge day | Day of the month it's charged, from 1 to 31. In shorter months, a later day falls on the month's last day. |
| Notes | Optional |

- **Search** finds bills by name, category or notes.
- **The filter menu** shows all bills, active ones or paused ones.
- **Edit** changes a bill. To delete one, click **Delete** in the editor and then click it again to confirm.
- **The Paused switch** keeps a bill on the list, grayed out, but leaves it out of every total. Flip it back to count it again.

### How amounts become monthly

| Frequency | Monthly amount |
|---|---|
| Weekly | amount × 52 ÷ 12 |
| Bi-Weekly | amount × 26 ÷ 12 |
| Monthly | amount |
| Quarterly | amount ÷ 3 |
| Yearly | amount ÷ 12 |

Income is converted the same way.

---

## Backups

Under **Backup** at the bottom of the page:
- **Download backup** saves the budget you're viewing as a `.json` file.
- **Restore from file** loads a backup. Its bills are added to the current budget, and its income is used if the budget has none yet.

Backups are also an easy way to move a budget between browsers or accounts.

---

## Privacy

- If you don't sign in, your budget never leaves your browser.
- A signed-in budget is stored in the site's database. Only you and the people you share it with can read it.
- Clearing your browser's data erases a budget that isn't signed in, so download a backup first.

## Built with

Plain HTML, CSS and JavaScript, hosted on GitHub Pages. Sign-in uses Firebase Authentication with Google, and saved budgets are stored in Cloud Firestore.
