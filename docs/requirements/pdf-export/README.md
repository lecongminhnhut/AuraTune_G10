# Export the AuraTune use-case PDFs

Run these commands from the repository root with Git and Node.js 24 available. In Windows
PowerShell, use `npm.cmd` if PowerShell blocks the npm script launcher.

```sh
git fetch origin main
npm --prefix docs/requirements/pdf-export ci
npm --prefix docs/requirements/pdf-export exec -- playwright install chromium
npm --prefix docs/requirements/pdf-export run export
```

The export writes `docs/requirements/use-case-model.pdf` and the PDFs beside the top-level
Markdown documents in groups 100 and 120. It checks that each `UC-*.md` ID is defined once in
the model's group diagrams and that IDs referenced in the handoff diagram have specifications.

Keep same-document links as `#heading` links and cross-document links relative in Markdown.
The exporter keeps the first kind within the PDF and converts repository paths to public GitHub
URLs pinned to the local `origin/main` commit. The export checks that GitHub serves that commit
anonymously and that each linked file and Markdown heading exists at the chosen revision. To
select a different published commit, pass its SHA after `run export --`.

To export only selected use-case groups without overwriting the model or any other
PDFs, supply their three-digit IDs. Targeted groups include nested prototype inventories. The exporter still validates use-case coverage
against the model. With no group argument, the original model + 100/120 behavior
is unchanged. For the 090/110 submission correction:

```sh
npm --prefix docs/requirements/pdf-export run export -- "$(git rev-parse origin/main)" --groups=090,110
```

Use a public commit containing the reviewed Markdown and assets. The supplement exports
the shared UC guide, Changes, Weekly Report and the two metadata search references from PR 125.

~~~sh
npm --prefix docs/requirements/pdf-export run export -- origin/main --groups=010,060,070
npm --prefix docs/requirements/pdf-export run export -- origin/main --groups=030,080
npm --prefix docs/requirements/pdf-export run export -- origin/main --supplement
~~~

Add `--check` to validate the links, local images and model catalog without launching
Chromium or writing PDFs. If the Playwright-managed browser cannot be installed,
`--chromium-executable=/absolute/path/to/chromium` permits an explicitly selected
compatible Chromium binary. The pinned Playwright browser remains the default.
Record the alternate browser version and recheck the rendered pages if this option
is used.

Check any external reference in a signed-out browser before submitting the PDFs.

Store screenshots in the repository and display them with Markdown image syntax. Markdown-It
and Chromium render the source and embed the images and Mermaid diagrams on the printed pages.
The export opens a Chromium page with network access disabled and requires no preview server.

## Check the exported files

1. Close any Markdown preview server. Open the saved PDFs from disk in a PDF reader.
2. Check the diagram labels and screenshots at normal zoom. In the model, check that
   all eight Admin Functions IDs are visible across the two diagrams.
3. Click **Review register** near the start of the model and confirm it jumps to section 11.
   In section 7, open a **Specification** link. In each group overview, open a **Related
   Requirements and Features** or **Related Spec Kit** link. Check that the expected documents
   open in a signed-out browser.
