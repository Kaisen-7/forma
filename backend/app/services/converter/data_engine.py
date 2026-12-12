import csv
import html
import json
import logging
import re
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional

try:
    import yaml
except ImportError:
    yaml = None

try:
    import tomllib  # Python 3.11+
except ImportError:
    try:
        import tomli as tomllib
    except ImportError:
        tomllib = None

logger = logging.getLogger(__name__)


def _toml_format_value(val: Any) -> str:
    if isinstance(val, bool):
        return "true" if val else "false"
    if isinstance(val, int):
        return str(val)
    if isinstance(val, float):
        return repr(val)
    if isinstance(val, list):
        items = ", ".join(_toml_format_value(v) for v in val if v is not None)
        return f"[{items}]"
    if val is None:
        return '""'
    text = str(val)
    escaped = (
        text.replace("\\", "\\\\")
        .replace('"', '\\"')
        .replace("\n", "\\n")
        .replace("\r", "\\r")
        .replace("\t", "\\t")
    )
    return f'"{escaped}"'


def _toml_quote_key(key: str) -> str:
    if re.fullmatch(r"[A-Za-z0-9_-]+", key):
        return key
    escaped = key.replace("\\", "\\\\").replace('"', '\\"')
    return f'"{escaped}"'


def _serialize_toml_table(table: Dict[str, Any], prefix: str = "") -> List[str]:
    lines: List[str] = []
    subtables: List[tuple[str, Dict[str, Any]]] = []

    for k, v in table.items():
        key_str = _toml_quote_key(str(k))
        if isinstance(v, dict):
            sub_prefix = f"{prefix}.{key_str}" if prefix else key_str
            subtables.append((sub_prefix, v))
        elif isinstance(v, list) and v and all(isinstance(item, dict) for item in v):
            arr_prefix = f"{prefix}.{key_str}" if prefix else key_str
            for item in v:
                lines.append(f"\n[[{arr_prefix}]]")
                lines.extend(_serialize_toml_table(item, arr_prefix))
        else:
            lines.append(f"{key_str} = {_toml_format_value(v)}")

    for sub_prefix, sub_dict in subtables:
        lines.append(f"\n[{sub_prefix}]")
        lines.extend(_serialize_toml_table(sub_dict, sub_prefix))

    return lines


def _to_toml(data: Any) -> str:
    if isinstance(data, dict):
        root = data
    elif isinstance(data, list):
        root = {"items": data}
    else:
        root = {"value": data}
    return "\n".join(_serialize_toml_table(root)).lstrip("\n") + "\n"


def _markdown_to_html_body(md_text: str) -> str:
    """Lightweight pure-Python Markdown to HTML converter with safe escaping."""
    out: List[str] = []
    in_code = False
    in_list = False

    for raw_line in md_text.splitlines():
        stripped = raw_line.strip()
        if stripped.startswith("```"):
            if in_list:
                out.append("</ul>")
                in_list = False
            if in_code:
                out.append("</code></pre>")
                in_code = False
            else:
                out.append("<pre><code>")
                in_code = True
            continue

        if in_code:
            out.append(html.escape(raw_line))
            continue

        if not stripped:
            if in_list:
                out.append("</ul>")
                in_list = False
            continue

        heading_match = re.match(r"^(#{1,6})\s+(.*)$", stripped)
        if heading_match:
            if in_list:
                out.append("</ul>")
                in_list = False
            lvl = len(heading_match.group(1))
            out.append(f"<h{lvl}>{html.escape(heading_match.group(2))}</h{lvl}>")
            continue

        list_match = re.match(r"^[-*+]\s+(.*)$", stripped)
        if list_match:
            if not in_list:
                out.append("<ul>")
                in_list = True
            out.append(f"<li>{html.escape(list_match.group(1))}</li>")
            continue

        if in_list:
            out.append("</ul>")
            in_list = False
        out.append(f"<p>{html.escape(stripped)}</p>")

    if in_list:
        out.append("</ul>")
    if in_code:
        out.append("</code></pre>")

    return "\n".join(out)


