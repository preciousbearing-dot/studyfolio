#!/usr/bin/env python3
"""Stop a push that changes code without updating the Handoff in CLAUDE.md.

Rule (CLAUDE.md, "Working from two places"): every push that changes code
carries an updated Handoff section. Pushes that only touch docs/, CLAUDE.md
or README.md pass.

Two ways in:
  --claude-hook  Claude Code PreToolUse hook (.claude/settings.json). Reads the
                 hook's JSON on stdin; acts only on Bash commands that run
                 `git push`. Exit 2 blocks the command and shows the message
                 to the session.
  --pre-push     Optional plain git hook (tools/githooks/pre-push), for a
                 clone set up with `git config core.hooksPath tools/githooks`.
  --range A B    Check the commits A..B directly (used by the tests).
Exit 0 means the push may go ahead.
"""
import json
import os
import re
import shlex
import subprocess
import sys

DOC_DIRS = ("docs/",)
DOC_FILES = ("CLAUDE.md", "README.md")
ZERO = "0" * 40


def git(repo, *args):
    r = subprocess.run(["git", "-C", repo, *args], capture_output=True, text=True)
    return r.stdout.strip() if r.returncode == 0 else None


def handoff(repo, rev):
    """The Handoff section of CLAUDE.md at rev, or None if there is none."""
    text = git(repo, "show", f"{rev}:CLAUDE.md")
    if text is None:
        return None
    out, inside = [], False
    for line in text.splitlines():
        if line.startswith("## "):
            if inside:
                break
            inside = line.startswith("## Handoff")
        if inside:
            out.append(line.rstrip())
    return "\n".join(out).strip() or None


def is_doc(path):
    return path in DOC_FILES or path.startswith(DOC_DIRS)


def check(repo, base, head):
    """Return None if base..head may be pushed, else the reason it may not."""
    if not base or base == head:
        return None
    changed = (git(repo, "diff", "--name-only", base, head) or "").splitlines()
    code = [f for f in changed if f and not is_doc(f)]
    if not code:
        return None  # documentation only
    new = handoff(repo, head)
    if new is None:
        return "CLAUDE.md has no '## Handoff' section."
    if new != handoff(repo, base):
        return None
    shown = ", ".join(code[:5]) + (f" and {len(code) - 5} more" if len(code) > 5 else "")
    return f"this push changes code ({shown}) but not the Handoff section of CLAUDE.md."


def base_for(repo, remote, dst, local):
    """Where the pushed commits start: the remote branch if it exists, else
    the nearest branch already on the remote (a new branch is judged by
    what it adds to the branch it grew from)."""
    ref = f"refs/remotes/{remote}/{dst}"
    if git(repo, "rev-parse", "--verify", "-q", ref):
        return git(repo, "merge-base", local, ref)
    best, fewest = None, None
    for ref in (git(repo, "for-each-ref", "--format=%(refname)", f"refs/remotes/{remote}") or "").split():
        mb = git(repo, "merge-base", local, ref)
        n = mb and git(repo, "rev-list", "--count", f"{mb}..{local}")
        if n is not None and n != "" and (fewest is None or int(n) < fewest):
            best, fewest = mb, int(n)
    return best


PUSH = re.compile(r"(^|\s)git(\s+-C\s+\S+|\s+-c\s+\S+|\s+--\S+)*\s+push(\s|$)")


def pushes_in(command):
    """Yield the argument lists of each `git push` in a shell command."""
    for part in re.split(r"&&|\|\||;|\||\n", command):
        m = PUSH.search(part)
        if not m:
            continue
        c = re.search(r"\s-C\s+(\S+)", m.group(0))
        try:
            args = shlex.split(part[m.end():])
        except ValueError:
            args = part[m.end():].split()
        yield (c.group(1) if c else None), args


def targets(repo, args):
    """(remote, local sha, remote branch) for each branch a push sends."""
    opts_with_value = {"-o", "--push-option", "--repo", "--receive-pack", "--exec"}
    pos, skip = [], False
    for a in args:
        if skip:
            skip = False
            continue
        if a in opts_with_value:
            skip = True
            continue
        if a in ("-d", "--delete", "--tags", "--mirror", "--all"):
            return []  # nothing a Handoff applies to (or too broad to judge)
        if a.startswith("-"):
            continue
        pos.append(a)
    branch = git(repo, "symbolic-ref", "--short", "-q", "HEAD")
    up = git(repo, "rev-parse", "--abbrev-ref", "--symbolic-full-name", "@{upstream}")
    remote = pos[0] if pos else (up.split("/", 1)[0] if up else "origin")
    specs = pos[1:] or ["HEAD"]
    out = []
    for spec in specs:
        spec = spec.lstrip("+")
        src, _, dst = spec.partition(":")
        if not src:
            continue  # deleting a remote branch
        if src == "HEAD":
            if not branch:
                continue
            src = branch
        if not dst:
            dst = up.split("/", 1)[1] if (up and src == branch and not pos[1:]) else src
        dst = dst.replace("refs/heads/", "")
        sha = git(repo, "rev-parse", "--verify", "-q", src + "^{commit}")
        if sha:
            out.append((remote, sha, dst))
    return out


def fail(reason):
    sys.stderr.write(
        "Push stopped: " + reason + "\n"
        "Rule (CLAUDE.md): every push that changes code carries an updated Handoff.\n"
        "Rewrite '## Handoff' in CLAUDE.md (branch, where things stand, what is next, "
        "what waits on Precious), commit it, then push again.\n"
    )
    return 2


def claude_hook():
    try:
        data = json.load(sys.stdin)
    except ValueError:
        return 0
    if data.get("tool_name") not in (None, "Bash"):
        return 0
    command = (data.get("tool_input") or {}).get("command") or ""
    if "push" not in command:
        return 0
    repo = data.get("cwd") or os.environ.get("CLAUDE_PROJECT_DIR") or os.getcwd()
    for cdir, args in pushes_in(command):
        where = os.path.join(repo, cdir) if cdir else repo
        top = git(where, "rev-parse", "--show-toplevel")
        if not top or not os.path.exists(os.path.join(top, "tools", "check_handoff.py")):
            continue  # another repository
        for remote, sha, dst in targets(top, args):
            reason = check(top, base_for(top, remote, dst, sha), sha)
            if reason:
                return fail(reason)
    return 0


def pre_push(repo):
    for line in sys.stdin:
        parts = line.split()
        if len(parts) != 4 or parts[1] == ZERO:
            continue
        _, local, rref, rsha = parts
        if rsha != ZERO and git(repo, "cat-file", "-e", rsha + "^{commit}") is not None:
            base = git(repo, "merge-base", local, rsha)
        else:
            base = base_for(repo, "origin", rref.replace("refs/heads/", ""), local)
        reason = check(repo, base, local)
        if reason:
            return fail(reason)
    return 0


def main(argv):
    if argv[:1] == ["--claude-hook"]:
        return claude_hook()
    repo = git(os.getcwd(), "rev-parse", "--show-toplevel") or os.getcwd()
    if argv[:1] == ["--pre-push"]:
        return pre_push(repo)
    if argv[:1] == ["--range"] and len(argv) == 3:
        reason = check(repo, git(repo, "rev-parse", argv[1]), git(repo, "rev-parse", argv[2]))
        return fail(reason) if reason else 0
    sys.stderr.write(__doc__)
    return 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
