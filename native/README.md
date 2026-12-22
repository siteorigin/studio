# Offline editor builds

The Studio editor can load three text-only Qwen3.5 previews. Each runs on the user's computer in a subprocess with a private pipe. The native helpers have no server, editor access or tool execution loop. Studio owns tokenization, the prompt, tool definitions, call validation, execution and Undo. Welcome, dictation, image descriptions and compatible model servers are separate.

The weights, native builds, tokens and release credentials stay out of Git. The desktop app ships a reviewed [file list](../src/main/editor-models/release.json) with full SHA-256 digests. A new file at the download origin cannot change which code Studio runs. Each cold start verifies the files and rejects extra libraries.

## Preview behavior

Studio recommends 4B with at least 24 GiB of total memory and 8 GiB available. The next recommendation is 2B with at least 11 GiB of total memory and 4 GiB available. Otherwise it recommends 0.8B with at least 6 GiB total and 2 GiB available. Below those thresholds it warns about memory pressure. The recommendation leaves the author's choice intact. The download size measures disk space. Generation also uses memory for the engine, token history and temporary buffers.

After a restart, the selected model stays on standby until the first request. **Free memory** releases it without removing its files or changing the selected size. Studio also releases an idle model after three minutes in Balanced or Fast, after one minute in Compact, or after 15 seconds when less than 2 GiB was available at the end of a request.

**Advanced model options** lets the author set a target for model memory. The target guides recommendations and the automatic choices for buffers and context. It does not reserve memory, enforce a process limit or switch the active model. The estimate includes the weights and an allowance for runtime memory. In Automatic, a smaller buffer also takes effect below 11 GiB total or 4 GiB available. The Compact, Balanced and Fast presets process prompts in chunks of up to 128, 256 or 2,048 tokens on Metal, or micro-batches of 128, 256 or 512 tokens for GGUF. A manual buffer choice overrides Automatic.

The extended helpers support a **Context window** of 24K, 64K, 128K or 256K tokens, including the reply. Automatic uses 128K at 24 GiB total and 8 GiB available, 64K at 11 GiB total and 4 GiB available, and 24K otherwise. A lower memory target caps the available amount for this choice. The choice is resolved on activation. A platform without a verified extended helper stays at 24K.

The size of the prompt plus its reply allowance controls cache precision independently of weight precision. Up to 24,576 tokens the attention cache uses 16 bits. On a GPU the default is 8 bits up to 131,072, then 4 bits through 262,144. For Large that is 32, 17 and 9 KiB per token respectively including quantization scales. Small and Standard use three eighths of these sizes. Allow extra memory for recurrent layers, the checkpoint, model weights and temporary buffers. MLX grows with the input and bounds the attention workspace by shortening prefill chunks. GGUF grows through 4K, 8K, 24K, 32K, 64K, 128K and 256K allocations. Crossing a precision or GGUF allocation boundary starts a fresh evaluation.

If the Large model almost fits on a Vulkan GPU, the helper can keep the shared input and output weights in system memory to leave all 32 transformer blocks on the GPU. It still reserves at least 1 GiB for inference buffers and the desktop when choosing the initial placement. Smaller GPUs can share the blocks with the CPU.

For long prompts Vulkan checks the remaining device budget after loading the weights. It tries smaller micro-batches, then 4-bit attention. For Large above 128K it can move the shared word weights and up to three recurrent blocks to the CPU, leaving all eight attention layers on the GPU. It releases the old allocation before loading the new one, checks the budget again, and restores the usual placement on a smaller request. A change in placement can take a few seconds.

The helper can choose one intermediate allocation above 128K at load time. When 256K fits only by moving recurrent blocks to the CPU, it also offers 224K. At 4 bits this saves 288 MiB on Large and lets all transformer blocks stay on the GPU for those requests. A longer request can still use 256K. When the full cache would need system memory, the helper tries 224K, 192K and 160K and uses the largest that fits on the GPU. It checks placement again whenever the allocation changes. Longer requests can still run using system memory, though a first read can exceed the app's time limit.

CPU inference above 24K through 128K uses 8-bit keys and 16-bit values so it can use tiled matrix multiplication. It limits the size of the temporary attention scores. That costs 24.5 KiB per token for Large, more than the 4-bit layout used beyond 128K. Settings allows for the largest allocation under the chosen limit, including this intermediate window when a Windows GPU has yet to be confirmed.

