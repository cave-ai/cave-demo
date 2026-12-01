"""Build Gemini's revised draft from the doc as it is now: only the success metrics change."""
import json, sys
content = json.load(sys.stdin)["content"]
start = content.index("## Success metrics")
end = content.index("## Open questions")
metrics = ("## Success metrics\n\n"
           "- Week 1: 30% of tribes in the first 10% leave a doc comment. It's a small sample, so we read it as a signal, not a target.\n\n"
           "- Week 2: 25% of all active tribes leave a doc comment.\n\n"
           "- Half of all drafts are applied within a day, in both weeks.\n\n")
sys.stdout.write(content[:start] + metrics + content[end:])
