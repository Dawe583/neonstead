"""Create an isolated content-only UE5 workspace from a verified private art ZIP."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import subprocess
import sys
from zipfile import BadZipFile

import package as handoff

ROOT = Path(__file__).resolve().parents[1]
PROJECT = {
    'FileVersion': 3,
    'Category': 'Games',
    'Description': 'Neonstead: Ember Flats import study. No gameplay or baked level.',
    'Plugins': [{'Name': 'PythonScriptPlugin', 'Enabled': True}],
}


def stage(archive, target, digest):
    if target.exists() or target.is_symlink():
        raise ValueError('Choose a new project folder; existing folders are never overwritten')
    if target.resolve().is_relative_to(ROOT.parents[1]):
        raise ValueError('Keep the editor project outside the web checkout')
    raw = handoff.read_file(archive)
    if sha256(raw).hexdigest() != digest.lower():
        raise ValueError('ZIP SHA-256 differs from the trusted digest')
    files = handoff.decode(raw)
    # Only the trusted checkout supplies code. Never run anything from a ZIP.
    handoff.drill(files)
    probe = handoff.read_file(ROOT / 'tools' / 'ue5_audit.py')
    hashes = {name: sha256(files['out/' + name]).hexdigest()
              for name in ('EmberFlats.glb', 'EmberFlats.json')}
    target.mkdir(mode=0o700)
    handoff.materialize(files, target / 'SourceArt')
    (target / 'Content').mkdir()
    tools = target / 'Tools'
    tools.mkdir()
    handoff.write_private(tools / 'ue5_audit.py', probe)
    handoff.write_private(tools / 'reference.json', json.dumps(hashes, indent=2).encode())
    handoff.write_private(target / '.gitignore', b'# Private import workspace. Do not publish.\n*\n')
    # Write the descriptor last. A failed stage must never look launchable.
    handoff.write_private(target / 'NeonsteadStudy.uproject',
                          (json.dumps(PROJECT, indent=2) + '\n').encode())


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('archive', type=Path)
    parser.add_argument('destination', type=Path)
    parser.add_argument('--sha256', required=True, help='trusted digest supplied by the producer')
    args = parser.parse_args()
    try:
        stage(args.archive, args.destination, args.sha256)
    except (OSError, ValueError, BadZipFile, subprocess.CalledProcessError) as error:
        sys.exit(f'UE staging failed: {error}')
    print('Staged NeonsteadStudy.uproject. Unreal Editor import and gameplay have NOT been tested.')
