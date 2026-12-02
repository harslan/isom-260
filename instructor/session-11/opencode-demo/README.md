# OpenCode on the class pass · instructor demo

OpenCode (open source, MIT) running on the Sawyer AI Sandbox's OpenAI door
(`/api/openai/v1`). Same class pass, same caps, no prompt storage. No Sandbox change was needed.

## 1. Test it once (2 minutes, your Mac)

```bash
cd ~/projects/isom-260/instructor/session-11/opencode-demo
SAWYER_PASS='CODE:Hasan A' npx -y opencode-ai@latest run "Read sales.csv. Which dish made the most money this week, and which day was busiest? Write a 5-line summary for Marco in summary.md with the numbers."
cat summary.md
```

Pass = the answer key below. If it errors, paste the last lines to Claude.

## 2. The answer key (sales.csv)

| | |
|---|---|
| Dish with the most money this week | **Ramen, $5,364** (Pad Thai $5,073, Dan Dan $2,805) |
| Busiest day | **Saturday, $3,066** (Friday $2,542) |
| Week total | $13,242 |
| 🌀 The trap | The single biggest row is **Pad Thai on Saturday, $1,216**. An agent that grabs the top row says "Pad Thai". Wrong. |

## 3. The live demo (4 minutes, end of class)

1. `npx -y opencode-ai@latest` in this folder (with SAWYER_PASS set). The TUI opens.
2. Say: "This is an open-source Claude Code. Same idea: it reads files, runs commands, writes files. It runs on your class pass."
3. Type the task above. Let them watch it read, compute and write.
4. Ask the room: "Did it pass? What's the rubric?" Open summary.md. Check Ramen $5,364 and Saturday.
5. "This is a test case: everyday input, a tricky trap inside. Your final project agent gets the same treatment."

## Notes
- Verified 23 Nov 2026 against a stand-in server: pass sent as a bearer key, streaming, max_tokens 8192 (Sandbox cap 32,768), 10 tools, ~38 KB per call. A wrong pass shows the Sandbox's own message inside OpenCode.
- Each OpenCode step is one Sandbox call: a small task is ~4 to 10 calls. Check the per-minute limit in the control room if students use it in class.
- Claude models appear only when the Sandbox has an OpenRouter key.
