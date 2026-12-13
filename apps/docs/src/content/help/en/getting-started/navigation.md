# Page navigation

After you sign in, the main product areas remain available in the top navigation. Start by learning these entries, then open the page that matches what you want to do.

## Open a main page

The top navigation contains these entries:

| Page | What to use it for |
| --- | --- |
| Research | Read data, run code, inspect charts and consult the assistant in a research document |
| Factors | Review grouped factor performance, returns, and saved research reports |
| Strategy | Write or generate a strategy, set backtest parameters, run it, and inspect the result |
| Valuation | Review index valuation levels and their historical positions |
| Help | Read product instructions and introductory quantitative-trading material |

For example, to study an equity universe:

1. Select **Research** in the top navigation.
2. Describe the as-of date, measure conditions, and sorting in plain language.
3. Wait for the deterministic Universe result card.
4. Select an object in the table to open unified object detail.

[Open Research](/research)

Opening the product root takes you to **Research**. Within the workbench, select **Research** to return there. On narrow screens, use the page navigation menu to switch areas.

## Change the display language

The “中” and “EN” choices are available in the upper-right corner.

1. Select “中” to display the interface in Chinese.
2. Select “EN” to display the interface in English.
3. Your choice is saved in the current browser and is used the next time you open the product.

The Help Center uses the same language setting. The article title, navigation, and body change together.

## Check the current account

The signed-in email address appears in the upper-right corner. To sign out:

1. Make sure you have saved any content you are editing.
2. Open the account menu in the upper-right corner and select “Log out”.
3. You will return to the sign-in page.

> If you have unsaved strategy changes in Strategy, save them before leaving the page.

## Use the Help Center

Select **Help** in the top navigation to open this manual in a new tab while keeping the workbench open. Help and SDK references can be read without signing in.

- Use the left navigation to move between articles.
- Use the navigation on the right to jump to a section in the current article.
- On a narrow screen, select “All articles” above the article to expand the article list.
- Use the previous and next links at the bottom to read in order.

Select **Back to workspace** in the upper-right corner to leave the Help Center. The product logo in the upper-left also returns to the product root.

## Check the current version

The account area shows the short revision of the latest successful deployment. Hover or select it to see the full revision; include it and the page URL when reporting a mismatch with Help. This revision is not a market-data date. Check the data date shown on the relevant page separately.

## Check data updates and issue handling

Select the data status in the top bar to view the target date, ingestion outcome, and current handling progress. Successful, partial, failed, and rejected counts describe ingestion at the time; pending, repaired, and accepted describe handling now. An update with warnings alone can complete successfully.

The issue list separates errors and warnings. Expand a row for its security/date, reason, and handling notes. A new successful update does not hide older pending issues; repaired fields that change again require review. Source issues do not automatically block research or backtesting. Refresh to retry if details fail to load.

The data status also shows when a working candidate needs repair or awaits acceptance. Research and backtesting continue using published data during review.

Administrators and signed-in users in the development environment can select **Accept candidate** when a candidate awaits acceptance. Check the candidate target date, collection results and pending issue count, then choose **Accept and publish**. The data status refreshes after publication. Review the candidate again if its version changes.

## System maintenance

While the system checks and publishes market data, the maintenance screen shows the current stage. A connection failure may instead display a service availability notice.

- The page returns automatically when service resumes. Avoid resubmitting tasks.
- If the issue persists, report the message, time and stage shown on the screen.

The maintenance page never asks for a password, verification code, or brokerage information.