def _to_html(data: Any, src_ext: str, title: str) -> str:
    if isinstance(data, dict) and list(data.keys()) == ["raw_text"]:
        raw_text = str(data["raw_text"])
        if src_ext == "md":
            body = _markdown_to_html_body(raw_text)
        else:
            body = f"<pre>{html.escape(raw_text)}</pre>"
    elif isinstance(data, list) and data and all(isinstance(row, dict) for row in data):
        headers = list(dict.fromkeys(k for row in data for k in row.keys()))
        th = "".join(f"<th>{html.escape(str(h))}</th>" for h in headers)
        rows_html = []
        for row in data:
            tds = "".join(f"<td>{html.escape(str(row.get(h, '')))}</td>" for h in headers)
            rows_html.append(f"<tr>{tds}</tr>")
        body = f"<table><thead><tr>{th}</tr></thead><tbody>{''.join(rows_html)}</tbody></table>"
    else:
        formatted = json.dumps(data, indent=2, ensure_ascii=False)
        body = f"<pre><code>{html.escape(formatted)}</code></pre>"

    return (
        "<!DOCTYPE html>\n"
        '<html lang="en">\n'
        "<head>\n"
        '  <meta charset="utf-8" />\n'
        f"  <title>{html.escape(title)}</title>\n"
        "  <style>body{font-family:system-ui,sans-serif;max-width:900px;margin:2rem auto;padding:0 1rem;line-height:1.5}"
        "table{border-collapse:collapse;width:100%}th,td{border:1px solid #ddd;padding:6px 10px;text-align:left}"
        "th{background:#f5f5f5}pre{background:#f7f7f7;padding:1rem;overflow:auto;border-radius:6px}</style>\n"
        "</head>\n"
        "<body>\n"
        f"{body}\n"
        "</body>\n"
        "</html>\n"
    )


def _to_markdown(data: Any) -> str:
    if isinstance(data, dict) and list(data.keys()) == ["raw_text"]:
        return str(data["raw_text"])
    if isinstance(data, list) and data and all(isinstance(row, dict) for row in data):
        headers = list(dict.fromkeys(k for row in data for k in row.keys()))
        header_line = "| " + " | ".join(str(h) for h in headers) + " |"
        sep_line = "| " + " | ".join("---" for _ in headers) + " |"
        row_lines = [
            "| " + " | ".join(str(row.get(h, "")).replace("\n", " ") for h in headers) + " |"
            for row in data
        ]
        return "\n".join([header_line, sep_line, *row_lines]) + "\n"
    if isinstance(data, dict):
        lines = ["| Key | Value |", "| --- | --- |"]
        for k, v in data.items():
            val_str = json.dumps(v, ensure_ascii=False) if isinstance(v, (dict, list)) else str(v)
            lines.append(f"| {k} | {val_str.replace(chr(10), ' ')} |")
        return "\n".join(lines) + "\n"
    return str(data)


