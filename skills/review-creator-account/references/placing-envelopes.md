# Placing Envelopes you fetch yourself

Outside a complete review (e.g. an engagement-rate profile), fetch each complete result as `narrow-operations.md`
says, then persist every Envelope this run fetched, one per Envelope in fetch order:

```sh
cd '<run directory>' && KABO_STATIC_RUN_DIR='<run directory>' python3 '<skill directory>/scripts/persist_envelope.py' --dest snapshot/envelope-NN.json --connector <connector_id> --operation <operation> --handle <verified handle> --any-status
```

`connector_id` and `operation` come from the result (e.g. `instagram-discovery` and `resolve_profile` for
`instagram_resolve_profile`). Once the handle is verified, send the independent profile and content calls
together, then place one operation's responses with one command in call order (one `--handle` per target
when needed):

```sh
cd '<run directory>' && KABO_STATIC_RUN_DIR='<run directory>' python3 '<skill directory>/scripts/persist_many.py' --connector <connector_id> --operation <operation> --dest snapshot/envelope-NN.json --dest snapshot/envelope-MM.json --handle <verified handle> --handle <verified handle> --any-status
```

Each persist takes the earliest unplaced staged response of that connector and operation (chain order
binds response to file), copying the staged complete copy, never the shown tool result. Your own calls
always use `--any-status` so a failure stays as route evidence and cannot shift the next response. A
result `static_host.py fetch` or `stage` refused (tool error without connector evidence, or a queued job)
was never staged: don't persist it; record the gap and continue. Never write `envelope-NN.json` yourself
or `echo`/`python -c` a payload. No complete staged copy found: stop (empty or truncated files fail
closed); never compose, substitute another directory's envelope or report, or search other runs for an
`ACCOUNT_REVIEW.md`.
