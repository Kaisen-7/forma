import csv
import json
import logging
from pathlib import Path
from typing import Any, Callable, Dict, Optional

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


class DataEngine:
    """
    Handles structured data and configuration format conversions (JSON, YAML, TOML, CSV).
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
        elif src_ext in ("txt", "sql"):
            return {"raw_text": content}
        else:
            raise ValueError(f"Unsupported input data format '.{src_ext}'.")

    def _write_data(self, data: Any, output_file: Path, target_ext: str) -> None:
        if target_ext == "json":
            with open(output_file, "w", encoding="utf-8") as f:
                json.dump(data, f, indent=2, ensure_ascii=False)
        elif target_ext in ("yaml", "yml"):
            if yaml:
                with open(output_file, "w", encoding="utf-8") as f:
                    yaml.dump(data, f, default_flow_style=False, allow_unicode=True)
            else:
                with open(output_file, "w", encoding="utf-8") as f:
                    f.write("# YAML export fallback\n" + json.dumps(data, indent=2))
        elif target_ext == "csv":
            if isinstance(data, list) and data and isinstance(data[0], dict):
                keys = data[0].keys()
                with open(output_file, "w", encoding="utf-8", newline="") as f:
                    writer = csv.DictWriter(f, fieldnames=keys)
                    writer.writeheader()
                    writer.writerows(data)
            else:
                # Wrap non-tabular data
                with open(output_file, "w", encoding="utf-8", newline="") as f:
                    writer = csv.writer(f)
                    writer.writerow(["value"])
                    writer.writerow([json.dumps(data)])
        elif target_ext == "txt":
            with open(output_file, "w", encoding="utf-8") as f:
                if isinstance(data, (dict, list)):
                    f.write(json.dumps(data, indent=2))
                else:
                    f.write(str(data))
        else:
            with open(output_file, "w", encoding="utf-8") as f:
                json.dump(data, f, indent=2)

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

        self._write_data(parsed_data, output_file, target_ext)

        if progress_callback:
            progress_callback(100, f"Data converted to {target_ext.upper()} successfully.")

        return output_file


data_engine = DataEngine()
