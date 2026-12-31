"""Offline regressions. Run python3 -m unittest google_scholar_crawler.test_main."""
import json
import os
import unittest
from io import StringIO
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch
from urllib.error import HTTPError

if __package__:
    from . import main, sync_scholar
else:
    import main
    import sync_scholar

URL = "https://scholar.google.com/citations?user=author&hl=en&pagesize=100"
HTML = (
    '<div id="gsc_prf_in">A. Author</div>'
    + "".join(f'<td class="gsc_rsb_std">{n}</td>' for n in ("1,234", 100, 4, 3, 3, 2))
    + """
    <tr class="gsc_a_tr"><td><a class="gsc_a_at" href="?citation_for_view=author:abc">
    A &amp; B</a></td><td><a class="gsc_a_ac gs_ibl" href="?cites=1">12</a></td>
    <td class="gsc_a_y"><span>2025</span></td></tr>
    <tr class="gsc_a_tr"><td><a class="gsc_a_at" href="?citation_for_view=author:def">
    Next</a></td><td><a class="gsc_a_ac gs_ibl" href=""></a></td></tr>
    <span id="gsc_a_nn">Articles 1&ndash;2</span><button id="gsc_bpf_more" disabled></button>
    """
)


def github(repo, stars):
    return json.dumps({"full_name": repo, "private": False, "stargazers_count": stars})


