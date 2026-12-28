"""Resolve the configured SEP connection without copying or printing credentials."""
import json
import os
from pathlib import Path


def profile_dir():
    return Path(os.environ.get('WORKBUDDY_CONFIG_DIR') or Path.home()/'.workbuddy-ai').expanduser()


def connection(config_path=None):
    paths = [Path(config_path).expanduser()] if config_path else [profile_dir()/'mcp.json', Path.home()/'.workbuddy/mcp.json']
    for path in dict.fromkeys(paths):
        if not path.is_file():
            if config_path:
                raise ValueError(f'MCP config not found: {path}')
            continue
        try:
            servers = json.loads(path.read_text(encoding='utf-8-sig'))['mcpServers']
        except (ValueError, KeyError, TypeError):
            raise ValueError(f'Invalid MCP configuration structure: {path}') from None
        if not isinstance(servers, dict):
            raise ValueError(f'mcpServers must be an object: {path}')
        matches = [servers[k] for k in ('sep_patent_application_and_analysis', 'sep-drafting', 'sep_drafting_mcp') if k in servers]
        if not matches:
            if config_path:
                raise ValueError('No configured SEP connection')
            continue
        if any(value != matches[0] for value in matches[1:]):
            raise ValueError('Conflicting SEP connections; select an explicit config containing one entry')
        value = matches[0]
        if (not isinstance(value, dict) or value.get('disabled') is True
                or value.get('type') != 'streamableHttp'
                or not isinstance(value.get('url'), str) or not value['url'].strip()
                or not value['url'].startswith(('https://', 'http://'))
                or not isinstance(value.get('headers', {}), dict)):
            raise ValueError('SEP connection must be an enabled Streamable HTTP entry')
        return path.resolve(), value
    raise ValueError('No SEP MCP connection found; use --prepare-only for validated native arguments')
