#!/usr/bin/env python3
"""Tests for tools/check_handoff.py, in throwaway repos with a local bare remote.

Nothing here touches GitHub: every push goes to a bare repo in a temp folder.
Run: python3 tests/test_handoff.py
"""
import json
import re
import os
import shutil
import subprocess
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SCRIPT = os.path.join(ROOT, "tools", "check_handoff.py")
HOOK = os.path.join(ROOT, "tools", "githooks", "pre-push")
CLAUDE = """# Test

## Working from two places
- rule

## Handoff (rewrite at the end of every session)
- Branch b, version 1.

## Plan
- later
"""
fails = 0


def sh(cwd, *cmd, ok=True):
    r = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True)
    if ok and r.returncode:
        raise SystemExit(f"{cmd} failed: {r.stderr}")
    return r


def write(repo, path, text):
    full = os.path.join(repo, path)
    os.makedirs(os.path.dirname(full), exist_ok=True)
    with open(full, "w") as f:
        f.write(text)


def commit(repo, msg, files):
    for path, text in files.items():
        write(repo, path, text)
    sh(repo, "git", "add", "-A")
    sh(repo, "git", "commit", "-qm", msg)


def new_handoff(repo, words):
    with open(os.path.join(repo, "CLAUDE.md")) as f:
        text = f.read()
    return re.sub(r"- Branch b, [^\n]*", f"- Branch b, {words}.", text)


def hook(repo, command):
    """Run the Claude Code hook as Claude Code would; return its exit code."""
    data = {"tool_name": "Bash", "tool_input": {"command": command}, "cwd": repo}
    r = subprocess.run([sys.executable, SCRIPT, "--claude-hook"], input=json.dumps(data),
                       capture_output=True, text=True, env={**os.environ, "CLAUDE_PROJECT_DIR": repo})
    return r.returncode, r.stderr


def expect(name, got, want):
    global fails
    print(("ok   " if got == want else "FAIL ") + name + ("" if got == want else f" (got {got}, want {want})"))
    fails += got != want


def setup(tmp):
    remote = os.path.join(tmp, "remote.git")
    repo = os.path.join(tmp, "repo")
    sh(tmp, "git", "init", "-q", "--bare", "-b", "main", remote)
    sh(tmp, "git", "init", "-q", "-b", "main", repo)
    sh(repo, "git", "config", "user.email", "t@t")
    sh(repo, "git", "config", "user.name", "t")
    os.makedirs(os.path.join(repo, "tools"))
    shutil.copy(SCRIPT, os.path.join(repo, "tools", "check_handoff.py"))
    commit(repo, "start", {"CLAUDE.md": CLAUDE, "src/a.js": "1\n"})
    sh(repo, "git", "remote", "add", "origin", remote)
    sh(repo, "git", "push", "-q", "-u", "origin", "main")
    sh(repo, "git", "checkout", "-q", "-b", "b")
    sh(repo, "git", "push", "-q", "-u", "origin", "b")
    return repo, remote


def main():
    tmp = tempfile.mkdtemp()
    try:
        repo, remote = setup(tmp)
        assert os.path.exists(os.path.join(repo, "CLAUDE.md"))

        expect("not a push: allowed", hook(repo, "git status && ls")[0], 0)
        expect("nothing new to push: allowed", hook(repo, "git push")[0], 0)

        commit(repo, "code", {"src/a.js": "2\n"})
        code, err = hook(repo, "git push -u origin b")
        expect("code without Handoff: blocked", code, 2)
        expect("message names the file and the rule", "src/a.js" in err and "Handoff" in err, True)
        expect("plain `git push`: blocked", hook(repo, "git push")[0], 2)
        expect("`cd x && git -C . push`: blocked", hook(repo, f"cd {repo} && git -C . push origin HEAD")[0], 2)
        expect("explicit refspec HEAD:b: blocked", hook(repo, "git push origin HEAD:b")[0], 2)

        commit(repo, "readme", {"README.md": "docs\n"})
        expect("Handoff still unchanged after a docs commit: blocked", hook(repo, "git push")[0], 2)

        with open(os.path.join(repo, "CLAUDE.md"), "w") as f:
            f.write(CLAUDE.replace("## Plan\n- later", "## Plan\n- sooner"))
        sh(repo, "git", "commit", "-qam", "other section")
        expect("only another CLAUDE.md section changed: blocked", hook(repo, "git push")[0], 2)

        text = new_handoff(repo, "version 2")
        with open(os.path.join(repo, "CLAUDE.md"), "w") as f:
            f.write(text)
        sh(repo, "git", "commit", "-qam", "handoff")
        expect("code plus Handoff in the same push: allowed", hook(repo, "git push -u origin b")[0], 0)
        sh(repo, "git", "push", "-q")

        commit(repo, "docs only", {"docs/x.md": "a\n"})
        expect("docs only ([skip ci] kind): allowed", hook(repo, "git push")[0], 0)
        with open(os.path.join(repo, "CLAUDE.md"), "a") as f:
            f.write("\n- note\n")
        sh(repo, "git", "commit", "-qam", "claude.md only")
        expect("CLAUDE.md only: allowed", hook(repo, "git push")[0], 0)
        sh(repo, "git", "push", "-q")

        sh(repo, "git", "checkout", "-q", "-b", "fresh")
        commit(repo, "code on a new branch", {"src/b.js": "1\n"})
        expect("new branch, code without Handoff: blocked", hook(repo, "git push -u origin fresh")[0], 2)
        expect("deleting a remote branch: allowed", hook(repo, "git push origin --delete fresh")[0], 0)
        sh(repo, "git", "checkout", "-q", "b")

        # Another session pushed code plus a Handoff; we merge it, then push our own code.
        other = os.path.join(tmp, "other")
        sh(tmp, "git", "clone", "-q", "-b", "b", remote, other)
        sh(other, "git", "config", "user.email", "o@o")
        sh(other, "git", "config", "user.name", "o")
        commit(other, "their code", {"src/c.js": "1\n"})
        text = new_handoff(other, "version 3")
        with open(os.path.join(other, "CLAUDE.md"), "w") as f:
            f.write(text)
        sh(other, "git", "commit", "-qam", "their handoff")
        sh(other, "git", "push", "-q")
        commit(repo, "my code", {"src/d.js": "1\n"})
        sh(repo, "git", "fetch", "-q", "origin")
        sh(repo, "git", "merge", "-q", "--no-edit", "origin/b")
        expect("after merging theirs, my code without my Handoff: blocked", hook(repo, "git push")[0], 2)

        # The optional plain git hook, with real pushes to the local bare remote.
        os.makedirs(os.path.join(repo, "tools", "githooks"), exist_ok=True)
        shutil.copy(HOOK, os.path.join(repo, "tools", "githooks", "pre-push"))
        sh(repo, "git", "config", "core.hooksPath", "tools/githooks")
        before = sh(remote, "git", "rev-parse", "b").stdout
        r = sh(repo, "git", "push", "-q", ok=False)
        expect("git pre-push hook: real push refused", (r.returncode != 0, sh(remote, "git", "rev-parse", "b").stdout == before), (True, True))
        text = new_handoff(repo, "version 4")
        with open(os.path.join(repo, "CLAUDE.md"), "w") as f:
            f.write(text)
        sh(repo, "git", "commit", "-qam", "my handoff")
        r = sh(repo, "git", "push", "-q", ok=False)
        expect("git pre-push hook: real push goes through after the Handoff", r.returncode, 0)
    finally:
        shutil.rmtree(tmp)
    print("all passed" if not fails else f"{fails} failed")
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main())