class RefreshTests(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        root = Path(temp.name)
        self.output = root / "results"
        self.output.mkdir()
        self.path = self.output / "site-metrics.json"
        self.legacy = self.output / "gs_data.json"
        self.badge = self.output / "gs_data_shieldsio.json"
        self.seed = {
            "schema": 1,
            "github": {"a/project": {"stars": 34, "asOf": "2023-01-01"}},
            "scholar": {"profile": "author", "total": 9, "asOf": "2023-01-01",
                        "citations": {"abc": 9}},
        }
        here = root / "crawler"
        here.mkdir()
        main.save(here / "snapshot.json", self.seed)
        papers = root / "src/data/papers.json"
        papers.parent.mkdir(parents=True)
        main.save(papers, [{"code": "https://github.com/b/project"}, {}, {"code": "https://other.com/c/d"}])
        self.summary = root / "summary.md"
        for mock in (patch.object(main, "HERE", here),
                     patch.dict(os.environ, GITHUB_TOKEN="test-only", GITHUB_STEP_SUMMARY=str(self.summary))):
            mock.start()
            self.addCleanup(mock.stop)

    def run_offline(self, *responses):
        with patch.object(main, "fetch", side_effect=responses) as fetch, patch("sys.stdout", new=StringIO()) as log:
            main.refresh(self.output)
            self.assertEqual(fetch.call_count, 3)
            fetch.assert_any_call(URL, main.PUBLIC_PROFILE_HEADERS)
            self.assertNotIn("Authorization", main.PUBLIC_PROFILE_HEADERS)
            for owner in ("a", "b"):
                fetch.assert_any_call(f"https://api.github.com/repos/{owner}/project",
                                      {"Accept": "application/vnd.github+json", "Authorization": "Bearer test-only"})
            self.assertNotIn("test-only", log.getvalue())
            self.log = log.getvalue()
        return json.loads(self.path.read_text())

    def test_complete_with_legacy(self):
        main.save(self.legacy, {"scholar_id": "author", "affiliation": "Lab", "arbitrary": "private"})
        result = self.run_offline(HTML, github("a/project", 5), github("b/project", 0))
        self.assertEqual(result["scholar"]["citations"], {"abc": 12, "def": 0})
        self.assertEqual(result["scholar"]["total"], 1234)
        self.assertEqual(result["github"]["b/project"]["stars"], 0)
        legacy = json.loads(self.legacy.read_text())
        self.assertEqual(legacy["affiliation"], "Lab")
        self.assertNotIn("arbitrary", legacy)
        self.assertEqual(legacy["publications"]["author:abc"]["bib"], {"title": "A & B", "pub_year": "2025"})
        self.assertEqual(json.loads(self.badge.read_text())["message"], "1234")

    def test_failures_keep_dates_and_legacy_bytes(self):
        self.seed["github"]["a/project"] = {"asOf": "2024-06-04", "stars": 90}
        self.seed["scholar"].update(asOf="2024-06-01", total=41)
        main.save(self.path, self.seed)
        for path in self.legacy, self.badge:
            path.write_bytes(b'{"unchanged":true}')
        for page in ("verification", HTML.replace("disabled", ""), HTML.replace("author:abc", "other:abc"),
                     HTML.replace(">12<", "><"), HTML.replace("ndash;2", "ndash;3")):
            result = self.run_offline(page, github("a/project", False), github("b/project", 4))
            self.assertEqual(result["scholar"], self.seed["scholar"])
            self.assertEqual(result["github"]["a/project"], self.seed["github"]["a/project"])
            self.assertEqual(result["github"]["b/project"]["stars"], 4)
            self.assertEqual(self.log.count("::warning::"), 2)
        for path in self.legacy, self.badge:
            self.assertEqual(path.read_bytes(), b'{"unchanged":true}')

    def test_invalid_cache_and_failed_new_repo(self):
        self.path.write_text("{")
        result = self.run_offline(HTML, TimeoutError("test-only"), github("b/project", -1))
        self.assertEqual(result["github"], self.seed["github"])
        self.assertEqual(result["scholar"]["total"], 1234)

    def test_scholar_403_report_and_no_repeat_request(self):
        result = self.run_offline(HTTPError(URL, 403, "Denied", {}, None),
                                  github("a/project", 35), github("b/project", 6))
        self.assertEqual(result["scholar"], self.seed["scholar"])
        self.assertEqual(result["github"]["a/project"]["stars"], 35)
        report = self.summary.read_text()
        self.assertIn("Kept last verified counts · 2023-01-01 · 9 citations", report)
        self.assertIn("2/2", report)
        self.assertNotIn("test-only", report)

    def test_local_refresh_changes_only_scholar_and_skips_duplicates(self):
        main.save(self.path, self.seed)
        with patch.object(main, "fetch", return_value=HTML) as fetch, patch("sys.stdout", new=StringIO()):
            self.assertTrue(sync_scholar.update(self.output))
            fetch.assert_called_once_with(URL, main.PUBLIC_PROFILE_HEADERS)
            data = json.loads(self.path.read_text())
            self.assertEqual(data["github"], self.seed["github"])
            self.assertEqual(data["scholar"]["total"], 1234)
            self.assertEqual(json.loads(self.legacy.read_text())["citedby"], 1234)
            self.assertEqual(json.loads(self.badge.read_text())["message"], "1234")
            before = self.legacy.read_bytes()
            self.assertFalse(sync_scholar.update(self.output))
            self.assertEqual(before, self.legacy.read_bytes())
            main.save(self.badge, {"message": "8"})
            self.assertTrue(sync_scholar.update(self.output))
            self.assertEqual(json.loads(self.badge.read_text())["message"], "1234")

    def test_local_rejects_incomplete_or_unrecognized_data_before_writing(self):
        main.save(self.path, self.seed)
        with patch.object(main, "fetch", return_value="Incomplete"), patch("sys.stdout", new=StringIO()):
            with self.assertRaisesRegex(SystemExit, "Could not verify"):
                sync_scholar.update(self.output)
        self.assertEqual(json.loads(self.path.read_text()), self.seed)
        self.assertEqual(list(self.output.iterdir()), [self.path])
        self.seed["scholar"]["profile"] = "other"
        main.save(self.path, self.seed)
        with patch.object(main, "fetch") as fetch, self.assertRaisesRegex(SystemExit, "Unrecognized"):
            sync_scholar.update(self.output)
        fetch.assert_not_called()

    def test_total_failure_writes_nothing(self):
        main.save(self.path, self.seed)
        before = self.path.read_bytes()
        with self.assertRaisesRegex(SystemExit, "All sources failed"):
            self.run_offline(TimeoutError(), TimeoutError(), TimeoutError())
        self.assertEqual(self.path.read_bytes(), before)
        self.assertEqual(list(self.output.iterdir()), [self.path])


if __name__ == "__main__":
    unittest.main()
