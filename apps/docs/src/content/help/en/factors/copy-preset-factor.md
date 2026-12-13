# Copy a preset factor

> Figures labeled “Historical Chinese UI example” preserve the original result or state; their values have not been recalculated. Follow the article steps and current captures for today’s controls.

Preset factor code is read-only. To change its calculation, first copy it to a custom factor and edit the copy.

## Before you start

- You are signed in.
- **Factor Research** is open.
- You know which preset you want to use as the starting point.

Copying creates editable code. It does not change the original preset.

## Select and copy the preset

1. Select **Factor library** on the left.
2. Under **Preset factors**, select a factor. The example below uses **Earnings yield (1/PE_TTM)**.
3. Confirm that the middle panel identifies the code as a read-only preset.
4. Read the code and confirm that it is the calculation you want to modify.
5. Select **Copy as custom**.

The numbered areas are:

1. Factor library.
2. Selected preset factor.
3. Read-only notice.
4. **Copy as custom**.
5. Preset calculation code.

![Historical Chinese UI example: Select and copy a read-only preset factor](/docs/images/help/zh/factors/factor-custom-copy-01.png)

## Confirm the copy

The new copy opens automatically. The numbered areas are:

1. Custom-factor label.
2. New entry under Custom factors.
3. The suggested Factor key, which cannot change after the copy is created.
4. Editable factor code.

![Historical Chinese UI example: A custom factor immediately after copying a preset](/docs/images/help/zh/factors/factor-custom-copy-02.png)

At this point:

- The copy and the preset are independent. Editing the copy does not change the preset.
- The calculation code is copied, but previous reports are not. Run a separate analysis for the copy.
- The new Factor already has an independent fixed key, but it is a draft and cannot be referenced by a strategy until publication.
- You may change its name and code before running the first analysis.

## Next steps

1. Edit the code in the middle panel.
2. Select **Run analysis** to create a report from the current code.
3. Review the code and report, then publish the Factor with a matching completed report.
4. After publication, it appears in strategy-editor completion and can no longer be edited.

## Common questions

### Copy as custom is not visible

Confirm that a preset factor is selected. The action is not shown for an existing custom factor.

### Why did the previous report not follow the copy?

A report belongs to the original factor and the code used for that run. The new copy needs its own analysis.

### Can I copy the same preset more than once?

Yes. Each copy is independent. Give each one a name that clearly describes the difference.

## Related articles

- [Create and edit a custom factor](/docs/help/factors/create-custom-factor)
- [Set a Factor key](/docs/help/factors/strategy-key)
- [Run your first preset factor analysis](/docs/help/factors/first-preset-analysis)
