"""Refresh only the profile in an isolated checkout. Publishing requires --publish."""
import argparse
import subprocess
from datetime import datetime, timezone
from pathlib import Path
from tempfile import TemporaryDirectory

if __package__:
    from . import main
else:
    import main

REMOTE = "https://github.com/mrjunjieli/mrjunjieli.github.io.git"
BRANCH = "google-scholar-stats"


def update(folder):
    path = folder / "site-metrics.json"
    data = main.read_previous(path)
    profile = main.read_previous(main.HERE / "snapshot.json")["scholar"]["profile"]
    previous = data.get("scholar", {})
    if (data.get("schema") != 1 or not isinstance(previous, dict)
            or previous.get("profile") != profile or not isinstance(previous.get("asOf"), str)
            or not isinstance(data.get("github"), dict) or not data["github"]):
        raise SystemExit("Unrecognized data branch. Nothing published.")
    now = datetime.now(timezone.utc)
    try:
        current, legacy = main.scholar(profile, now)
    except Exception as exc:
        main.warn("Google Scholar", exc)
        raise SystemExit("Could not verify this profile. Nothing published.") from None
    if current["asOf"] < previous["asOf"]:
        raise SystemExit("Existing statistics are newer. Nothing published.")
    print(f"{current['asOf']} · {current['total']} citations · {len(current['citations'])} records")
    if current == previous:
        old = main.read_previous(folder / "gs_data.json")
        badge = main.read_previous(folder / "gs_data_shieldsio.json")
        if (old.get("scholar_id") == profile and old.get("citedby") == current["total"]
                and old.get("publications") == legacy["publications"]
                and badge.get("message") == str(current["total"])):
            return False
    data["scholar"] = current
    main.save_scholar(folder, legacy)
    main.save(path, data)
    return True


def sync(publish):
    with TemporaryDirectory() as tmp:
        folder = Path(tmp) / "stats"
        git = ["git", "-c", "http.version=HTTP/1.1"]
        subprocess.run([*git, "clone", "-q", "--single-branch", "--no-tags", "--depth=1",
                        "--branch", BRANCH, REMOTE, str(folder)], check=True)
        if not update(folder):
            print("The published counts are already up to date.")
            return
        if not publish:
            print("Preview only. Run with --publish to update the data branch.")
            return
        identity = subprocess.check_output(["gh", "api", "user", "--jq", '[.id,.login]|@tsv'], text=True)
        number, login = identity.strip().split("\t")
        email = f"{number}+{login}@users.noreply.github.com"
        subprocess.run([*git, "add", "--", "site-metrics.json", "gs_data.json",
                        "gs_data_shieldsio.json"], cwd=folder, check=True)
        subprocess.run([*git, "-c", f"user.name={login}", "-c", f"user.email={email}",
                        "commit", "-m", "Refresh Google Scholar citations"], cwd=folder, check=True)
        subprocess.run([*git, "-c", "credential.helper=", "-c", "credential.helper=!gh auth git-credential",
                        "push", "origin", f"HEAD:refs/heads/{BRANCH}"], cwd=folder, check=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--publish", action="store_true", help="publish changed counts to the data branch")
    try:
        sync(parser.parse_args().publish)
    except (subprocess.CalledProcessError, OSError):
        raise SystemExit("Sync did not finish. Check network access and GitHub CLI authentication.") from None