Use the selected text or style tools for a first test. Confirm the target on the canvas and try Undo. Then try a change on the whole page, for example moving one existing section. A successful model load does not prove a correct edit. Check the saved document as well as the answer. Local section and list item removals can leave an edit waiting for the author's confirmation.

For offline trials leave design advice off. A user who chooses a design adviser must still review an individual question and the proposed files before sending them. Never enable that path for an offline benchmark. A local model failing to start or running out of context does not authorize a hosted retry.

The wire format keeps the reference Qwen template for ordinary prompts. For system messages of 65,536 characters or more, Studio puts the same function definitions and calling instructions at the end of the system message so they stay close to the conversation. A change to the tool menu can then reuse the preceding system text. Pasted user text stays in its own role.

## Building helpers

Build from a clean copy of each source directory in a fresh scratch folder under `.tmp/`. Avoid local paths in binaries. Inspect the artifacts and dependencies, review the notices, and sign the final bytes before hashing. These builds are for development. A production release still needs its platform code signing, notarization where applicable and packaged testing.

### Apple silicon

Use Xcode with Swift 6.2 and Metal tools. Keep the package resolution in [editor-mlx](editor-mlx/Package.resolved). Run the following in the scratch copy of `editor-mlx`.

```sh
xcodebuild -scheme StudioEditor -configuration Release \
  -destination 'platform=macOS,arch=arm64' -jobs 3 \
  -clonedSourcePackagesDirPath "$PWD/packages" -derivedDataPath "$PWD/build" \
  CODE_SIGNING_ALLOWED=NO "OTHER_CPLUSPLUSFLAGS=\$(inherited) -ffile-prefix-map=$PWD=/studio" build
mkdir engine
cp build/Build/Products/Release/studio-mlx \
   build/Build/Products/Release/mlx-swift_Cmlx.bundle/Contents/Resources/default.metallib engine/
strip -S -x engine/studio-mlx
codesign --force --timestamp=none --sign - engine/studio-mlx
codesign --verify --strict engine/studio-mlx
otool -L engine/studio-mlx
```