class DataEngine:
    """
    Handles structured data and text format conversions (JSON, YAML, TOML, CSV, TSV, TXT, MD, HTML).
    """

    def _read_data(self, input_file: Path, src_ext: str) -> Any:
        content = input_file.read_text(encoding="utf-8", errors="replace")

        if src_ext == "json":
            return json.loads(content)
        elif src_ext in ("yaml", "yml"):
            if yaml:
                return yaml.safe_load(content)
            raise RuntimeError("PyYAML package is required to parse YAML files.")
        elif src_ext == "toml":
            if tomllib:
                return tomllib.loads(content)
            raise RuntimeError("TOML parser is required to parse TOML files.")
        elif src_ext == "csv":
            reader = csv.DictReader(content.splitlines())
            return list(reader)
        elif src_ext == "tsv":
            reader = csv.DictReader(content.splitlines(), delimiter="\t")
            return list(reader)
        elif src_ext in ("txt", "md", "sql"):
            return {"raw_text": content}
        else:
            raise ValueError(f"Unsupported input data format '.{src_ext}'.")

    def _write_data(
        self,
        data: Any,
        output_file: Path,
        target_ext: str,
        src_ext: str = "",
    ) -> None:
        if target_ext == "json":
            with open(output_file, "w", encoding="utf-8") as f:
                json.dump(data, f, indent=2, ensure_ascii=False)
        elif target_ext in ("yaml", "yml"):
            if yaml:
                with open(output_file, "w", encoding="utf-8") as f:
                    yaml.safe_dump(data, f, default_flow_style=False, allow_unicode=True, sort_keys=False)
            else:
                with open(output_file, "w", encoding="utf-8") as f:
                    f.write("# YAML export fallback\n" + json.dumps(data, indent=2))
        elif target_ext == "toml":
            with open(output_file, "w", encoding="utf-8") as f:
                f.write(_to_toml(data))
        elif target_ext in ("csv", "tsv"):
            delim = "\t" if target_ext == "tsv" else ","
            if isinstance(data, list) and data and isinstance(data[0], dict):
                keys = list(dict.fromkeys(k for row in data if isinstance(row, dict) for k in row.keys()))
                with open(output_file, "w", encoding="utf-8", newline="") as f:
                    writer = csv.DictWriter(f, fieldnames=keys, delimiter=delim)
                    writer.writeheader()
                    for row in data:
                        if isinstance(row, dict):
                            writer.writerow(row)
            elif isinstance(data, dict):
                with open(output_file, "w", encoding="utf-8", newline="") as f:
                    writer = csv.writer(f, delimiter=delim)
                    writer.writerow(["key", "value"])
                    for k, v in data.items():
                        writer.writerow([k, json.dumps(v, ensure_ascii=False) if isinstance(v, (dict, list)) else v])
            else:
                with open(output_file, "w", encoding="utf-8", newline="") as f:
                    writer = csv.writer(f, delimiter=delim)
                    writer.writerow(["value"])
                    writer.writerow([json.dumps(data, ensure_ascii=False)])
        elif target_ext == "txt":
            with open(output_file, "w", encoding="utf-8") as f:
                if isinstance(data, dict) and list(data.keys()) == ["raw_text"]:
                    f.write(str(data["raw_text"]))
                elif isinstance(data, (dict, list)):
                    f.write(json.dumps(data, indent=2, ensure_ascii=False))
                else:
                    f.write(str(data))
        elif target_ext == "md":
            with open(output_file, "w", encoding="utf-8") as f:
                f.write(_to_markdown(data))
        elif target_ext == "html":
            with open(output_file, "w", encoding="utf-8") as f:
                f.write(_to_html(data, src_ext, output_file.stem))
        else:
            with open(output_file, "w", encoding="utf-8") as f:
                json.dump(data, f, indent=2, ensure_ascii=False)

    def convert(
        self,
        input_file: Path,
        output_file: Path,
        target_format: str,
        options: Optional[Dict[str, Any]] = None,
        progress_callback: Optional[Callable[[int, str], None]] = None,
    ) -> Path:
        src_ext = input_file.suffix.lower().lstrip(".")
        target_ext = target_format.lower().lstrip(".")

        if progress_callback:
            progress_callback(20, f"Parsing {src_ext.upper()} data structure...")

        parsed_data = self._read_data(input_file, src_ext)

        if progress_callback:
            progress_callback(60, f"Serializing into {target_ext.upper()} format...")

        self._write_data(parsed_data, output_file, target_ext, src_ext=src_ext)

        if progress_callback:
            progress_callback(100, f"Data converted to {target_ext.upper()} successfully.")

        return output_file


data_engine = DataEngine()
