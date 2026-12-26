# @ipto-ai/dmt

Run `dmt check data.csv` on Node.js 22+ to find problems in a dataset on your
own computer. Nothing is uploaded. Run `dmt check --help` for the options.

## Desktop installer

Run `dmt` on Node.js 22+ to download the matching IPTO desktop installer
to the current directory. Run `dmt --help` to select another platform.
Defaults: Windows x64 EXE, macOS Intel or Apple Silicon DMG, Linux x64
AppImage. Use `dmt linux-x64-deb` or `dmt windows-x64-msi` for alternatives.

The CLI verifies SHA-256 before writing, never overwrites files and does
not launch the installer. Alpha installers are unsigned. On Linux, grant
execute permission to the downloaded AppImage before running it.
