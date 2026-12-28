#!/usr/bin/env python3
"""Prepare a task-local Python environment, then run the SEP batch command."""

import os
import shutil
import subprocess
import sys
from pathlib import Path


SCRIPTS = Path(__file__).resolve().parent
CHECK_VERSION = "import sys; sys.exit(sys.version_info < (3, 10))"
CHECK_SDK = """
from importlib.metadata import version
from mcp.client.streamable_http import streamablehttp_client
import sys
sys.exit(version('mcp') != sys.argv[1])
"""


def supports(command, check, *args):
    try:
        return subprocess.run(
            [*command, "-c", check, *args],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            timeout=15,
        ).returncode == 0
    except (OSError, subprocess.TimeoutExpired):
        return False


def find_python():
    candidates = [[sys.executable]]
    names = ("python3", *(f"python3.{minor}" for minor in range(10, 16)), "python")
    for directory in os.get_exec_path():
        for name in names:
            executable = shutil.which(name, path=directory)
            if executable:
                candidates.append([executable])
    if os.name == "nt":
        launcher = shutil.which("py")
        if launcher:
            candidates.append([launcher, "-3"])
    else:
        for directory in (Path("/opt/homebrew/bin"), Path("/usr/local/bin")):
            candidates.extend([str(directory / name)] for name in names if (directory / name).is_file())
        pyenv = Path(os.environ.get("PYENV_ROOT") or Path.home() / ".pyenv")
        candidates.extend([str(path)] for path in sorted(
            (pyenv / "versions").glob("*/bin/python3"), reverse=True
        ))

    seen = set()
    for candidate in candidates:
        key = tuple(candidate)
        if key not in seen and supports(candidate, CHECK_VERSION):
            return candidate
        seen.add(key)
    raise RuntimeError("No Python 3.10+ found in PATH, common install paths, or the local pyenv directory.")


def prepare_environment(requirements_name="requirements.txt", check=CHECK_SDK, *, workdir=None):
    directory = Path.cwd() if workdir is None else Path(workdir).resolve()
    environment = directory / ".sep-batch-venv"
    executable = environment / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
    if not executable.exists():
        subprocess.run([*find_python(), "-m", "venv", str(environment)], check=True)
    command = [str(executable)]
    if not supports(command, CHECK_VERSION):
        raise RuntimeError(f"Task environment is unavailable or below Python 3.10: {environment}")
    requirements = SCRIPTS / requirements_name
    expected = [line.split("==", 1)[1] for line in requirements.read_text(encoding="utf-8").splitlines() if line.strip()]
    if not supports(command, check, *expected):
        print("正在准备本案所需组件。", file=sys.stderr, flush=True)
        subprocess.run(
            [*command, "-m", "pip", "--disable-pip-version-check", "install", "--quiet", "-r", str(requirements)],
            check=True,
        )
        if not supports(command, check, *expected):
            raise RuntimeError("The installed dependencies could not be verified in the task environment")
    return command


def main():
    from batch_sep import INPUT_ERRORS, parse_args, preflight

    args = parse_args()
    try:
        preflight(args)
    except INPUT_ERRORS as exc:
        print(f"SEP batch preflight failed: {exc}. Working directory: {Path.cwd()}", file=sys.stderr)
        return 1
    if args.prepare_only:
        from batch_sep import main as batch_main
        return batch_main()
    try:
        command = prepare_environment()
    except (OSError, RuntimeError, subprocess.CalledProcessError) as exc:
        print(f"SEP batch setup failed: {exc}", file=sys.stderr)
        return 1
    return subprocess.call([*command, str(SCRIPTS / "batch_sep.py"), *sys.argv[1:]])


if __name__ == "__main__":
    raise SystemExit(main())
