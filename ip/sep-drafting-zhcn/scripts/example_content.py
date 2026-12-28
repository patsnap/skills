"""Shared single-embodiment scope check for SDK replies and Word assembly."""
import argparse
import json
from pathlib import Path
import re

def example_label(number):
    if number < 1:
        raise ValueError("实施例编号必须为正整数")
    digits = "零一二三四五六七八九"
    if number < 10:
        return digits[number]
    if number < 100:
        tens, ones = divmod(number, 10)
        return (digits[tens] if tens > 1 else "") + "十" + (digits[ones] if ones else "")
    return str(number)



EXAMPLE_HEADING = re.compile(r"^实施例\s*([一二三四五六七八九十百0-9]+)(?:\s*[：:、.．—–-]\s*(.*))?$")
DRAWING_INTRO = re.compile(
    r"(?:以下|下面)结合附图.{0,60}(?:详细说明|具体说明|进一步说明)[。！：:]"
)


def markdown_label(line):
    return re.sub(r"^#{1,6}\s*", "", line.strip()).strip("* \t")


def example_body(text, number):
    number = int(number)
    expected = example_label(number)
    lines = text.strip().splitlines()
    while lines:
        label = markdown_label(lines[0])
        if label and label != "具体实施方式" and not DRAWING_INTRO.fullmatch(label):
            break
        lines.pop(0)

    body = []
    own_heading_seen = False
    for line in lines:
        label = markdown_label(line)
        match = EXAMPLE_HEADING.fullmatch(label)
        if not match:
            body.append(line)
            continue
        if own_heading_seen or match[1] not in {str(number), expected}:
            raise ValueError(
                f"实施例{number}含额外实施例标题「{label}」。"
                f"请把本例独立正文整理为 embodiment-{number}-revised.md 后重试。"
            )
        own_heading_seen = True
        if match[2]:
            body.extend(("", f"### {match[2]}", ""))
    result = "\n".join(body)
    if not result.strip():
        raise ValueError(f"Embodiment {number} has no body text")
    return result


class ExampleScopeError(ValueError):
    pass


def check_example(text, number):
    try:
        example_body(text, number)
    except (ValueError, TypeError) as exc:
        raise ExampleScopeError(str(exc)) from None


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--example-no', type=int, required=True)
    parser.add_argument('--text-file', type=Path, required=True)
    args = parser.parse_args()
    try:
        check_example(args.text_file.read_text(encoding='utf-8-sig'), args.example_no)
    except (OSError, ExampleScopeError) as exc:
        parser.exit(1, f'Example scope rejected: {exc}\n')
    print(json.dumps({'example_no': args.example_no, 'single_example_scope': 'passed'}))


if __name__ == '__main__':
    main()
