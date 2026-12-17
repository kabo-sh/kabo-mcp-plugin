# Local files

A video, photo or voice recording the user gave as a file on this machine is sent to Kabo once and then used by its
`kabo-file:<id>` reference. Send each file separately, before the call that uses it. Only send files
the user gave in this conversation, for the role they gave them.

Reserve a run directory once per video (`<skill directory>` is the folder holding `SKILL.md`):
`python3 '<skill directory>/scripts/static_host.py' init --workspace '<user-workspace>'` prints it.
Run the commands below from it, with `KABO_STATIC_RUN_DIR` set to it in the same command.

1. Build the arguments (the file name is not sent; the file is named by its content):

   ```sh
   cd '<run directory>' && KABO_STATIC_RUN_DIR='<run directory>' python3 '<skill directory>/scripts/static_host.py' upload-call --file '<local file path>'
   ```

   It takes videos (mp4, mov, m4v, webm; at most 200 MB), JPEG / PNG photos (at most 10 MB) and audio
   voice recordings (mp3, m4a, aac, wav, ogg, opus, flac; at most 10 MB), and refuses anything else or
   larger; then ask the user for a shorter or smaller file.
2. Call `upload_file` with the printed `arguments`. Save its complete result to
   `host-results/<NN>-upload_file.json`. Never show or repeat the upload link. If it already answers
   `ready` with a `ref`, the file was sent before: use that `ref` and skip step 3.
3. Send the bytes:

   ```sh
   cd '<run directory>' && KABO_STATIC_RUN_DIR='<run directory>' python3 '<skill directory>/scripts/static_host.py' upload --file '<local file path>' --input 'host-results/<NN>-upload_file.json'
   ```

   Then call `upload_file` again with only the printed `file_id`. When that answers `ready`, its
   `ref` is `kabo-file:<file_id>` (an audio file's answer has no `kind`; that is expected). If a step says the link expired or was refused, do what it prints
   (call `upload_file` again with the step 1 arguments; nothing is duplicated).
4. Pass `kabo-file:<file_id>` in the field of its role in `start_video_production`:
   - a clip of the creator talking -> `presenter_videos` (1-4 items);
   - the one photo of the creator -> `portrait`;
   - a recording of the creator's voice (an audio file, or a video where they speak) -> `voice_sample`;
   - pictures for an explainer -> `images` (up to 4 JPEG / PNG);
   - the reference video itself, when it is a local file -> `reference_video`.

   `write_video_script` takes only a public TikTok, Instagram or YouTube video link: a reference that
   exists only as a local file
   cannot be turned into a script automatically, so ask for its link or for the words of the script.
   Kabo still checks each file at start; a wrong kind of file for a field is refused before anything
   is charged.

If the upload script reports that this host blocks network access for scripts, say that local
files cannot be sent from here and ask for the material another way (for example a public TikTok,
Instagram or YouTube link for the reference); a clip, photo or voice recording of the creator cannot
be given as a link.
