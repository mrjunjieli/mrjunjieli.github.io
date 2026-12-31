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

### Local update

Google Scholar may decline a request from a hosted runner (HTTP 403). The daily job reports the number of GitHub responses and the last verified Scholar date separately in the run summary. A green run can include a cached Scholar count. The job makes a single profile request, stops on a redirect or challenge, and tries again at the next scheduled run.

For an earlier check from the site owner's computer, use Python 3.10+ and Git in the repository root. The first command previews the result. The second publishes changed counts and needs the GitHub CLI signed in with write access to this repository.

```sh
python3 -B google_scholar_crawler/sync_scholar.py
python3 -B google_scholar_crawler/sync_scholar.py --publish
```

This reads the same public profile, checks the full set of records, and uses a temporary checkout of `google-scholar-stats`. It preserves the GitHub counts and leaves the working tree and `main` untouched. There is no commit for identical data. If another update lands first, Git refuses the non-fast-forward push. Run the command again to start from the new version.
