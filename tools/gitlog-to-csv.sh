#!/usr/bin/env bash
# Export a repo's commit history as CSV in the effortLog format.
# The human columns (hours_worked ... note) are left blank to fill in by hand.
#
# Usage: bash tools/gitlog-to-csv.sh <path-to-repo> [output.csv]

repo="$1"
out="${2:-js/commits.csv}"

if [ -z "$repo" ] || ! git -C "$repo" rev-parse --git-dir > /dev/null 2>&1; then
  echo "Usage: bash tools/gitlog-to-csv.sh <path-to-repo> [output.csv]"
  exit 1
fi

if [ -e "$out" ]; then
  echo "$out already exists - pick another name so filled-in data isn't overwritten"
  exit 1
fi

# each commit starts with a line: \x1e "date time" \x1f hash \x1f author \x1f message
# followed by numstat lines: added <tab> deleted <tab> file
git -C "$repo" log --reverse --no-renames \
  --date=format:'%Y-%m-%d %H:%M' \
  --pretty=format:'%x1e%ad%x1f%h%x1f%an%x1f%s' --numstat |
awk -F'\t' '
  BEGIN { print "date,time,commit,author,message,files_changed,lines_added,lines_deleted,hours_worked,attempts,searches,energy,gave_up,note" }

  function flush() {
    if (hash == "") return
    gsub(/"/, "\"\"", msg)
    gsub(/"/, "\"\"", author)
    printf "%s,%s,%s,\"%s\",\"%s\",%d,%d,%d,,,,,,\n", date, time, hash, author, msg, files, added, deleted
  }

  /^\x1e/ {
    flush()
    split(substr($0, 2), parts, "\x1f")
    split(parts[1], when, " ")
    date = when[1]; time = when[2]; hash = parts[2]; author = parts[3]; msg = parts[4]
    files = 0; added = 0; deleted = 0
    next
  }

  NF == 3 {
    files++
    # binary files report "-" instead of a line count
    if ($1 != "-") added += $1
    if ($2 != "-") deleted += $2
  }

  END { flush() }
' > "$out"

echo "Wrote $(($(wc -l < "$out") - 1)) commits to $out"
