"""Unified case entry: init → text → figures → word → finish; status is read-only."""
import os
from pathlib import Path
import subprocess
import sys

from case_flow import arguments, case_lock, execute, manifest, prepare
from run_batch import SCRIPTS, prepare_environment
from run_word import CHECK_WORD


def main():
    args = arguments()
    try:
        if args.phase in ('init', 'status', 'finish') or args.prepare_only:
            return execute(args)
        case = args.case_dir.expanduser().resolve()
        with case_lock(case):
            prepare(case, args.phase, manifest(case))
            os.chdir(case)
            command = prepare_environment()
            if args.phase == 'word':
                prepare_environment('requirements-word.txt', CHECK_WORD)
        arguments_to_worker = [args.phase, '--case-dir', str(case)]
        if args.retry_failed:
            arguments_to_worker.append('--retry-failed')
        return subprocess.call([*command, str(SCRIPTS/'case_flow.py'), *arguments_to_worker])
    except (OSError, ValueError, KeyError, TypeError, RuntimeError, subprocess.CalledProcessError) as exc:
        print(f'Case entry failed: {exc}', file=sys.stderr)
        return 1


if __name__ == '__main__':
    raise SystemExit(main())
