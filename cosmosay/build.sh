#!/bin/sh
set -e

# Path to cosmocc
COSMOCC=../.tools/cosmocc/bin/cosmocc

# Compile
$COSMOCC -o say.com say.c

# Prepare scripts for zipping
# We assume scripts are in ../scripts (shared with zigsay) or cosmosay/scripts?
# The plan said "Bundle Nushell scripts". I should probably copy them from zigsay or create new ones.
# I'll create dummy ones if needed or use zigsay's.
# Let's use ../zigsay/scripts if available, or create local ones.

mkdir -p scripts
if [ -d "../zigsay/scripts" ]; then
    cp ../zigsay/scripts/*.nu scripts/
else
    echo "def main [] { print 'Hello from cosmosay!' }" > scripts/say.nu
fi

# Append scripts to the APE binary
# APE binaries are ZIP files. We can add files to them.
# The files should be at the root of the zip or in a folder.
# My code expects /zip/scripts/... so we should zip `scripts` folder.
zip -r say.com scripts

# Make executable
chmod +x say.com

# Convert to native if needed (optional), but .com is the APE format.
# If we want a truly "single binary" that is just named `say`, we can rename.
cp say.com say
