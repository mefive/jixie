# Build a research document with Cells

A research document contains Markdown Cells and Python Cells. Use Markdown for the question, prespecified hypothesis, formulas, and conclusions. Use Python to load data, calculate, and produce outputs. Keeping both in one document makes the reasoning and the actual computation reviewable together.

## Create a study

1. Open **Research** in the top navigation.
2. Enter the question you want to test and submit it. Research creates a document with Markdown and Python Cells.
3. When a document is open, select **New research** on the left to return to the question input.
4. Switch documents in the **Current** list on the left, or search titles and recent content. Restore an archived document from **Archived** before opening it.
5. Use the edit icon beside the title to rename it.

The markers below identify the question input, **Start research**, and existing research documents. Sending the question creates the document and starts processing; there is no template-selection step.

![Create a research document from a question](/docs/images/help/en/research/new-research-01.png)

## Add and edit Cells

1. Select the plus sign between two Cells or at the end of the document.
2. Choose **Markdown** or **Python**.
3. For a Markdown Cell, select its edit icon, enter the content, and confirm the edit.
4. Type directly in a Python Cell. The editor provides Python and current Research SDK assistance.
5. Use the delete icon in a Cell header to remove it. When downstream Cells depend on it, the confirmation lists the affected scope.

A useful order is to write the Markdown first, then its Python. For example, state that you will compare monthly CSI 300 and CSI 500 returns from 2020 through 2025 before loading and analyzing those series.

![A research document with Markdown and Python Cells](/docs/images/help/en/research/document-cells-02.png)

**1** is Markdown, **2** is Python, and **3** is the document toolbar. Saved refers to source persistence. This example document has not run and contains no calculation result. The example content remains Chinese when the UI language is English.

## Read the save state

The Cell header shows **Unsaved**, **Saving**, or **Saved**. Source changes are saved automatically; there is no separate Save button.

- Unsaved: the local source has just changed.
- Saving: the document is being updated.
- Saved: your changes have been saved. The message disappears after a few seconds.

If you see **Unsaved** or **Saving**, wait for the save to finish before leaving. If the same document changed elsewhere, review the conflict instead of repeatedly refreshing and overwriting one version.

If **Save failed** appears, keep the page open and select **Retry save**. For **Save conflict**, copy any local source you need to retain before refreshing and reconciling with the server version.

## Read charts and tables

Select a column header to sort, then select it again to change the direction. For truncated previews, only the returned rows are sorted. Sort in Python before displaying the table to rank the full data set.

When a cell outputs a chart followed by a short table, you can add a brief note in the next Markdown cell. Start it with a level-three heading such as `### Method` or a display formula (`$$`). On wider screens the note appears below the table alongside the chart. Editing the note does not rerun the code.

## Understand dependencies and stale output

The footer of a Python Cell lists the variables it defines and depends on. These names form the upstream and downstream dependency graph.

After upstream source changes, downstream Cells become **stale**. Their old outputs remain visible for comparison but no longer represent the current source. Expensive calculations do not run automatically; you choose whether to run one Cell, the affected downstream branch, or the full document.

After deleting an upstream Cell that is still referenced, every affected downstream Cell becomes **needs repair** and cannot run. The notice lists the missing variables. Remove the dependency from downstream source or restore the same definition in another upstream Cell; saving the repair clears the state automatically.

## Common questions

### Why did editing Markdown not rerun Python?

Markdown does not execute code. A calculation needs a rerun when Python source or one of its dependencies changes.

### Does deleting a Cell delete old results?

Open **More cell actions** and choose **Delete cell**. Check which downstream cells will be affected before confirming.

It removes that Cell and its output from the editable document. Full-run snapshots and the history drawer are retired. Copy any analysis you need to keep into another document first.

## Related articles

- [Run, stop, and reset research](/docs/help/research/run-control)
- [Answer a research-definition clarification](/docs/help/research/clarifications)
- [Research documents and run history](/docs/help/research/records)
