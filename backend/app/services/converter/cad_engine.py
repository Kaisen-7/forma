import logging
import shutil
import subprocess
from pathlib import Path
from typing import Any, Callable, Dict, Optional

logger = logging.getLogger(__name__)


class CadEngine:
    """
    Handles 3D & CAD model format conversions (OBJ, STL, GLB, GLTF, FBX, DAE, DXF)
    using Assimp CLI or Blender.
    """

    def __init__(self):
        self.assimp_path = shutil.which("assimp")
        self.blender_path = shutil.which("blender")

    def convert(
        self,
        input_file: Path,
        output_file: Path,
        target_format: str,
        options: Optional[Dict[str, Any]] = None,
        progress_callback: Optional[Callable[[int, str], None]] = None,
    ) -> Path:
        target_ext = target_format.lower().lstrip(".")
        src_ext = input_file.suffix.lower().lstrip(".")

        if progress_callback:
            progress_callback(20, f"Initializing 3D geometry engine for {target_ext.upper()}...")

        # 1. Try Assimp CLI (Open Asset Import Library)
        if self.assimp_path:
            if progress_callback:
                progress_callback(50, f"Exporting mesh via Assimp to {target_ext.upper()}...")
            cmd = [self.assimp_path, "export", str(input_file), str(output_file)]
            res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=120)
            if res.returncode == 0 and output_file.exists():
                if progress_callback:
                    progress_callback(100, "3D model converted successfully.")
                return output_file

        # 2. Try Blender CLI in headless background mode
        if self.blender_path:
            if progress_callback:
                progress_callback(60, "Processing 3D geometry via Blender pipeline...")
            # Run Blender headless script
            py_cmd = (
                f"import bpy; "
                f"bpy.ops.wm.read_factory_settings(use_empty=True); "
                f"getattr(bpy.ops.import_scene, '{src_ext}')(filepath=r'{input_file.as_posix()}'); "
                f"getattr(bpy.ops.export_scene, '{target_ext}')(filepath=r'{output_file.as_posix()}')"
            )
            cmd = [self.blender_path, "-b", "--python-expr", py_cmd]
            res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=240)
            if res.returncode == 0 and output_file.exists():
                if progress_callback:
                    progress_callback(100, "3D model converted via Blender.")
                return output_file

        raise RuntimeError(
            f"3D/CAD conversion from '{src_ext}' to '{target_ext}' requires Assimp "
            "(`assimp`) or Blender CLI installed in the environment."
        )


cad_engine = CadEngine()
