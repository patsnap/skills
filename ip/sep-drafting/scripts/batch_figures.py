#!/usr/bin/env python3
"""Submit a batch of SEP figures with at most three requests in flight."""

from batch_sep import main


if __name__ == "__main__":
    raise SystemExit(main(default_kind="figures"))
