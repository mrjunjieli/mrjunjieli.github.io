# Public research metrics

The existing [Get Citation Data](../.github/workflows/google_scholar_crawler.yaml) job is scheduled for 08:00 UTC daily. It also runs on `main` releases that change the paper list, ID mapping, initial data, parser, or workflow. A data-branch update cannot trigger another run. Each run reads the public Google Scholar profile once and checks each linked public repository once. It can also be run from the Actions tab on `main`. Use Python 3.10+ with the standard library.

```sh
python3 -B -m unittest google_scholar_crawler.test_main
python3 google_scholar_crawler/main.py --output google_scholar_crawler/results
```

The first command tests the parser without network access. The second performs a live read. The GitHub API accepts the optional `GITHUB_TOKEN` supplied in Actions. No Google credentials are needed.

- The job checks out the existing `google-scholar-stats` branch, reads its last successful values, and writes back `site-metrics.json` and the two legacy `gs_data*.json` files. Publishing numbers leaves the website source and Pages deployment untouched.
- [snapshot.json](snapshot.json) supplies the initial counts, profile ID and featured repositories. [papers.json](../src/data/papers.json) adds linked code repositories. Multiple papers can share a repository and its stars.
- [scholar-ids.json](../src/data/scholar-ids.json) maps each local paper to the suffix after the colon in Scholar’s `citation_for_view` parameter. An empty list marks a paper missing from this profile. For MeMo the journal and preprint are listed in that order. The profile total comes directly from Google Scholar.
- [The website](../src/scripts/metrics.ts) checks for fresh data and displays the latest verified dates. Each failed source keeps its last count and date. The job warns on partial failure and fails without writing if all sources fail.
- Review the mapping after articles are merged or added. If the public profile no longer fits on one 100-item page, the job preserves the previous Scholar data and emits a warning.
