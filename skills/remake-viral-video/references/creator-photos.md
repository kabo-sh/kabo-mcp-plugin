# A photo of the creator instead of a clip

Read this when the creator wants to appear on camera but has no clip of themselves talking.

- **Exactly one photo** of the creator's face: clear, front-facing, JPEG or PNG. Not two, not a
  collage, not a photo of someone else. It goes in `portrait` as `kabo-file:<id>`.
- **A recording of their own voice is required** with the photo: 10-30 seconds of them speaking,
  either an audio file (mp3, m4a, aac, wav, ogg, opus or flac, at most 10 MB) or a video where they
  talk. It goes in `voice_sample` as `kabo-file:<id>`. A preset or AI voice is not available for a photo video:
  never offer one, never pick one for them.
- Photo and clips do not mix: with one or more clips of them talking, use `presenter_videos` and no
  photo or voice sample.
- No voice recording? Ask once for one. If they cannot give one, the options are a clip of them
  talking (best likeness), or an `explainer` with nobody on camera; name both in one line and let
  them choose. Do not start a photo video without their voice.
- Before the quote, say in one line that a talking video from a single photo looks less like them
  than one made from a clip of them talking. At delivery, say again that it was made from a photo.

A refusal that names the photo or the voice (`validation_error`) means a field was missing or
extra: fix the call from its message, not by asking the user again for what they already gave.