Include both files. This helper uses the [MLX Swift language model library](https://github.com/ml-explore/mlx-swift-lm) with affine weights, 6-bit by default. Smaller variants may keep selected layers at a higher precision. Test the copied helper apart from Xcode's build tree. The above uses an ad hoc signature for development.

### Windows and Linux

Both helpers use the same GGUF files (Q6_K by default) and the same [llama.cpp b11429 sources](https://codeload.github.com/ggml-org/llama.cpp/tar.gz/d81235049384534c167caea52b85a694f6103d14) saved as `llama.cpp.tar.gz`. Each script checks the download before extracting. Run from a new scratch directory for each build.

* On x64 Windows, also save the matching [Vulkan archive](https://github.com/ggml-org/llama.cpp/releases/download/b11429/llama-b11429-bin-win-vulkan-x64.zip) as `win-vk.zip`. Run [build-windows.ps1](editor-gguf/build-windows.ps1) in an x64 Visual Studio developer shell and use `editor-build/engine`. Test both automatic GPU selection and `--cpu`. Vulkan prefers the discrete GPU with the most available memory and leaves a 1 GiB allowance for buffers and the desktop. If the weights exceed the remaining budget, it can put some layers on the GPU and keep the rest on the CPU. If the budget covers less than half the weights, Studio uses the CPU. A driver failure can retry the same inference once on CPU before any reply reaches Studio.
* On x64 Linux, run [build-linux.sh](editor-gguf/build-linux.sh) with Bash, CMake, GNU tools and a C++17 compiler. Use `engine/`. Build against the oldest supported glibc and libstdc++ and check each shared object with `readelf --version-info`. The preview targets a glibc 2.34 baseline. Test on a clean machine without any llama.cpp installation. This release uses CPU inference.

Each helper announces the backend and maximum context. It reads one JSON line with an integer request ID, prompt token IDs and a generation limit up to 1,024, then returns the same ID, output tokens and a stop reason. A stopped or malformed generation cannot yield an edit. Strictly increasing `processed` counts refresh the three-minute stall deadline. The extended helpers send them for prompts above 24K. The Windows helper also reports slower batches below that threshold, at most once every five seconds. They carry no output and cannot extend the run's overall time limit. Stop still terminates the helper.

A direct tool call can leave its context in memory for the immediately following result. Studio sends `toolContext` as `start` or `continue`, allowing continuation only for a matching tool call ID. CPU supports this protocol. MLX and Vulkan advertise `toolContext: true` at startup. For a full match the helper checks every token of the previous prompt and call, the end marker and its current position. MLX has already processed the end marker when it yields it. GGUF processes it with the new input. Each reports the number of input tokens skipped as `cachedTokens`.

Helpers advertising `chatContext: true` can also continue after a complete answer in the same open project and conversation. Only the app sees that identity. The optional `chatCheckpoint` number suggests where to keep one earlier copy of the recurrent states, usually just before a tool menu can grow. The checkpoint shares the attention cache with the current position. For a partial hit the helper checks every token up to that boundary, restores the recurrent states and discards the attention suffix. No match, a different chat, Thinking, cancellation or unloading starts fresh. One resident sequence replaces the previous one. A pending tool result shortens the idle timeout to at most 15 seconds. No cache is written to disk.

Before publishing a helper, test it with the staged tokenizer and weights from the repository root. Use absolute paths. On Windows, run the GGUF command with the Windows executable both with and without `--cpu`, checking the reported backend. The test compares a cached reply with a fresh one, then changes one input token and checks for a miss.

```sh
node --import tsx scripts/models/test-context.mjs "$TOKENIZER" "$ENGINE/studio-mlx" "$WEIGHTS"
node --import tsx scripts/models/test-context.mjs "$TOKENIZER" "$ENGINE/studio-gguf" "$WEIGHTS/model.gguf" --cpu
node --import tsx scripts/models/test-context.mjs "$TOKENIZER" "$ENGINE/studio-mlx" --benchmark "$WEIGHTS"
node --import tsx scripts/models/test-context.mjs "$TOKENIZER" "$ENGINE/studio-mlx" --long=256 "$WEIGHTS"
```

Pass `--long=64`, `--long=128` or `--long=256` before the helper arguments to exercise a near-full prompt, progress, a continuation and the return to a short conversation. Use 160, 192 or 224 for the intermediate Vulkan allocations. These cold tests can take many minutes. The benchmark compares short and long menus with an unchanged prefix, a changed final row and a mismatch near the start. It prints timings only after the cached and fresh answers agree.

## Preparing a preview release

Make one new staging folder per release. Use conservative lowercase IDs and a unique release name. Set each capability only for weights taught and checked on the matching tool menu. The helper and tokenizer are pinned together with the model. The staging folder has the following layout.

```text
versions.json
shared/tokenizer.json
shared/NOTICES.txt
darwin-arm64/         files from the MLX build
win32-x64/            files from the Windows build
linux-x64/            files from the Linux build
local-0.8b/           config.json, model.safetensors, model.gguf
local-2b/             config.json, model.safetensors, model.gguf
local-4b/             config.json, model.safetensors, model.gguf
local-2b-q4/          config.json, model.safetensors (optional MLX)
local-2b-q5/          model.gguf (optional GGUF)
local-2b-q8/          config.json, model.safetensors, model.gguf (optional)
```

Use this structure for `versions.json`, with new release and model IDs. List only platforms verified with the new 262,144-token protocol under `longContext`. Each size needs the standard q6 files for both engines. List additional precision options only where the files have passed verification. Suffix the directory with the precision for those options. Studio checks and stores each download separately. Changing buffers or the window size never creates another copy.

```json
{
  "release": "qwen35-studio-example",
  "longContext": ["darwin-arm64", "win32-x64", "linux-x64"],
  "local-0.8b": {
    "version": "small-example",
    "sectionEdits": true,
    "sectionInserts": true,
    "pageEvidence": true,
    "precisions": {
      "mlx": [
        "q6"
      ],
      "gguf": [
        "q6"
      ]
    }
  },
  "local-2b": {
    "version": "medium-example",
    "sectionEdits": true,
    "sectionInserts": true,
    "pageEvidence": true,
    "precisions": {
      "mlx": [
        "q6",
        "q4",
        "q8"
      ],
      "gguf": [
        "q6",
        "q5",
        "q8"
      ]
    }
  },
  "local-4b": {
    "version": "large-example",
    "sectionEdits": true,
    "sectionInserts": true,
    "pageEvidence": true,
    "precisions": {
      "mlx": [
        "q6"
      ],
      "gguf": [
        "q6"
      ]
    }
  }
}
```

Set these flags from the chosen checkpoint's evaluated tool profile. In particular, `sectionInserts` needs `sectionEdits`. Use the same compact prompt for evaluation and inference. Verify the tokenizer matches all three models and the tokenizer digest in Studio. Use only the merged, text-only artifacts. Include the upstream [0.8B](https://huggingface.co/Qwen/Qwen3.5-0.8B), [2B](https://huggingface.co/Qwen/Qwen3.5-2B) and [4B](https://huggingface.co/Qwen/Qwen3.5-4B) notices, the changes to the weights, and the notices for all libraries and redistributables, including MLX, Swift Numerics, llama.cpp, JSON and LLVM OpenMP.

From the repository root, with `STAGE` pointing to the folder, run these steps one at a time. Review the manifest before uploading. Only the publisher needs the Wrangler account with write access to the model bucket.

```sh
node scripts/models/release.mjs prepare "$STAGE"
node scripts/models/release.mjs publish "$STAGE"
node scripts/models/release.mjs verify "$STAGE"
cp "$STAGE/release.json" src/main/editor-models/release.json
```

The publisher checks the prepared file list on each invocation. It reuses existing content-addressed 64 MiB parts and writes the release manifest last. Use `stage "$STAGE" linux-x64` for a partial upload without publishing a manifest. Verification reads every byte through the public download address. R2 holds every version under `v1/releases/<id>.json` and `v1/blobs/<sha256>`. Retain the referenced parts for every version in use.

The bucket is public at `https://models.siteorigin.com` (an R2 custom domain, like `themes.siteorigin.com` and `downloads.siteorigin.com`): anyone can download a release, with no account or key, and R2 serves the byte ranges Studio resumes from. Public hosting needs no trust in the host. Studio never reads the network's manifest to decide what to install: the `release.json` it ships pins every file's size and SHA-256, and each download is checked against it before it is used.

## Verifying the app

Build Studio, choose **Download local AI** in the first-run **Set up AI** dialog (or **AI assistant** on Welcome, or **App settings** under **AI assistant**), and download one size: it becomes the model for new chats. Select page text and ask for a change. Check the saved field and Undo. Existing conversations keep their model. Removing the default leaves those chats waiting until a model is chosen or installed again.

Run the real headless test in a scratch profile after `npm run build`. Choose one of the following. The first copies all three installed models. The second pauses and resumes real downloads, then tests an offline restart. Both require sufficient temporary disk space for two copies during setup.

```sh
SITEORIGIN_TEST_MODEL_ROOT="$INSTALL" node tests/e2e/editor-models.mjs
SITEORIGIN_TEST_MODEL_DOWNLOADS=1 node tests/e2e/editor-models.mjs
```

For an extended helper, add `SITEORIGIN_TEST_LONG_CONTEXT=1` to run a separate read-only question on Large. It enters a synthetic 2,500-row table through the composer, checks progress and the answer, and requires the next question to reuse over 95% of its more than 65,536 input tokens. A third question clears the selection and asks for the current page’s first heading. It must read the page and reuse the preceding conversation. Use `SITEORIGIN_TEST_LONG_CONTEXT=256` to exercise the 256K setting with 9,600 records and require over 97% reuse of more than 255,000 input tokens.

Long local questions put the pasted text before the current page details. The field lookup and Help definitions normally stay the same, so the model reads them with the initial instructions. A separate system message supplies the remaining tools after a long paste or before a short follow-up. They can change with the selection without forcing a new read of the pasted text. A different initial instruction or changed history can still require a full read. Slow devices may reach the 30-minute time limit on the first read.

To exercise an upgrade, a damaged block and a complete reinstall, also set `SITEORIGIN_TEST_MODEL_RECOVERY=1` on the download test. It changes only the copies in its disposable profile and downloads the smaller model a second time. The update path verifies files against the new release, reuses matching files and removes the superseded revision after the new one passes verification.

The default test suite never fetches weights. Run the tokenizer vectors with `STUDIO_TEST_TOKENIZER_JSON="$STAGE/shared/tokenizer.json" npx vitest run tests/unit/qwen35-wire.test.ts`. Use the normal unit tests for corrupt files, interrupted transfers, CPU retry, prompt rendering and selection. A successful installation test measures that path through the app. Evaluate user outcomes on separate projects and requests before promoting a model.
