#!/usr/bin/env python3
"""Prepare task-local Word dependencies and assemble the completed application."""

import subprocess
import sys
from pathlib import Path

from run_batch import SCRIPTS, prepare_environment

CHECK_WORD = """
import sys
from importlib.metadata import version
from docx import Document
from markdown_it import MarkdownIt
sys.exit([version('python-docx'), version('markdown-it-py')] != sys.argv[1:])
"""


def main():
    from assemble_word import load_case, word_parser

    parser = word_parser(require_output=False)
    parser.add_argument("--prepare-only", action="store_true",
                        help="仅在案件目录准备 Word 依赖，无需正文和附图，不生成 Word")
    args = sys.argv[1:]
    options = parser.parse_args(args)
    if not options.case_dir.is_dir():
        parser.error("请指定已存在的案件目录")
    if not options.prepare_only:
        if options.output is None:
            parser.error("装配 Word 时须指定 --output")
        if not options.output.parent.is_dir():
            parser.error("输出目录不存在")
        if options.output.exists() or Path(str(options.output) + ".checks.json").exists():
            parser.error("已有同名文件或检查记录，请另选输出文件名")
        if not options.template.is_file():
            parser.error("未找到申请文件模板")
        if options.material_use is not None and not options.material_use.is_file():
            parser.error("未找到指定的素材核对文件")
        try:
            load_case(options.case_dir)
        except (KeyError, TypeError, AttributeError, ValueError, OSError) as exc:
            parser.error(f"请先核对案件材料，{exc}")
    try:
        command = prepare_environment("requirements-word.txt", CHECK_WORD, workdir=options.case_dir)
        if options.prepare_only:
            print("本案 Word 依赖已就绪。")
            return 0
        return subprocess.call([*command, str(SCRIPTS / "assemble_word.py"), *args])
    except (OSError, RuntimeError, subprocess.CalledProcessError) as exc:
        print(f"SEP Word setup failed: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
