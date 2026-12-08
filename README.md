# Household Budget

A shared budget for Dakota and Alex. It shows what you spend each month, which bills each paycheck has to cover, and how much fun money each of you has left. Anything one of you changes shows up for the other right away, on any device.

*(Setting the site up or moving it somewhere else? See [SETUP.md](SETUP.md).)*

---

## Signing in (or not)

**Anyone can use the site without signing in.** The budget is saved in that browser only, so it won't appear on other devices, and clearing the browser's data erases it. New visitors start with an empty budget and can click **Try example bills** to see how it works.

**Sign in with Google** (top-right) to save the budget to your account instead:

| Who signs in | What they see |
|---|---|
| Dakota or Alex | The shared household budget. Changes show up for both of you. |
| Anyone else | Their own private budget, synced across their devices. Nobody else can see it. |

The line under the title always says which budget you're looking at. To go back to the browser-only budget, click **Sign out**.

**Moving a browser-only budget into your account:** sign in. If your account's budget is empty, a button offers to copy over the bills saved in that browser.

---

## The summary at the top

**Fun money each** is the big number. It's what each of you has to spend per month after bills and savings.

The bar under it shows where the month's income goes: bills, savings, and each person's fun money.

Beside it are four totals:

| Total | What it means |
|---|---|
| Monthly income | Both paychecks, converted to a monthly amount |
| Monthly bills | Every active bill, converted to a monthly amount |
| Left after bills | Income minus bills |
| Fun money total | What's left after bills **and** savings, before it's split between you |

Notes appear under the totals when something needs a look:
- **Paused bills not counted.** How many bills are paused and how much they'd add per month.
- **Active bill has no amount.** A bill is counted but has no dollar amount yet, so your totals are too low.
- **Bills and savings are more than income.** You're overspending for the month.

---

## Paychecks

The gray section shows the next payday and the two weeks it covers. Paydays come every other Friday.

- Each day of the two weeks is a box. Bills appear on the day they're charged.
- **Combined paycheck** is both of your checks together.
- **Due from this check** is the total of the bills in those two weeks.
- **Left after these bills** is what remains from this paycheck.

Tap **The one after** to look ahead to the following paycheck, and **Next check** to go back.

On a phone, this section shows a simple list of dates and bills instead of the boxes.

Only **monthly** bills with a charge day show up here. Quarterly, yearly and bi-weekly bills, like Trash, Crunchyroll or Lawn Care, aren't tied to a paycheck. They're still counted in the monthly totals at the top.

---

## Bills

The bills list is sorted by the day of the month each bill is charged.

**Find a bill:** type in the search box. It matches the name, category or notes.

**Show only some bills:** use the menu next to the search box to show all bills, active ones or paused ones.

**Add a bill:** click **Add bill** and fill in:
- **Name**, such as "Spotify"
- **Category**, such as Utilities, Debt or Home. You can pick one you've used before or type a new one.
- **Frequency:** Weekly, Bi-Weekly, Monthly, Quarterly or Yearly
- **Amount:** what you pay each time, not per month
- **Charge day:** the day of the month it comes out, from 1 to 31. For a day the month doesn't have, like the 31st in a 30-day month, the bill lands on the last day.
- **Notes**, which are optional

**Change or delete a bill:** click **Edit** on its row. To delete, click **Delete** and then click it again to confirm.

### Pausing a bill

Use the **Paused** switch on a bill's row for something you're not paying right now, like a canceled subscription you might restart. A paused bill:
- stays in the list, grayed out and crossed out
- keeps its amount and details
- isn't counted in the monthly totals, fun money or paychecks

Flip the switch back to start counting it again.

### What the columns mean

| Column | Meaning |
|---|---|
| Amount | What you pay each time it's charged |
| Per month | That amount converted to a monthly cost |
| Paid from | The payday whose check covers this bill's next charge (monthly bills only) |

On a phone, frequency, charge day and payday appear in small text under each bill's name.

---

## Income and settings

At the bottom of the page:

- **Income:** each person's take-home pay per paycheck and how often you're paid. Change a number and everything updates. Use **Add income** for a new source, or **Remove** (click twice) to take one away.
- **Monthly savings:** how much you set aside each month before splitting fun money.
- **A past payday:** any date you were paid. The site counts every 14 days from it to find your paydays. Only change it if your pay schedule shifts.

Fun money is split evenly between everyone listed under Income.

---

## How amounts are converted to monthly

| Frequency | Monthly amount |
|---|---|
| Weekly | amount × 52 ÷ 12 |
| Bi-Weekly | amount × 26 ÷ 12 |
| Monthly | amount |
| Quarterly | amount ÷ 3 |
| Yearly | amount ÷ 12 |

Income uses the same conversion, so a bi-weekly check of $1,300 counts as about $2,816.67 a month.

---

## Backups

Under **Backup** at the bottom of the page:
- **Download backup** saves the budget you're looking at as a `.json` file.
- **Restore from file** loads a backup file back in. Its bills are **added** to the current budget, and its income is used only if the budget has none yet.

A backup is also how you move a budget from one place to another, such as from one browser to another without signing in.

---

## Good to know

- **Changes save automatically.** There's no Save button except in the bill editor.
- **Both of you can edit at the same time.** The latest change wins, and the other person sees it within a second or two.
- **Works on a phone.** You can add the page to your home screen so it opens like an app.
- **The Excel file isn't connected.** Updating `Expense Tracker.xlsx` won't change the site, and changes on the site won't change the file. Use the site as your main copy.
