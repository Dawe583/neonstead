"""Pack or check and unpack the private Ember Flats Blender / glTF assets."""
import argparse
from hashlib import sha256
from io import BytesIO
import os
from pathlib import Path
import shutil
import stat
import subprocess
import sys
from tempfile import TemporaryDirectory
from zipfile import BadZipFile, ZipFile, ZipInfo, ZIP_STORED

ROOT = Path(__file__).resolve().parents[1]
MODULES = {
    'Campfire', 'CaravanTrack', 'FieldHabitat', 'Fireglass', 'LanternTree', 'Lumenleaf',
    'MemoryBench', 'RoseMesa', 'SaltGarden', 'SignalBanner', 'SignalRelay', 'SunsetRidge',
    'SupplyCache', 'Warden', 'WaterCondenser', 'Waylights', 'Waypost',
}
ART = {'EmberFlats.glb', 'EmberFlats.json', 'T_Flats_Color.png', 'T_Flats_Glow.png'}
ART.update(f'Modules/{name}.glb' for name in MODULES)
NOTES = {'Route.json', 'UE5.md', 'PROVENANCE.md'}
PAYLOAD = NOTES | {f'out/{name}' for name in ART}
LIMIT = 8 * 1024**2  # Entire uncompressed handoff; normally under 3 MiB.


def blender(script, expected, *, cwd):
    cmd = [os.environ.get('BLENDER', 'blender'), '-b', '--factory-startup', '--threads', '2',
           '--disable-autoexec', '--python-exit-code', '1', '-P', str(script), '--']
    run = subprocess.run(cmd, cwd=cwd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                         text=True, errors='replace')
    if run.returncode or expected not in run.stdout.splitlines():
        print(run.stdout, file=sys.stderr)
        raise ValueError(f'{script.name}: Blender did not confirm success')
    print(expected)


def read_file(path):
    if path.is_symlink() or not path.is_file() or path.stat().st_size > LIMIT:
        raise ValueError(f'{path.name}: expected a small, regular file')
    return path.read_bytes()


def collect(folder):
    modules = folder / 'Modules'
    if folder.is_symlink() or modules.is_symlink() or not modules.is_dir():
        raise ValueError('Expected a local bake with a real Modules directory')
    actual = {file.name for file in modules.iterdir() if file.suffix.lower() == '.glb'}
    expected = {f'{name}.glb' for name in MODULES}
    if actual != expected:
        raise ValueError(f'Modules: missing {sorted(expected - actual)}, stale {sorted(actual - expected)}')

    # A fresh local bake also catches invisible edits (e.g. paths in custom metadata).
    # Never package the working scene or blindly walk an output directory.
    files = {name: read_file(ROOT / name) for name in NOTES}
    with TemporaryDirectory(prefix='Clean bake ') as tmp:
        blender(ROOT / 'tools' / 'bake.py', 'Ember Flats build complete: out', cwd=tmp)
        for name in sorted(ART):
            data = read_file(folder / name)
            if data != read_file(Path(tmp) / 'out' / name):
                raise ValueError(f'{name}: differs from a fresh bake')
            files[f'out/{name}'] = data
    return files


def checksums(files):
    return ''.join(f'{sha256(files[name]).hexdigest()}  {name}\n' for name in sorted(PAYLOAD)).encode()


def encode(files):
    stream = BytesIO()
    with ZipFile(stream, 'w') as archive:
        for name in sorted(files):
            info = ZipInfo(name, (1980, 1, 1, 0, 0, 0))
            info.create_system = 3  # Fixed Unix metadata, including on other hosts.
            info.external_attr = (stat.S_IFREG | 0o600) << 16
            archive.writestr(info, files[name], compress_type=ZIP_STORED)
    return stream.getvalue()


def decode(raw):
    names = sorted(PAYLOAD | {'SHA256SUMS'})
    if len(raw) > LIMIT:
        raise ValueError('Oversized art kit')
    with ZipFile(BytesIO(raw)) as archive:
        if archive.namelist() != names:
            raise ValueError('Unexpected, duplicate, unsorted or missing archive members')
        entries = archive.infolist()
        if (any(i.compress_type != ZIP_STORED for i in entries)
                or sum(i.file_size for i in entries) > LIMIT):
            raise ValueError('Expected a small uncompressed art kit')
        files = {name: archive.read(name) for name in names}
    if files['SHA256SUMS'] != checksums(files):
        raise ValueError('SHA256SUMS does not match the payload')
    # Also excludes links, comments, hidden trailing bytes and machine-specific extra fields.
    if encode(files) != raw:
        raise ValueError('Noncanonical archive metadata')
    return files


def write_private(path, data):
    fd = os.open(path, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
    with os.fdopen(fd, 'wb') as stream:
        stream.write(data)


def materialize(files, folder):
    folder.mkdir(mode=0o700)
    (folder / 'out' / 'Modules').mkdir(parents=True)
    for name, data in files.items():
        write_private(folder / name, data)


def drill(files):
    with TemporaryDirectory(prefix='Clean handoff ') as tmp:
        kit = Path(tmp) / 'Field kit'
        materialize(files, kit)
        # route.py resolves Route.json beside its tests directory. Stage only trusted
        # checkout scripts, never code from the ZIP, beside the extracted route.
        tests = kit / 'tests'
        tests.mkdir()
        for name in ('check.py', 'route.py', 'glb_reader.py', 'reimport.py'):
            shutil.copyfile(ROOT / 'tests' / name, tests / name)
        for name in ('check.py', 'route.py'):
            subprocess.run([sys.executable, '-B', tests / name], cwd=kit, check=True)
        blender(tests / 'reimport.py', 'Blender import passed: 30 placements, 17 loose modules', cwd=kit)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest='command', required=True)
    pack = commands.add_parser('pack', help='check a local bake and create a new private ZIP')
    pack.add_argument('archive', type=Path)
    pack.add_argument('--out', type=Path, default=Path('out'), help='existing bake directory')
    unpack = commands.add_parser('unpack', help='verify and unpack into a new directory')
    unpack.add_argument('archive', type=Path)
    unpack.add_argument('directory', type=Path)
    unpack.add_argument('--sha256', required=True, help='trusted SHA-256 supplied separately')
    args = parser.parse_args()
    packing = args.command == 'pack'
    target = args.archive if packing else args.directory
    if target.exists() or target.is_symlink():
        raise ValueError('Destination already exists; choose a new name')
    if packing:
        files = collect(args.out)
        raw = encode({**files, 'SHA256SUMS': checksums(files)})
    else:
        raw = read_file(args.archive)
    digest = sha256(raw).hexdigest()
    if not packing and digest != args.sha256.lower():
        raise ValueError('ZIP SHA-256 does not match the trusted digest')
    files = decode(raw)
    drill(files)
    if packing:
        write_private(target, raw)
    else:
        materialize(files, target)
    print(f'Blender / glTF assets verified. ZIP SHA-256: {digest}')


if __name__ == '__main__':
    try:
        main()
    except (OSError, ValueError, BadZipFile, subprocess.CalledProcessError) as error:
        sys.exit(f'Handoff failed: {error}')
