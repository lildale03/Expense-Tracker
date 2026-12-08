# Household Budget

A simple, free budget planner for one person or a whole household. Add your income and bills, and it shows what you spend each month, which bills each paycheck has to cover, and how much fun money is left. Sign in with Google to sync across devices and share a budget with someone else.

## Features

- **Monthly summary:** income, bills, savings and fun money per person, with a bar showing where the month's money goes
- **Bill calendar:** a month view of every bill and payday, with what each paycheck covers and what's left from it
- **Separate pay schedules:** each person can be paid weekly, bi-weekly or monthly on their own days
- **Any bill schedule:** weekly, bi-weekly, monthly, quarterly or yearly, all converted to a monthly cost
- **Pause bills:** keep a bill on the list without counting it
- **Sharing:** invite someone by email, and you both see and edit the same budget live
- **Backups:** download your budget as a file and restore it anytime
- **Works on any screen:** phone, tablet, laptop or a large monitor
- **Light and dark mode:** follows your device's setting, or pick one with the button at the top

---

## Getting started

You can use the site right away with no account. Your budget is saved in that browser.

1. **Add your income** at the bottom of the page: one entry per person or paycheck, with take-home pay, how often it comes, and which day.
2. **Set monthly savings,** if you put money aside before spending.
3. **Add your bills** with **Add bill**.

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

## Bill calendar

The calendar shows the whole month. Each bill appears on the day it's charged, and each payday is marked in yellow with the name of who gets paid.

- Use **‹ Prev** and **Next ›** to change months, and **Today** to come back. Today's date is circled.
- Under the calendar, **Paychecks this month** has a card for each payday. It shows who was paid and how much, plus the bills due before the next payday, their total, and what's **Left**. If that payday doesn't cover those bills, the card says **Short** in red.
- Click a card or a yellow **Payday** tag to highlight the days that paycheck covers.
- Click a bill on the calendar to edit it.

On a phone, each day shows the total due that day, and a list underneath gives every payday and bill in date order.

Only monthly bills with a charge day appear on the calendar. Quarterly, yearly and bi-weekly bills still count in the monthly totals.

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

## Income and settings

Each income entry has its own schedule, so people paid on different schedules can share a budget.

| How often | You choose |
|---|---|
| Weekly | The day of the week, such as Friday |
| Bi-Weekly | Any recent payday. It repeats every 14 days from there. |
| Monthly | The day of the month. In shorter months, a later day falls on the month's last day. |
| Quarterly / Yearly | One payday. It repeats every 3 or 12 months. |

Under each entry you'll see its schedule and next payday, such as "Paid every other Friday · next Fri, Dec 11". Enter **Per paycheck** as the take-home amount of a single paycheck. Use **Add income** for another person or job, and **Remove** (click twice) to delete one.

**Monthly savings** is set aside before fun money is split. Fun money is split evenly between everyone listed under Income.

### Which paycheck pays a bill

A bill is paid from the most recent payday on or before its charge date. The **Paid from** column in the bills list shows which paycheck that is, for example "Dec 11 check".

---

## Backups

Under **Backup** at the bottom of the page:
- **Download backup** saves the budget you're viewing as a `.json` file.
- **Restore from file** loads a backup. Its bills are added to the current budget, and its income is used if the budget has none yet.

Backups are also an easy way to move a budget between browsers or accounts.

---

## Light and dark mode

The site starts out matching your device's light or dark setting. Use the **Light** / **Dark** button in the top bar to switch. The site remembers your choice on that device.

---

## Privacy

- If you don't sign in, your budget never leaves your browser.
- A signed-in budget is stored in the site's database. Only you and the people you share it with can read it.
- Clearing your browser's data erases a budget that isn't signed in, so download a backup first.

## Built with

Plain HTML, CSS and JavaScript, hosted on GitHub Pages. Sign-in uses Firebase Authentication with Google, and saved budgets are stored in Cloud Firestore.
