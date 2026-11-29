"""Ductus Skills MCP server (stdio).

Serves the Ductus skills from ./skills as MCP resources (skill://<name>/SKILL.md)
and as two fallback tools (list_skills, get_skill). Read-only: it never writes to
disk and never opens a network connection.
"""
import re
from pathlib import Path

from mcp.server.fastmcp import FastMCP

SKILLS_DIR = Path(__file__).parent / "skills"
mcp = FastMCP("ductus-skills")


def _read(path: Path) -> str:
    # Bytes are decoded without newline translation so the served text is
    # byte-for-byte identical to SKILL.md (read_text would turn CRLF into LF).
    return path.read_bytes().decode("utf-8")


def _parse(path: Path) -> dict:
    text = _read(path)
    meta = {}
    m = re.match(r"^---\r?\n(.*?)\r?\n---\r?\n", text, re.S)
    if m:
        for line in m.group(1).splitlines():
            if ":" in line:
                k, v = line.split(":", 1)
                meta[k.strip()] = v.strip().strip('"')
    return {
        "name": meta.get("name", path.parent.name),
        "description": meta.get("description", ""),
        "text": text,
    }


def _all() -> dict:
    return {p.parent.name: _parse(p) for p in sorted(SKILLS_DIR.glob("*/SKILL.md"))}


# Primary path: every skill is a concrete MCP resource, so it shows up in
# resources/list (a resource template would not enumerate them).
def _register(name: str, description: str) -> None:
    @mcp.resource(
        f"skill://{name}/SKILL.md",
        name=name,
        description=description,
        mime_type="text/markdown",
    )
    def _read_skill() -> str:
        return _read(SKILLS_DIR / name / "SKILL.md")


for _name, _skill in _all().items():
    _register(_name, _skill["description"])


# Fallback: the same content as tools, for clients without skill-over-resource support.
@mcp.tool()
def list_skills() -> list[dict]:
    """List the Ductus skills (name and description)."""
    return [{"name": s["name"], "description": s["description"]} for s in _all().values()]


@mcp.tool()
def get_skill(name: str) -> str:
    """Return the full SKILL.md of the given skill."""
    skills = _all()
    if name not in skills:
        raise ValueError(f"Nepoznat skill: {name}. Dostupni: {', '.join(skills)}")
    return skills[name]["text"]


if __name__ == "__main__":
    mcp.run()
